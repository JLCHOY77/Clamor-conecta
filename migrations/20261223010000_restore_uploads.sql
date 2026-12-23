-- Private, transient staging. Never expose these tables through the public REST API.
CREATE TABLE private.restore_uploads (
 id text PRIMARY KEY,
 user_id text NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
 size integer NOT NULL CHECK (size BETWEEN 1 AND 134217728),
 expires_at timestamptz NOT NULL DEFAULT (now()+interval '30 minutes')
);
CREATE INDEX restore_uploads_expiry ON private.restore_uploads(expires_at);
CREATE TABLE private.restore_chunks (
 upload_id text NOT NULL REFERENCES private.restore_uploads(id) ON DELETE CASCADE,
 chunk_index integer NOT NULL CHECK (chunk_index BETWEEN 0 AND 127),
 content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 1048576),
 PRIMARY KEY(upload_id,chunk_index)
);
REVOKE ALL ON private.restore_uploads,private.restore_chunks FROM PUBLIC,anon,authenticated;
ALTER TABLE private.restore_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.restore_chunks ENABLE ROW LEVEL SECURITY;
