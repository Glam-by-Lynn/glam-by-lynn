"""Makeup classes covering several topics, and the any-of topic filter."""
import pytest
from fastapi import status

from app.models.makeup_class import MakeupClass


def make_class(db, slug, topics, *, level="beginner", active=True):
    c = MakeupClass(
        title=slug.title(),
        slug=slug,
        skill_level=level,
        topics=topics,
        duration_days=1,
        is_active=active,
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    return c


@pytest.fixture
def classes(db_session):
    return {
        "bridal": make_class(db_session, "bridal", ["bridal", "contouring"], level="advanced"),
        "everyday": make_class(db_session, "everyday", ["everyday"]),
        "eyes": make_class(db_session, "eyes", ["eye_makeup", "everyday"]),
        "airbrush": make_class(db_session, "airbrush", ["airbrush"]),
        "hidden": make_class(db_session, "hidden", ["bridal"], active=False),
    }


def slugs(response):
    assert response.status_code == status.HTTP_200_OK, response.text
    return sorted(c["slug"] for c in response.json()["items"])


class TestPublicTopicFilter:
    def test_no_filter_lists_all_active(self, client, classes):
        assert slugs(client.get("/api/classes")) == ["airbrush", "bridal", "everyday", "eyes"]

    def test_classes_covering_any_selected_topic(self, client, classes):
        res = client.get("/api/classes", params=[("topics", "contouring"), ("topics", "eye_makeup")])
        assert slugs(res) == ["bridal", "eyes"]

    def test_comma_separated_topics(self, client, classes):
        assert slugs(client.get("/api/classes?topics=everyday,airbrush")) == [
            "airbrush",
            "everyday",
            "eyes",
        ]

    def test_topic_filter_combines_with_skill_level(self, client, classes):
        res = client.get("/api/classes?topics=everyday&topics=bridal&skillLevel=advanced")
        assert slugs(res) == ["bridal"]

    def test_legacy_single_topic_param(self, client, classes):
        assert slugs(client.get("/api/classes?topic=everyday")) == ["everyday", "eyes"]

    def test_response_lists_topics_and_legacy_first_topic(self, client, classes):
        item = client.get(f"/api/classes/{classes['eyes'].id}").json()
        assert item["topics"] == ["eye_makeup", "everyday"]
        assert item["topic"] == "eye_makeup"


class TestAdminTopics:
    payload = {"title": "Glam Masterclass", "skillLevel": "intermediate", "durationDays": 2}

    def test_create_with_several_topics_dedupes(self, client, admin_headers):
        res = client.post(
            "/api/admin/classes",
            json={**self.payload, "topics": ["bridal", "airbrush", "bridal"]},
            headers=admin_headers,
        )
        assert res.status_code == status.HTTP_201_CREATED, res.text
        assert res.json()["topics"] == ["bridal", "airbrush"]

    def test_create_accepts_legacy_topic(self, client, admin_headers):
        res = client.post(
            "/api/admin/classes", json={**self.payload, "topic": "editorial"}, headers=admin_headers
        )
        assert res.status_code == status.HTTP_201_CREATED, res.text
        assert res.json()["topics"] == ["editorial"]

    @pytest.mark.parametrize("topics", [[], ["nope"], None])
    def test_create_rejects_empty_unknown_or_missing_topics(self, client, admin_headers, topics):
        body = {**self.payload} if topics is None else {**self.payload, "topics": topics}
        res = client.post("/api/admin/classes", json=body, headers=admin_headers)
        assert res.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY

    def test_update_replaces_topics(self, client, admin_headers, classes):
        res = client.put(
            f"/api/admin/classes/{classes['airbrush'].id}",
            json={"topics": ["airbrush", "special_effects"]},
            headers=admin_headers,
        )
        assert res.status_code == status.HTTP_200_OK, res.text
        assert res.json()["topics"] == ["airbrush", "special_effects"]

    def test_update_without_topics_keeps_them(self, client, admin_headers, classes):
        res = client.put(
            f"/api/admin/classes/{classes['bridal'].id}",
            json={"title": "Bridal Pro"},
            headers=admin_headers,
        )
        assert res.status_code == status.HTTP_200_OK, res.text
        assert res.json()["topics"] == ["bridal", "contouring"]

    @pytest.mark.parametrize("topics", [[], None])
    def test_update_cannot_clear_topics(self, client, admin_headers, classes, topics):
        res = client.put(
            f"/api/admin/classes/{classes['bridal'].id}",
            json={"topics": topics},
            headers=admin_headers,
        )
        assert res.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY

    def test_admin_list_filters_by_any_topic(self, client, admin_headers, classes):
        res = client.get("/api/admin/classes?topics=bridal", headers=admin_headers)
        assert slugs(res) == ["bridal", "hidden"]
