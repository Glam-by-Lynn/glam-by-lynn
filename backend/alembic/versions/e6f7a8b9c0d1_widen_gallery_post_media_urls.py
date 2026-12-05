"""Widen gallery_posts.media_url and thumbnail_url to TEXT

Instagram CDN URLs carry long signed query strings (over 1,000 characters
seen in production), which overflowed VARCHAR(500) and made the Instagram
sync fail on insert.

Revision ID: e6f7a8b9c0d1
Revises: d3e4f5a6b7c8
Create Date: 2026-12-05

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "e6f7a8b9c0d1"
down_revision: Union[str, None] = "d3e4f5a6b7c8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column(
        "gallery_posts", "media_url",
        existing_type=sa.String(500), type_=sa.Text(), existing_nullable=False,
    )
    op.alter_column(
        "gallery_posts", "thumbnail_url",
        existing_type=sa.String(500), type_=sa.Text(), existing_nullable=True,
    )


def downgrade() -> None:
    # Truncates any URL longer than 500 characters; such URLs will not load
    # until the next Instagram sync rewrites them (and fails again at 500).
    op.alter_column(
        "gallery_posts", "thumbnail_url",
        existing_type=sa.Text(), type_=sa.String(500), existing_nullable=True,
        postgresql_using="left(thumbnail_url, 500)",
    )
    op.alter_column(
        "gallery_posts", "media_url",
        existing_type=sa.Text(), type_=sa.String(500), existing_nullable=False,
        postgresql_using="left(media_url, 500)",
    )
