-- Compare instants numerically even for legacy/imported ISO strings with offsets.
DROP TRIGGER visits_integrity_insert;
--> statement-breakpoint
DROP TRIGGER visits_integrity_update;
--> statement-breakpoint
CREATE TRIGGER visits_integrity_insert BEFORE INSERT ON visits BEGIN
 SELECT CASE WHEN typeof(NEW.entry_at)<>'text' OR julianday(NEW.entry_at) IS NULL OR (NEW.exit_at IS NOT NULL AND (typeof(NEW.exit_at)<>'text' OR julianday(NEW.exit_at) IS NULL OR julianday(NEW.exit_at)<julianday(NEW.entry_at))) THEN RAISE(ABORT,'invalid_visit') END;
 SELECT CASE WHEN julianday(NEW.entry_at)>julianday('now') OR (NEW.exit_at IS NOT NULL AND julianday(NEW.exit_at)>julianday('now')) THEN RAISE(ABORT,'future_visit') END;
 SELECT CASE WHEN NEW.voided_at IS NULL AND EXISTS(SELECT 1 FROM visits v WHERE v.person_id=NEW.person_id AND v.voided_at IS NULL AND (v.exit_at IS NULL OR julianday(NEW.entry_at)<julianday(v.exit_at)) AND (NEW.exit_at IS NULL OR julianday(v.entry_at)<julianday(NEW.exit_at))) THEN RAISE(ABORT,'overlap_visit') END;
END;
--> statement-breakpoint
CREATE TRIGGER visits_integrity_update BEFORE UPDATE ON visits BEGIN
 SELECT CASE WHEN typeof(NEW.entry_at)<>'text' OR julianday(NEW.entry_at) IS NULL OR (NEW.exit_at IS NOT NULL AND (typeof(NEW.exit_at)<>'text' OR julianday(NEW.exit_at) IS NULL OR julianday(NEW.exit_at)<julianday(NEW.entry_at))) THEN RAISE(ABORT,'invalid_visit') END;
 SELECT CASE WHEN julianday(NEW.entry_at)>julianday('now') OR (NEW.exit_at IS NOT NULL AND julianday(NEW.exit_at)>julianday('now')) THEN RAISE(ABORT,'future_visit') END;
 SELECT CASE WHEN NEW.voided_at IS NULL AND EXISTS(SELECT 1 FROM visits v WHERE v.id<>NEW.id AND v.person_id=NEW.person_id AND v.voided_at IS NULL AND (v.exit_at IS NULL OR julianday(NEW.entry_at)<julianday(v.exit_at)) AND (NEW.exit_at IS NULL OR julianday(v.entry_at)<julianday(NEW.exit_at))) THEN RAISE(ABORT,'overlap_visit') END;
END;
