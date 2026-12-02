ALTER TABLE checkpoints ADD COLUMN chapter_id TEXT REFERENCES documents(id);

CREATE TABLE checkpoint_resources (
    checkpoint_id TEXT NOT NULL REFERENCES checkpoints(id),
    resource_id TEXT NOT NULL REFERENCES resources(id),
    PRIMARY KEY(checkpoint_id, resource_id)
);
CREATE INDEX checkpoint_resources_resource_idx ON checkpoint_resources(resource_id);

INSERT INTO checkpoint_resources (checkpoint_id, resource_id)
SELECT c.id, e.resource_id FROM event_points e JOIN checkpoints c ON c.point_id=e.point_id;

UPDATE checkpoints AS current
SET chapter_id = (
    SELECT document.document_id
    FROM checkpoint_revisions saved
    JOIN checkpoint_documents entry ON entry.checkpoint_revision_id=saved.id
    JOIN document_revisions document ON document.id=entry.document_revision_id
    LEFT JOIN checkpoint_documents earlier ON earlier.document_revision_id=document.id
        AND earlier.checkpoint_revision_id=(
            SELECT revision.id FROM checkpoints previous
            JOIN temporal_points p ON p.id=previous.point_id
            JOIN checkpoint_revisions revision ON revision.checkpoint_id=previous.id
            WHERE p.position < (SELECT position FROM temporal_points WHERE id=current.point_id)
            ORDER BY p.position DESC, revision.revision_number DESC LIMIT 1
        )
    WHERE saved.id=(
        SELECT id FROM checkpoint_revisions WHERE checkpoint_id=current.id
        ORDER BY revision_number DESC LIMIT 1
    )
    ORDER BY
        CASE
            WHEN earlier.document_revision_id IS NULL AND trim(document.body_text)<>'' THEN 0
            WHEN trim(document.body_text)<>'' THEN 1
            ELSE 2
        END,
        entry.reading_order DESC
    LIMIT 1
);

CREATE TABLE resource_filters (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    normalized_name TEXT NOT NULL UNIQUE
);

CREATE TABLE resource_filter_members (
    resource_id TEXT NOT NULL REFERENCES resources(id),
    filter_id TEXT NOT NULL REFERENCES resource_filters(id),
    PRIMARY KEY(resource_id, filter_id)
);
CREATE INDEX resource_filter_members_filter_idx ON resource_filter_members(filter_id);

PRAGMA user_version = 6;
