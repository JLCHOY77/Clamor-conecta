CREATE TABLE private.password_changes (
 identity_id text PRIMARY KEY,
 state text NOT NULL CHECK (state IN ('preparing','required')),
 created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON private.password_changes FROM PUBLIC,anon,authenticated;
ALTER TABLE private.password_changes ENABLE ROW LEVEL SECURITY;
