CREATE TABLE `audit` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`user_name` text NOT NULL,
	`action` text NOT NULL,
	`entity` text NOT NULL,
	`entity_id` text NOT NULL,
	`at` text NOT NULL,
	`before_json` text,
	`after_json` text,
	`reason` text
);
--> statement-breakpoint
CREATE INDEX `audit_date_idx` ON `audit` (`at`);--> statement-breakpoint
CREATE TABLE `branches` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`normalized_name` text NOT NULL,
	`address` text DEFAULT '' NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`active` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `branches_name_unique` ON `branches` (`normalized_name`);--> statement-breakpoint
CREATE TABLE `people` (
	`id` text PRIMARY KEY NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`cedula` text NOT NULL,
	`normalized_cedula` text NOT NULL,
	`search_text` text NOT NULL,
	`birth_date` text,
	`declared_age` integer,
	`age_declared_at` text,
	`occupation` text NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`photo_key` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `people_cedula_unique` ON `people` (`normalized_cedula`);--> statement-breakpoint
CREATE INDEX `people_name_idx` ON `people` (`last_name`,`first_name`);--> statement-breakpoint
CREATE TABLE `settings` (
	`id` text PRIMARY KEY NOT NULL,
	`timezone` text DEFAULT 'America/Panama' NOT NULL,
	`retention_days` integer,
	`last_backup` text
);
--> statement-breakpoint
CREATE TABLE `user_branches` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`branch_id` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`branch_id`) REFERENCES `branches`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_branch_unique` ON `user_branches` (`user_id`,`branch_id`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`role` text NOT NULL,
	`active` integer DEFAULT 1 NOT NULL,
	`can_export` integer DEFAULT 0 NOT NULL,
	`identity_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_identity_unique` ON `users` (`identity_id`);--> statement-breakpoint
CREATE TABLE `visits` (
	`id` text PRIMARY KEY NOT NULL,
	`person_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`entry_at` text NOT NULL,
	`exit_at` text,
	`entry_notes` text DEFAULT '' NOT NULL,
	`exit_notes` text DEFAULT '' NOT NULL,
	`entry_user` text NOT NULL,
	`exit_user` text,
	`voided_at` text,
	`void_reason` text,
	`void_user` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`branch_id`) REFERENCES `branches`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `visit_person_idx` ON `visits` (`person_id`,`entry_at`);--> statement-breakpoint
CREATE INDEX `visit_branch_idx` ON `visits` (`branch_id`,`entry_at`);--> statement-breakpoint
CREATE UNIQUE INDEX visits_one_open ON visits(person_id) WHERE exit_at IS NULL AND voided_at IS NULL;
--> statement-breakpoint
CREATE TRIGGER visits_integrity_insert BEFORE INSERT ON visits WHEN NEW.voided_at IS NULL BEGIN
 SELECT CASE WHEN julianday(NEW.entry_at) IS NULL OR (NEW.exit_at IS NOT NULL AND (julianday(NEW.exit_at) IS NULL OR NEW.exit_at<NEW.entry_at)) THEN RAISE(ABORT,'invalid_visit') END;
 SELECT CASE WHEN julianday(NEW.entry_at)>julianday('now') OR (NEW.exit_at IS NOT NULL AND julianday(NEW.exit_at)>julianday('now')) THEN RAISE(ABORT,'future_visit') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM visits v WHERE v.person_id=NEW.person_id AND v.voided_at IS NULL AND (v.exit_at IS NULL OR NEW.entry_at<v.exit_at) AND (NEW.exit_at IS NULL OR v.entry_at<NEW.exit_at)) THEN RAISE(ABORT,'overlap_visit') END;
END;
--> statement-breakpoint
CREATE TRIGGER visits_integrity_update BEFORE UPDATE ON visits WHEN NEW.voided_at IS NULL BEGIN
 SELECT CASE WHEN julianday(NEW.entry_at) IS NULL OR (NEW.exit_at IS NOT NULL AND (julianday(NEW.exit_at) IS NULL OR NEW.exit_at<NEW.entry_at)) THEN RAISE(ABORT,'invalid_visit') END;
 SELECT CASE WHEN julianday(NEW.entry_at)>julianday('now') OR (NEW.exit_at IS NOT NULL AND julianday(NEW.exit_at)>julianday('now')) THEN RAISE(ABORT,'future_visit') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM visits v WHERE v.id<>NEW.id AND v.person_id=NEW.person_id AND v.voided_at IS NULL AND (v.exit_at IS NULL OR NEW.entry_at<v.exit_at) AND (NEW.exit_at IS NULL OR v.entry_at<NEW.exit_at)) THEN RAISE(ABORT,'overlap_visit') END;
END;
--> statement-breakpoint
CREATE TRIGGER users_last_admin BEFORE UPDATE ON users WHEN OLD.role='admin' AND OLD.active=1 AND (NEW.role<>'admin' OR NEW.active<>1) AND (SELECT COUNT(*) FROM users WHERE role='admin' AND active=1)=1 BEGIN SELECT RAISE(ABORT,'last_admin'); END;
--> statement-breakpoint
CREATE TRIGGER users_last_admin_delete BEFORE DELETE ON users WHEN OLD.role='admin' AND OLD.active=1 AND (SELECT COUNT(*) FROM users WHERE role='admin' AND active=1)=1 BEGIN SELECT RAISE(ABORT,'last_admin'); END;
--> statement-breakpoint
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'audit_immutable'); END;
--> statement-breakpoint
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'audit_immutable'); END;
