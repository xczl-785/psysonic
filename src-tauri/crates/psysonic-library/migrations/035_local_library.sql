CREATE TABLE local_library_root (
    server_id TEXT NOT NULL,
    id TEXT NOT NULL,
    path TEXT NOT NULL,
    name TEXT NOT NULL,
    PRIMARY KEY (server_id, id),
    UNIQUE (server_id, path)
);

CREATE TABLE local_track_file (
    server_id TEXT NOT NULL,
    track_id TEXT NOT NULL,
    root_id TEXT NOT NULL,
    path TEXT NOT NULL,
    file_revision TEXT NOT NULL,
    PRIMARY KEY (server_id, track_id),
    UNIQUE (server_id, path),
    FOREIGN KEY (server_id, root_id) REFERENCES local_library_root (server_id, id),
    FOREIGN KEY (server_id, track_id) REFERENCES track (server_id, id) ON DELETE CASCADE
);

CREATE TABLE local_cover_cache (
    server_id TEXT NOT NULL,
    cover_id TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    bytes BLOB NOT NULL,
    PRIMARY KEY (server_id, cover_id)
);
