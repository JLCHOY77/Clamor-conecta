-- Additive: historical accounts retain email access until an alias is assigned.
ALTER TABLE public.users ADD COLUMN username text;
ALTER TABLE public.users ADD CONSTRAINT users_username_format CHECK (username IS NULL OR username ~ '^[A-Za-z0-9][A-Za-z0-9._-]{2,31}$');
CREATE UNIQUE INDEX users_username_unique ON public.users(lower(username));
CREATE TABLE private.login_attempts (
 key text PRIMARY KEY,
 attempts integer NOT NULL CHECK(attempts>0),
 expires_at timestamptz NOT NULL
);
CREATE INDEX login_attempts_expiry ON private.login_attempts(expires_at);
REVOKE ALL ON private.login_attempts FROM PUBLIC,anon,authenticated;
ALTER TABLE private.login_attempts ENABLE ROW LEVEL SECURITY;
