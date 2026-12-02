CREATE TABLE relations (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL REFERENCES resources(id),
    object_id TEXT NOT NULL REFERENCES resources(id),
    predicate TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    UNIQUE(subject_id, object_id, predicate)
);

CREATE INDEX relation_object_idx ON relations(object_id);
PRAGMA user_version = 2;
