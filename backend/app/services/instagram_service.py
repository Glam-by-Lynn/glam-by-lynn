"""Instagram Graph API integration service for syncing posts to the gallery."""
import logging
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

import httpx
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.encryption import decrypt_value
from app.models.content import GalleryPost
from app.services import site_settings_service

logger = logging.getLogger(__name__)

# Two Meta APIs serve Instagram media, and neither accepts the other's tokens:
# - Instagram API with Instagram Login: graph.instagram.com, tokens "IG..."
# - Instagram API with Facebook Login: graph.facebook.com, tokens "EAA..."
#   (what the Facebook Graph API Explorer issues)
GRAPH_API_BASE = "https://graph.instagram.com"
FACEBOOK_GRAPH_API_BASE = "https://graph.facebook.com/v21.0"
MEDIA_FIELDS = "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp"
SYNC_TTL_SECONDS = 3600  # 1 hour
TOKEN_REFRESH_DAYS_BEFORE_EXPIRY = 7

_sync_lock = threading.Lock()
_sync_in_progress = False
# Monotonic time of the last background attempt. instagram_last_sync is only
# written on success, so without this a failing sync would be retried on
# every gallery request.
_last_background_attempt: Optional[float] = None


class InstagramSyncError(Exception):
    """A sync could not run or failed; the message is safe to show admins."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def is_facebook_login_token(access_token: str) -> bool:
    """Facebook Login tokens (user or Page) start with "EAA"."""
    return access_token.startswith("EAA")


def graph_api_base_for(access_token: str) -> str:
    """Pick the Graph API host that accepts this token."""
    if is_facebook_login_token(access_token):
        return FACEBOOK_GRAPH_API_BASE
    return GRAPH_API_BASE


def _api_error_message(response: httpx.Response) -> str:
    """Extract Meta's error message from a failed Graph API response."""
    try:
        message = response.json().get("error", {}).get("message")
    except ValueError:
        message = None
    return message or f"HTTP {response.status_code}"


def get_instagram_config(db: Session) -> Optional[Dict[str, Any]]:
    """Read Instagram configuration from site_settings.

    Returns None if not configured or disabled.
    """
    enabled_raw = site_settings_service.get_setting(db, "instagram_enabled")
    if not enabled_raw:
        return None

    # get_setting returns raw stored value; upsert_setting JSON-encodes,
    # so a boolean true is stored as '"true"' (JSON string) or 'true'.
    enabled_str = enabled_raw.strip('"').lower()
    if enabled_str not in ("true", "1"):
        return None

    user_id_raw = site_settings_service.get_setting(db, "instagram_user_id")
    token_raw = site_settings_service.get_setting(db, "instagram_access_token")

    if not user_id_raw or not token_raw:
        return None

    user_id = user_id_raw.strip('"')
    try:
        access_token = decrypt_value(token_raw.strip('"'))
    except (ValueError, Exception):
        logger.error("Failed to decrypt Instagram access token")
        return None

    expires_raw = site_settings_service.get_setting(db, "instagram_token_expires_at")
    token_expires_at = expires_raw.strip('"') if expires_raw else None

    return {
        "access_token": access_token,
        "user_id": user_id,
        "token_expires_at": token_expires_at,
    }


def fetch_instagram_media(access_token: str, user_id: str) -> List[Dict[str, Any]]:
    """Fetch media from the Instagram Graph API.

    Paginates through results up to 100 posts max.
    """
    url = f"{graph_api_base_for(access_token)}/{user_id}/media"
    params: Optional[Dict[str, Any]] = {
        "fields": MEDIA_FIELDS,
        "limit": 50,
        "access_token": access_token,
    }

    all_media: List[Dict[str, Any]] = []

    with httpx.Client(timeout=30) as client:
        while url and len(all_media) < 100:
            response = client.get(url, params=params)
            response.raise_for_status()
            data = response.json()

            all_media.extend(data.get("data", []))

            # Follow pagination. The next URL already carries the token, fields
            # and cursor, so send no params with it: httpx replaces a URL's
            # query string with params when they are passed, even params={},
            # which would drop the access token.
            next_url = data.get("paging", {}).get("next")
            if next_url:
                url = next_url
                params = None
            else:
                break

    return all_media[:100]


def _map_media_type(ig_media_type: str) -> str:
    """Map Instagram media_type to gallery model media_type."""
    if ig_media_type == "VIDEO":
        return "video"
    # IMAGE, CAROUSEL_ALBUM -> image
    return "image"


def sync_instagram_posts(db: Session) -> Dict[str, Any]:
    """Fetch Instagram media and upsert into gallery_posts.

    Returns dict with synced and deleted counts.
    Raises InstagramSyncError if the integration is not configured, the
    Instagram API call fails, or the posts cannot be saved.
    """
    config = get_instagram_config(db)
    if not config:
        raise InstagramSyncError(
            "Instagram sync is not enabled, or the user ID / access token is "
            "missing or could not be decrypted.",
            status_code=400,
        )

    # Check if token needs refresh
    _maybe_refresh_token(db, config)

    try:
        media_items = fetch_instagram_media(config["access_token"], config["user_id"])
    except httpx.HTTPStatusError as e:
        message = _api_error_message(e.response)
        logger.error(f"Instagram API error: {e.response.status_code} - {message}")
        raise InstagramSyncError(f"Instagram API error: {message}") from e
    except httpx.HTTPError as e:
        logger.error(f"Failed to reach Instagram API: {e}")
        raise InstagramSyncError("Could not reach the Instagram API. Try again later.") from e

    try:
        return _save_media_items(db, media_items, config["access_token"])
    except SQLAlchemyError as e:
        db.rollback()
        logger.error(f"Failed to save Instagram posts: {e}")
        raise InstagramSyncError("Failed to save Instagram posts to the gallery.") from e


def _apply_media_fields(post: GalleryPost, item: Dict[str, Any]) -> None:
    """Copy one Graph API media object's fields onto a gallery post."""
    media_url = item.get("media_url", "")
    thumbnail_url = item.get("thumbnail_url")
    ig_media_type = item.get("media_type", "IMAGE")

    published_at = datetime.now(timezone.utc)
    timestamp_str = item.get("timestamp")
    if timestamp_str:
        try:
            published_at = datetime.fromisoformat(timestamp_str.replace("Z", "+00:00"))
        except (ValueError, AttributeError):
            pass

    # For carousel albums, use media_url (first image) as thumbnail too
    if ig_media_type == "CAROUSEL_ALBUM" and not thumbnail_url:
        thumbnail_url = media_url

    post.media_url = media_url
    post.thumbnail_url = thumbnail_url
    post.caption = item.get("caption", "")
    post.external_permalink = item.get("permalink", "")
    post.media_type = _map_media_type(ig_media_type)
    post.published_at = published_at


def fetch_single_media(access_token: str, media_id: str) -> Dict[str, Any]:
    """Fetch one media object by ID. Raises httpx.HTTPStatusError on failure."""
    url = f"{graph_api_base_for(access_token)}/{media_id}"
    params = {"fields": MEDIA_FIELDS, "access_token": access_token}
    with httpx.Client(timeout=15) as client:
        response = client.get(url, params=params)
        response.raise_for_status()
        return response.json()


def _is_missing_media_error(response: httpx.Response) -> bool:
    """True when Meta says the media object no longer exists.

    Graph API reports a deleted (or no longer accessible) object as error
    code 100 with subcode 33. Anything else (expired token, rate limit,
    outage) must not be read as "deleted".
    """
    try:
        error = response.json().get("error", {})
    except ValueError:
        return False
    return error.get("code") == 100 and error.get("error_subcode") == 33


def _refresh_featured_outside_window(
    db: Session, access_token: str, fetched_external_ids: set
) -> Dict[str, int]:
    """Keep featured posts older than the fetched window alive.

    The bulk fetch only covers the latest posts, so a featured post outside it
    would otherwise keep its last media_url, which Instagram signs to expire
    within days. Refresh each one by ID; remove it only if Instagram says it
    was deleted.
    """
    query = db.query(GalleryPost).filter(
        GalleryPost.source_type == "instagram",
        GalleryPost.is_featured.is_(True),
        GalleryPost.external_id.isnot(None),
    )
    if fetched_external_ids:
        query = query.filter(GalleryPost.external_id.notin_(fetched_external_ids))

    refreshed = removed = 0
    for post in query.all():
        try:
            item = fetch_single_media(access_token, post.external_id)
        except httpx.HTTPStatusError as e:
            if _is_missing_media_error(e.response):
                logger.info(f"Featured Instagram post {post.external_id} was deleted on Instagram")
                db.delete(post)
                removed += 1
            else:
                logger.warning(
                    f"Could not refresh featured Instagram post {post.external_id}: "
                    f"{_api_error_message(e.response)}"
                )
            continue
        except httpx.HTTPError as e:
            logger.warning(f"Could not refresh featured Instagram post {post.external_id}: {e}")
            continue

        _apply_media_fields(post, item)
        post.updated_at = datetime.utcnow()
        refreshed += 1

    return {"refreshed": refreshed, "removed": removed}


def _save_media_items(
    db: Session, media_items: List[Dict[str, Any]], access_token: str
) -> Dict[str, Any]:
    """Upsert fetched media, refresh older featured posts, remove stale posts."""
    fetched_external_ids = set()
    synced_count = 0

    for item in media_items:
        external_id = item["id"]
        fetched_external_ids.add(external_id)

        post = db.query(GalleryPost).filter(
            GalleryPost.external_id == external_id
        ).first()
        if post:
            post.updated_at = datetime.utcnow()
        else:
            post = GalleryPost(source_type="instagram", external_id=external_id)
            db.add(post)
        _apply_media_fields(post, item)

        synced_count += 1

    featured = _refresh_featured_outside_window(db, access_token, fetched_external_ids)

    # Remove Instagram posts outside the fetched window. Featured posts are
    # exempt: they were refreshed (or removed if deleted) individually above.
    deleted_count = featured["removed"]
    if fetched_external_ids:
        stale_posts = db.query(GalleryPost).filter(
            GalleryPost.source_type == "instagram",
            GalleryPost.external_id.isnot(None),
            GalleryPost.external_id.notin_(fetched_external_ids),
            GalleryPost.is_featured.isnot(True),
        ).all()
        deleted_count += len(stale_posts)
        for post in stale_posts:
            db.delete(post)

    db.commit()

    # Update last sync timestamp
    site_settings_service.upsert_setting(
        db, "instagram_last_sync", datetime.now(timezone.utc).isoformat()
    )

    logger.info(
        f"Instagram sync complete: synced={synced_count}, "
        f"featured_refreshed={featured['refreshed']}, deleted={deleted_count}"
    )
    return {
        "synced": synced_count,
        "deleted": deleted_count,
        "featured_refreshed": featured["refreshed"],
    }


def _maybe_refresh_token(db: Session, config: Dict[str, Any]) -> None:
    """Refresh the long-lived token if it's close to expiring."""
    # ig_refresh_token only accepts Instagram Login tokens. Page tokens made
    # from a long-lived Facebook user token do not expire.
    if is_facebook_login_token(config["access_token"]):
        return

    expires_at_str = config.get("token_expires_at")
    if not expires_at_str:
        return

    try:
        expires_at = datetime.fromisoformat(expires_at_str.replace("Z", "+00:00"))
    except (ValueError, AttributeError):
        return

    now = datetime.now(timezone.utc)
    if expires_at - now > timedelta(days=TOKEN_REFRESH_DAYS_BEFORE_EXPIRY):
        return

    try:
        new_token = refresh_long_lived_token(config["access_token"])
        from app.core.encryption import encrypt_value
        encrypted = encrypt_value(new_token)
        site_settings_service.upsert_setting(db, "instagram_access_token", encrypted)
        # New token is valid for 60 days
        new_expiry = now + timedelta(days=60)
        site_settings_service.upsert_setting(
            db, "instagram_token_expires_at", new_expiry.isoformat()
        )
        config["access_token"] = new_token
        logger.info("Instagram access token refreshed successfully")
    except Exception as e:
        logger.warning(f"Failed to refresh Instagram token: {e}")


def refresh_long_lived_token(access_token: str) -> str:
    """Refresh a long-lived Instagram token (valid for 60 days).

    Raises on failure.
    """
    url = f"{GRAPH_API_BASE}/refresh_access_token"
    params = {
        "grant_type": "ig_refresh_token",
        "access_token": access_token,
    }

    with httpx.Client(timeout=15) as client:
        response = client.get(url, params=params)
        response.raise_for_status()
        data = response.json()
        return data["access_token"]


def maybe_trigger_sync(db: Session) -> None:
    """Trigger a background sync if the last sync is stale (>1 hour).

    Non-blocking: spawns a daemon thread if sync is needed.
    Thread-safe via _sync_lock.
    """
    global _sync_in_progress, _last_background_attempt

    config = get_instagram_config(db)
    if not config:
        return

    last_sync_raw = site_settings_service.get_setting(db, "instagram_last_sync")
    if last_sync_raw:
        last_sync_str = last_sync_raw.strip('"')
        try:
            last_sync = datetime.fromisoformat(last_sync_str.replace("Z", "+00:00"))
            elapsed = (datetime.now(timezone.utc) - last_sync).total_seconds()
            if elapsed < SYNC_TTL_SECONDS:
                return
        except (ValueError, AttributeError):
            pass  # Invalid timestamp, trigger sync

    if not _sync_lock.acquire(blocking=False):
        return  # Another sync check is in progress

    try:
        if _sync_in_progress:
            return

        now = time.monotonic()
        if (
            _last_background_attempt is not None
            and now - _last_background_attempt < SYNC_TTL_SECONDS
        ):
            return  # Recent attempt (likely failed); don't retry every request

        _last_background_attempt = now
        _sync_in_progress = True
        thread = threading.Thread(target=_background_sync, daemon=True)
        thread.start()
    finally:
        _sync_lock.release()


def _background_sync() -> None:
    """Run sync in a background thread with its own DB session."""
    global _sync_in_progress
    try:
        db = SessionLocal()
        try:
            sync_instagram_posts(db)
        finally:
            db.close()
    except Exception as e:
        logger.error(f"Background Instagram sync failed: {e}")
    finally:
        _sync_in_progress = False
