-- id is host + decoded path. The query string is decoration, so a link still
-- works when an app adds or strips tracking parameters.
CREATE TABLE links (
    id TEXT PRIMARY KEY,
    link TEXT NOT NULL,
    target TEXT NOT NULL,
    kind TEXT NOT NULL,
    created INTEGER NOT NULL,
    opens INTEGER NOT NULL DEFAULT 0
);
