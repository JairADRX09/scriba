CREATE TABLE assets (
    hash TEXT PRIMARY KEY,
    mime TEXT NOT NULL CHECK (mime IN ('image/jpeg','image/png')),
    width INTEGER NOT NULL CHECK (width > 0),
    height INTEGER NOT NULL CHECK (height > 0),
    bytes INTEGER NOT NULL CHECK (bytes > 0)
);

CREATE TABLE resource_images (
    resource_id TEXT PRIMARY KEY REFERENCES resources(id),
    asset_hash TEXT NOT NULL REFERENCES assets(hash)
);

CREATE TABLE world_map (
    singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
    asset_hash TEXT NOT NULL REFERENCES assets(hash)
);

CREATE TABLE map_marker (
    singleton INTEGER PRIMARY KEY REFERENCES world_map(singleton) CHECK (singleton = 1),
    location_id TEXT NOT NULL REFERENCES resources(id),
    x REAL NOT NULL CHECK (x BETWEEN 0.0 AND 1.0),
    y REAL NOT NULL CHECK (y BETWEEN 0.0 AND 1.0)
);

PRAGMA user_version = 4;
