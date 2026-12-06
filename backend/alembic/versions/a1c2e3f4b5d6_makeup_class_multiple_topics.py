"""Let a makeup class cover several topics

Replaces the single ``topic`` column with a ``topics`` array. Each existing
class keeps its topic as the only entry.

Revision ID: a1c2e3f4b5d6
Revises: e6f7a8b9c0d1
Create Date: 2026-12-06
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "a1c2e3f4b5d6"
down_revision: Union[str, None] = "e6f7a8b9c0d1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TOPICS_SQL = (
    "'bridal', 'everyday', 'special_effects', 'editorial', 'corrective', "
    "'stage_theater', 'airbrush', 'contouring', 'eye_makeup', 'other'"
)


def upgrade() -> None:
    op.add_column(
        "makeup_classes",
        sa.Column("topics", postgresql.ARRAY(sa.String(length=100)), nullable=True),
    )
    op.execute("UPDATE makeup_classes SET topics = ARRAY[topic]::varchar[]")
    op.alter_column("makeup_classes", "topics", nullable=False)
    op.create_check_constraint(
        "makeup_classes_topics_check",
        "makeup_classes",
        f"cardinality(topics) >= 1 AND topics <@ ARRAY[{TOPICS_SQL}]::varchar[]",
    )
    op.create_index(
        "idx_makeup_classes_topics", "makeup_classes", ["topics"], postgresql_using="gin"
    )

    op.drop_index("idx_makeup_classes_level_topic", table_name="makeup_classes")
    op.drop_index("ix_makeup_classes_topic", table_name="makeup_classes")
    op.drop_constraint("makeup_classes_topic_check", "makeup_classes", type_="check")
    op.drop_column("makeup_classes", "topic")


def downgrade() -> None:
    # Lossy: a class keeps only its first topic.
    op.add_column(
        "makeup_classes", sa.Column("topic", sa.String(length=100), nullable=True)
    )
    op.execute("UPDATE makeup_classes SET topic = topics[1]")
    op.alter_column("makeup_classes", "topic", nullable=False)
    op.create_check_constraint(
        "makeup_classes_topic_check", "makeup_classes", f"topic IN ({TOPICS_SQL})"
    )
    op.create_index("ix_makeup_classes_topic", "makeup_classes", ["topic"])
    op.create_index(
        "idx_makeup_classes_level_topic", "makeup_classes", ["skill_level", "topic"]
    )

    op.drop_index("idx_makeup_classes_topics", table_name="makeup_classes")
    op.drop_constraint("makeup_classes_topics_check", "makeup_classes", type_="check")
    op.drop_column("makeup_classes", "topics")
