CREATE TABLE world_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE analysis_runs (
    job_id TEXT NOT NULL REFERENCES analysis_jobs(id),
    attempt INTEGER NOT NULL,
    model_json TEXT NOT NULL,
    schema_version INTEGER NOT NULL,
    status TEXT NOT NULL,
    PRIMARY KEY(job_id, attempt)
);

CREATE TABLE fact_records (
    id TEXT PRIMARY KEY,
    checkpoint_id TEXT NOT NULL REFERENCES checkpoints(id),
    resource_id TEXT NOT NULL REFERENCES resources(id),
    property TEXT NOT NULL,
    value TEXT NOT NULL,
    perspective TEXT NOT NULL CHECK(perspective IN ('world_reality', 'public_report')),
    status TEXT NOT NULL CHECK(status IN ('accepted', 'disputed', 'superseded', 'rejected')),
    document_revision_id TEXT REFERENCES document_revisions(id),
    block_id TEXT,
    byte_offset INTEGER,
    quote TEXT NOT NULL,
    actor TEXT NOT NULL CHECK(actor IN ('model', 'author')),
    fingerprint TEXT NOT NULL UNIQUE
);

CREATE INDEX fact_projection_idx ON fact_records(resource_id, property, perspective, status);

CREATE TABLE issues (
    id TEXT PRIMARY KEY,
    checkpoint_id TEXT NOT NULL REFERENCES checkpoints(id),
    existing_fact_id TEXT NOT NULL REFERENCES fact_records(id),
    candidate_fact_id TEXT NOT NULL REFERENCES fact_records(id),
    fingerprint TEXT NOT NULL UNIQUE,
    state TEXT NOT NULL CHECK(state IN ('open','deferred','resolved','intentional','false_positive','needs_correction')),
    resolution TEXT,
    explanation TEXT
);

PRAGMA user_version = 5;
