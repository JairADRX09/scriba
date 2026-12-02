CREATE TABLE world_meta (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL
);

CREATE TABLE stories (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    reading_order INTEGER NOT NULL
);

CREATE TABLE documents (
    id TEXT PRIMARY KEY,
    story_id TEXT NOT NULL REFERENCES stories(id),
    title TEXT NOT NULL,
    reading_order INTEGER NOT NULL,
    body_json TEXT NOT NULL,
    body_text TEXT NOT NULL,
    draft_version INTEGER NOT NULL DEFAULT 0,
    selection_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE resources (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('idea', 'character', 'place', 'event', 'generic')),
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    aliases_json TEXT NOT NULL DEFAULT '[]',
    properties_json TEXT NOT NULL DEFAULT '{}',
    draft_version INTEGER NOT NULL DEFAULT 0
);

PRAGMA user_version = 1;
