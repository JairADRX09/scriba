CREATE TABLE temporal_points (
    id TEXT PRIMARY KEY,
    position INTEGER NOT NULL UNIQUE,
    fictional_date TEXT,
    label TEXT NOT NULL
);

CREATE TABLE checkpoints (
    id TEXT PRIMARY KEY,
    point_id TEXT NOT NULL UNIQUE REFERENCES temporal_points(id),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE document_revisions (
    id TEXT PRIMARY KEY,
    document_id TEXT NOT NULL REFERENCES documents(id),
    content_hash TEXT NOT NULL,
    title TEXT NOT NULL,
    body_json TEXT NOT NULL,
    body_text TEXT NOT NULL,
    UNIQUE(document_id, content_hash)
);

CREATE TABLE checkpoint_revisions (
    id TEXT PRIMARY KEY,
    checkpoint_id TEXT NOT NULL REFERENCES checkpoints(id),
    revision_number INTEGER NOT NULL,
    snapshot_json TEXT NOT NULL,
    input_hash TEXT NOT NULL,
    UNIQUE(checkpoint_id, revision_number)
);

CREATE TABLE checkpoint_documents (
    checkpoint_revision_id TEXT NOT NULL REFERENCES checkpoint_revisions(id),
    document_revision_id TEXT NOT NULL REFERENCES document_revisions(id),
    reading_order INTEGER NOT NULL,
    PRIMARY KEY (checkpoint_revision_id, document_revision_id)
);

CREATE TABLE event_points (
    resource_id TEXT PRIMARY KEY REFERENCES resources(id),
    point_id TEXT NOT NULL REFERENCES temporal_points(id)
);

CREATE TABLE analysis_jobs (
    id TEXT PRIMARY KEY,
    checkpoint_revision_id TEXT NOT NULL UNIQUE REFERENCES checkpoint_revisions(id),
    status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'needs_input', 'completed', 'deferred', 'failed', 'cancelled', 'stale')),
    attempts INTEGER NOT NULL DEFAULT 0,
    message TEXT
);

CREATE TABLE audit_log (
    id INTEGER PRIMARY KEY,
    checkpoint_id TEXT REFERENCES checkpoints(id),
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    detail TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

PRAGMA user_version = 3;
