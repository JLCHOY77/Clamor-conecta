-- Clamor Conecta: PostgreSQL17. Application access goes through server APIs.
CREATE SCHEMA IF NOT EXISTS private;
CREATE TABLE public.users (
 id text PRIMARY KEY, email text NOT NULL, name text NOT NULL, role text NOT NULL,
 active integer NOT NULL DEFAULT 1, can_export integer NOT NULL DEFAULT 0,
 identity_id text, created_at text NOT NULL, updated_at text NOT NULL
);
CREATE TABLE public.branches (
 id text PRIMARY KEY, name text NOT NULL, normalized_name text NOT NULL,
 address text NOT NULL DEFAULT '', description text NOT NULL DEFAULT '', active integer NOT NULL DEFAULT 1,
 created_at text NOT NULL, updated_at text NOT NULL
);
CREATE TABLE public.user_branches (
 id text PRIMARY KEY, user_id text NOT NULL REFERENCES public.users(id), branch_id text NOT NULL REFERENCES public.branches(id),
 can_view_confidential integer NOT NULL DEFAULT 0
);
CREATE TABLE public.people (
 id text PRIMARY KEY, first_name text NOT NULL, last_name text NOT NULL, cedula text NOT NULL,
 normalized_cedula text NOT NULL, search_text text NOT NULL, birth_date text, declared_age integer,
 age_declared_at text, occupation text NOT NULL, notes text NOT NULL DEFAULT '', photo_key text,
 created_at text NOT NULL, updated_at text NOT NULL
);
CREATE TABLE public.visits (
 id text PRIMARY KEY, person_id text NOT NULL REFERENCES public.people(id), branch_id text NOT NULL REFERENCES public.branches(id),
 entry_at text NOT NULL, exit_at text, entry_notes text NOT NULL DEFAULT '', exit_notes text NOT NULL DEFAULT '',
 entry_user text NOT NULL, exit_user text, voided_at text, void_reason text, void_user text,
 created_at text NOT NULL, updated_at text NOT NULL
);
CREATE TABLE public.audit (
 id text PRIMARY KEY, user_id text NOT NULL, user_name text NOT NULL, action text NOT NULL, entity text NOT NULL,
 entity_id text NOT NULL, at text NOT NULL, before_json text, after_json text, reason text
);
CREATE TABLE public.settings (
 id text PRIMARY KEY, timezone text NOT NULL DEFAULT 'America/Panama', retention_days integer, last_backup text
);
CREATE TABLE public.photos (
 id text PRIMARY KEY, person_id text NOT NULL REFERENCES public.people(id), content bytea NOT NULL,
 content_type text NOT NULL, size integer NOT NULL, updated_at text NOT NULL
);
CREATE TABLE public.intakes (
 id text PRIMARY KEY, person_id text NOT NULL REFERENCES public.people(id), branch_id text NOT NULL REFERENCES public.branches(id),
 general_json text NOT NULL DEFAULT '{}', created_at text NOT NULL, updated_at text NOT NULL
);
CREATE TABLE public.intake_confidential (
 intake_id text PRIMARY KEY REFERENCES public.intakes(id), data_json text NOT NULL DEFAULT '{}', updated_at text NOT NULL
);

CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;
SET search_path = public, extensions;
CREATE UNIQUE INDEX users_email_unique ON public.users(lower(email));
CREATE UNIQUE INDEX users_identity_unique ON public.users(identity_id);
CREATE UNIQUE INDEX branches_name_unique ON public.branches(normalized_name);
CREATE UNIQUE INDEX user_branch_unique ON public.user_branches(user_id,branch_id);
CREATE UNIQUE INDEX people_cedula_unique ON public.people(normalized_cedula);
CREATE INDEX people_name_idx ON public.people(last_name,first_name);
CREATE INDEX visit_person_idx ON public.visits(person_id,entry_at);
CREATE INDEX visit_branch_idx ON public.visits(branch_id,entry_at);
CREATE INDEX audit_date_idx ON public.audit(at);
CREATE UNIQUE INDEX visits_one_open ON public.visits(person_id) WHERE exit_at IS NULL AND voided_at IS NULL;
CREATE UNIQUE INDEX photos_person_unique ON public.photos(person_id);
CREATE UNIQUE INDEX intakes_person_branch_unique ON public.intakes(person_id,branch_id);
ALTER TABLE public.users ADD CONSTRAINT users_role CHECK (role IN ('admin','operator','viewer')),
 ADD CONSTRAINT users_flags CHECK (active IN (0,1) AND can_export IN (0,1));
ALTER TABLE public.branches ADD CONSTRAINT branches_active CHECK (active IN (0,1));
ALTER TABLE public.user_branches ADD CONSTRAINT user_branch_confidential CHECK (can_view_confidential IN (0,1));
ALTER TABLE public.people ADD CONSTRAINT people_age CHECK (declared_age IS NULL OR declared_age BETWEEN 0 AND 120);
ALTER TABLE public.photos ADD CONSTRAINT photos_size CHECK (size BETWEEN 1 AND 409600 AND octet_length(content)=size),
 ADD CONSTRAINT photos_type CHECK (content_type IN ('image/jpeg','image/png','image/webp'));
ALTER TABLE public.settings ADD CONSTRAINT settings_main CHECK (id='main'),
 ADD CONSTRAINT settings_retention CHECK (retention_days IS NULL OR retention_days BETWEEN 1 AND 36500);
ALTER TABLE public.intakes ADD CONSTRAINT intakes_general_object CHECK (jsonb_typeof(general_json::jsonb)='object');
ALTER TABLE public.intake_confidential ADD CONSTRAINT intake_confidential_object CHECK (jsonb_typeof(data_json::jsonb)='object');

CREATE FUNCTION private.normalize_person() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 NEW.normalized_cedula := regexp_replace(upper(NEW.cedula),'[[:space:]-]','','g');
 IF NEW.normalized_cedula = '' THEN RAISE EXCEPTION 'invalid_cedula'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER people_normalize BEFORE INSERT OR UPDATE OF cedula,normalized_cedula ON public.people
 FOR EACH ROW EXECUTE FUNCTION private.normalize_person();

-- Only ISO instants with explicit offsets are accepted. This is independent of
-- timezone/DateStyle, allowing the immutable expression in the exclusion index.
CREATE FUNCTION private.iso_instant(value text) RETURNS timestamptz
LANGUAGE plpgsql IMMUTABLE STRICT SET search_path=pg_catalog AS $$
BEGIN
 IF value !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$' THEN
   RAISE EXCEPTION 'invalid_visit';
 END IF;
 RETURN value::timestamptz;
EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN
 RAISE EXCEPTION 'invalid_visit';
END $$;
CREATE FUNCTION private.check_visit() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE entry_time timestamptz; exit_time timestamptz;
BEGIN
 entry_time := private.iso_instant(NEW.entry_at);
 exit_time := private.iso_instant(NEW.exit_at);
 IF exit_time < entry_time THEN RAISE EXCEPTION 'invalid_visit'; END IF;
 IF entry_time > clock_timestamp() OR exit_time > clock_timestamp() THEN RAISE EXCEPTION 'future_visit'; END IF;
 IF NEW.voided_at IS NULL THEN
   -- Updating the parent row serializes per-person writes and forces a
   -- serialization failure under stale repeatable-read snapshots. This also
   -- preserves legacy point-interval semantics, which empty ranges omit.
   UPDATE public.people SET id=id WHERE id=NEW.person_id;
   IF EXISTS(SELECT 1 FROM public.visits v WHERE v.person_id=NEW.person_id
     AND v.id<>NEW.id AND v.voided_at IS NULL
     AND (v.exit_at IS NULL OR entry_time<private.iso_instant(v.exit_at))
     AND (exit_time IS NULL OR private.iso_instant(v.entry_at)<exit_time)) THEN
     RAISE EXCEPTION 'overlap_visit';
   END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER visits_valid_time BEFORE INSERT OR UPDATE ON public.visits
 FOR EACH ROW EXECUTE FUNCTION private.check_visit();
-- GiST exclusion prevents overlapping committed ranges, including concurrent
-- inserts/updates from separate connections and isolation levels.
ALTER TABLE public.visits ADD CONSTRAINT overlap_visit EXCLUDE USING gist (
 person_id WITH =,
 (tstzrange(private.iso_instant(entry_at),private.iso_instant(exit_at),'[)')) WITH &&
) WHERE (voided_at IS NULL);

-- A guarded counter serializes admin removal without a count-then-write race.
CREATE TABLE private.admin_guard (singleton boolean PRIMARY KEY CHECK(singleton), active_count integer NOT NULL CHECK(active_count>=0));
INSERT INTO private.admin_guard VALUES(true,0);
CREATE FUNCTION private.protect_last_admin() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE before_admin integer := 0; after_admin integer := 0;
BEGIN
 IF TG_OP <> 'INSERT' AND OLD.role='admin' AND OLD.active=1 THEN before_admin:=1; END IF;
 IF TG_OP <> 'DELETE' AND NEW.role='admin' AND NEW.active=1 THEN after_admin:=1; END IF;
 IF after_admin > before_admin THEN
   UPDATE private.admin_guard SET active_count=active_count+1 WHERE singleton;
 ELSIF before_admin > after_admin THEN
   UPDATE private.admin_guard SET active_count=active_count-1 WHERE singleton AND active_count>1;
   IF NOT FOUND THEN RAISE EXCEPTION 'last_admin'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER users_keep_admin AFTER INSERT OR UPDATE OR DELETE ON public.users
 FOR EACH ROW EXECUTE FUNCTION private.protect_last_admin();
CREATE FUNCTION private.immutable_audit() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN RAISE EXCEPTION 'audit_immutable'; END $$;
CREATE TRIGGER audit_no_change BEFORE UPDATE OR DELETE ON public.audit
 FOR EACH ROW EXECUTE FUNCTION private.immutable_audit();
CREATE TRIGGER audit_no_truncate BEFORE TRUNCATE ON public.audit
 FOR EACH STATEMENT EXECUTE FUNCTION private.immutable_audit();
CREATE FUNCTION private.no_user_truncate() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN RAISE EXCEPTION 'last_admin: no se permite truncar usuarios'; END $$;
CREATE TRIGGER users_no_truncate BEFORE TRUNCATE ON public.users
 FOR EACH STATEMENT EXECUTE FUNCTION private.no_user_truncate();

-- No Data API access to application tables. Server's database owner still uses
-- application authorization; RLS also denies accidental grants to client roles.
DO $$
DECLARE table_name text;
BEGIN
 FOREACH table_name IN ARRAY ARRAY['users','branches','user_branches','people','visits','audit','settings','photos','intakes','intake_confidential'] LOOP
   EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',table_name);
   EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC,anon,authenticated',table_name);
 END LOOP;
END $$;
REVOKE ALL ON SCHEMA private FROM PUBLIC,anon,authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA private FROM PUBLIC,anon,authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC,anon,authenticated;
RESET search_path;
