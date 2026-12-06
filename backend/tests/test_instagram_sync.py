"""Tests for the Instagram sync: API host selection, error reporting, long URLs."""
import httpx
import pytest

from app.core.encryption import encrypt_value
from app.models.content import GalleryPost
from app.services import instagram_service, site_settings_service
from app.services.instagram_service import (
    FACEBOOK_GRAPH_API_BASE,
    GRAPH_API_BASE,
    InstagramSyncError,
    graph_api_base_for,
    sync_instagram_posts,
)

SYNC_URL = "/api/admin/settings/instagram/sync"
USER_ID = "17841400000000000"
FB_TOKEN = "EAAfTESTTOKEN"
IG_TOKEN = "IGAATESTTOKEN"
# Real Instagram CDN URLs in production exceed 1,000 characters.
LONG_URL = "https://scontent.cdninstagram.com/v/t51.29350-15/x.jpg?" + "a" * 1200


def _configure(db, token, enabled=True):
    site_settings_service.upsert_setting(db, "instagram_enabled", enabled)
    site_settings_service.upsert_setting(db, "instagram_user_id", USER_ID)
    site_settings_service.upsert_setting(db, "instagram_access_token", encrypt_value(token))


@pytest.fixture
def graph_api(monkeypatch):
    """Route the service's httpx calls to a handler; records requested URLs."""
    calls = []
    state = {"handler": None}
    real_client = httpx.Client

    def handler(request):
        calls.append(request.url)
        return state["handler"](request)

    def client_factory(*args, **kwargs):
        return real_client(transport=httpx.MockTransport(handler), timeout=kwargs.get("timeout"))

    # Patch only the name the service module looks up, not httpx globally.
    monkeypatch.setattr(
        instagram_service,
        "httpx",
        type("httpx_shim", (), {
            "Client": staticmethod(client_factory),
            "HTTPStatusError": httpx.HTTPStatusError,
            "HTTPError": httpx.HTTPError,
            "Response": httpx.Response,
        }),
    )

    def set_handler(fn):
        state["handler"] = fn

    return calls, set_handler


def _media_ok(request):
    return httpx.Response(200, json={"data": [{
        "id": "ig-1",
        "caption": "Bridal glam",
        "media_type": "IMAGE",
        "media_url": LONG_URL,
        "permalink": "https://www.instagram.com/p/abc/",
        "timestamp": "2026-11-01T10:00:00+0000",
    }]})


@pytest.mark.unit
def test_graph_api_base_for_picks_host_by_token_type():
    assert graph_api_base_for(FB_TOKEN) == FACEBOOK_GRAPH_API_BASE
    assert graph_api_base_for(IG_TOKEN) == GRAPH_API_BASE


@pytest.mark.integration
def test_facebook_token_syncs_via_graph_facebook_and_stores_long_urls(db_session, graph_api):
    calls, set_handler = graph_api
    set_handler(_media_ok)
    _configure(db_session, FB_TOKEN)

    result = sync_instagram_posts(db_session)

    assert result == {"synced": 1, "deleted": 0, "featured_refreshed": 0}
    assert calls[0].host == "graph.facebook.com"
    assert calls[0].path == f"/v21.0/{USER_ID}/media"
    post = db_session.query(GalleryPost).filter_by(external_id="ig-1").one()
    assert post.media_url == LONG_URL
    assert post.thumbnail_url is None
    assert site_settings_service.get_setting(db_session, "instagram_last_sync")


@pytest.mark.integration
def test_instagram_login_token_uses_graph_instagram(db_session, graph_api):
    calls, set_handler = graph_api
    set_handler(_media_ok)
    _configure(db_session, IG_TOKEN)

    sync_instagram_posts(db_session)

    assert calls[0].host == "graph.instagram.com"


@pytest.mark.integration
def test_facebook_token_is_never_sent_to_ig_refresh(db_session, graph_api):
    calls, set_handler = graph_api
    set_handler(_media_ok)
    _configure(db_session, FB_TOKEN)
    # An expiry inside the refresh window would trigger a refresh for IG tokens.
    site_settings_service.upsert_setting(
        db_session, "instagram_token_expires_at", "2000-01-01T00:00:00+00:00"
    )

    sync_instagram_posts(db_session)

    assert all("refresh_access_token" not in str(url) for url in calls)


@pytest.mark.integration
def test_api_error_raises_with_meta_message(db_session, graph_api):
    _, set_handler = graph_api
    set_handler(lambda r: httpx.Response(400, json={"error": {
        "message": "Invalid OAuth access token - Cannot parse access token",
    }}))
    _configure(db_session, IG_TOKEN)

    with pytest.raises(InstagramSyncError) as exc:
        sync_instagram_posts(db_session)

    assert exc.value.status_code == 502
    assert "Invalid OAuth access token" in exc.value.message
    assert site_settings_service.get_setting(db_session, "instagram_last_sync") is None


@pytest.mark.integration
def test_sync_route_returns_502_with_reason_on_api_error(client, db_session, admin_headers, graph_api):
    _, set_handler = graph_api
    set_handler(lambda r: httpx.Response(400, json={"error": {"message": "Bad token"}}))
    _configure(db_session, FB_TOKEN)

    response = client.post(SYNC_URL, headers=admin_headers)

    assert response.status_code == 502
    assert response.json()["detail"] == "Instagram API error: Bad token"


@pytest.mark.integration
def test_sync_route_returns_400_when_disabled(client, db_session, admin_headers, graph_api):
    calls, _ = graph_api
    _configure(db_session, FB_TOKEN, enabled=False)

    response = client.post(SYNC_URL, headers=admin_headers)

    assert response.status_code == 400
    assert "not enabled" in response.json()["detail"]
    assert calls == []


@pytest.mark.integration
def test_sync_route_reports_counts_on_success(client, db_session, admin_headers, graph_api):
    _, set_handler = graph_api
    set_handler(_media_ok)
    _configure(db_session, FB_TOKEN)

    response = client.post(SYNC_URL, headers=admin_headers)

    assert response.status_code == 200
    assert response.json()["synced"] == 1


@pytest.mark.integration
def test_pagination_keeps_token_and_cursor_from_next_url(db_session, graph_api):
    """Meta's paging.next carries the token and cursor; following it must not drop them."""
    calls, set_handler = graph_api
    next_url = (
        f"https://graph.facebook.com/v27.0/{USER_ID}/media"
        f"?fields=id&limit=50&access_token={FB_TOKEN}&after=CURSOR2"
    )

    def handler(request):
        params = request.url.params
        if params.get("access_token") != FB_TOKEN:
            # What Meta returns when the token is missing.
            return httpx.Response(403, json={"error": {"message": "(#200) Provide valid app ID"}})
        if params.get("after") == "CURSOR2":
            return httpx.Response(200, json={"data": [
                {"id": "ig-2", "media_type": "IMAGE", "media_url": "https://cdn/2.jpg"},
            ]})
        return httpx.Response(200, json={
            "data": [{"id": "ig-1", "media_type": "IMAGE", "media_url": "https://cdn/1.jpg"}],
            "paging": {"next": next_url},
        })

    set_handler(handler)
    _configure(db_session, FB_TOKEN)

    result = sync_instagram_posts(db_session)

    assert result == {"synced": 2, "deleted": 0, "featured_refreshed": 0}
    assert len(calls) == 2
    assert calls[1].params.get("after") == "CURSOR2"


def _old_post(db, external_id, featured, url="https://cdn/old-expired.jpg"):
    post = GalleryPost(
        media_type="image",
        media_url=url,
        caption="old",
        source_type="instagram",
        external_id=external_id,
        is_featured=featured,
    )
    db.add(post)
    db.commit()
    return post


def _window_then(by_id):
    """Bulk /media returns only ig-1; /{id} lookups are answered from by_id."""
    def handler(request):
        if request.url.path.endswith("/media"):
            return _media_ok(request)
        media_id = request.url.path.rsplit("/", 1)[-1]
        return by_id[media_id](request)
    return handler


@pytest.mark.integration
def test_featured_post_outside_window_is_refreshed_not_deleted(db_session, graph_api):
    calls, set_handler = graph_api
    fresh = "https://scontent.cdninstagram.com/fresh.jpg?oe=NEW"
    set_handler(_window_then({
        "ig-old-featured": lambda r: httpx.Response(200, json={
            "id": "ig-old-featured", "media_type": "IMAGE", "media_url": fresh,
            "caption": "Bridal classic", "permalink": "https://www.instagram.com/p/old/",
            "timestamp": "2025-01-01T10:00:00+0000",
        }),
    }))
    _configure(db_session, FB_TOKEN)
    _old_post(db_session, "ig-old-featured", featured=True)
    _old_post(db_session, "ig-old-plain", featured=False)

    result = sync_instagram_posts(db_session)

    assert result["featured_refreshed"] == 1
    assert result["deleted"] == 1  # only the non-featured old post
    db_session.expire_all()
    kept = db_session.query(GalleryPost).filter_by(external_id="ig-old-featured").one()
    assert kept.media_url == fresh
    assert kept.caption == "Bridal classic"
    assert kept.is_featured is True
    assert db_session.query(GalleryPost).filter_by(external_id="ig-old-plain").count() == 0
    # The featured post was looked up by ID on the same host as the bulk fetch.
    assert any(u.path == "/v21.0/ig-old-featured" for u in calls)


@pytest.mark.integration
def test_featured_post_deleted_on_instagram_is_removed(db_session, graph_api):
    _, set_handler = graph_api
    set_handler(_window_then({
        "ig-gone": lambda r: httpx.Response(400, json={"error": {
            "message": "Unsupported get request. Object with ID 'ig-gone' does not exist",
            "code": 100, "error_subcode": 33,
        }}),
    }))
    _configure(db_session, FB_TOKEN)
    _old_post(db_session, "ig-gone", featured=True)

    result = sync_instagram_posts(db_session)

    assert result["deleted"] == 1
    assert db_session.query(GalleryPost).filter_by(external_id="ig-gone").count() == 0


@pytest.mark.integration
def test_featured_post_kept_when_refresh_fails_for_other_reasons(db_session, graph_api):
    """A rate limit or outage on one lookup must not delete a curated post."""
    _, set_handler = graph_api
    set_handler(_window_then({
        "ig-flaky": lambda r: httpx.Response(400, json={"error": {
            "message": "Application request limit reached", "code": 4,
        }}),
    }))
    _configure(db_session, FB_TOKEN)
    _old_post(db_session, "ig-flaky", featured=True, url="https://cdn/keep.jpg")

    result = sync_instagram_posts(db_session)

    assert result["deleted"] == 0
    assert result["featured_refreshed"] == 0
    kept = db_session.query(GalleryPost).filter_by(external_id="ig-flaky").one()
    assert kept.media_url == "https://cdn/keep.jpg"


@pytest.mark.integration
def test_featured_flag_and_order_survive_resync(db_session, graph_api):
    """Admin curation (featured, display order) is never overwritten by sync."""
    _, set_handler = graph_api
    set_handler(_media_ok)
    _configure(db_session, FB_TOKEN)
    sync_instagram_posts(db_session)
    post = db_session.query(GalleryPost).filter_by(external_id="ig-1").one()
    post.is_featured = True
    post.display_order = 3
    db_session.commit()

    sync_instagram_posts(db_session)

    db_session.expire_all()
    post = db_session.query(GalleryPost).filter_by(external_id="ig-1").one()
    assert (post.is_featured, post.display_order) == (True, 3)
