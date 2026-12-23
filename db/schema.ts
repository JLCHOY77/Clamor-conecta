import { sql } from 'drizzle-orm';
import { pgTable, text, integer, uniqueIndex, index, customType } from 'drizzle-orm/pg-core';
const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });
export const users = pgTable('users', {
  id: text('id').primaryKey(), email: text('email').notNull(), username: text('username'), name: text('name').notNull(), role: text('role').notNull(),
  active: integer('active').notNull().default(1), can_export: integer('can_export').notNull().default(0), identity_id: text('identity_id'),
  created_at: text('created_at').notNull(), updated_at: text('updated_at').notNull(),
}, t => [uniqueIndex('users_email_unique').on(sql`lower(${t.email})`), uniqueIndex('users_identity_unique').on(t.identity_id), uniqueIndex('users_username_unique').on(sql`lower(${t.username})`)]);
export const branches = pgTable('branches', {
  id: text('id').primaryKey(), name: text('name').notNull(), normalized_name: text('normalized_name').notNull(),
  address: text('address').notNull().default(''), description: text('description').notNull().default(''), active: integer('active').notNull().default(1),
  created_at: text('created_at').notNull(), updated_at: text('updated_at').notNull(),
}, t => [uniqueIndex('branches_name_unique').on(t.normalized_name)]);
export const userBranches = pgTable('user_branches', {
  id: text('id').primaryKey(), user_id: text('user_id').notNull().references(() => users.id), branch_id: text('branch_id').notNull().references(() => branches.id),
  can_view_confidential: integer('can_view_confidential').notNull().default(0),
}, t => [uniqueIndex('user_branch_unique').on(t.user_id,t.branch_id)]);
export const people = pgTable('people', {
  id: text('id').primaryKey(), first_name: text('first_name').notNull(), last_name: text('last_name').notNull(), cedula: text('cedula').notNull(),
  normalized_cedula: text('normalized_cedula').notNull(), search_text: text('search_text').notNull(), birth_date: text('birth_date'),
  declared_age: integer('declared_age'), age_declared_at: text('age_declared_at'), occupation: text('occupation').notNull(),
  notes: text('notes').notNull().default(''), photo_key: text('photo_key'), created_at: text('created_at').notNull(), updated_at: text('updated_at').notNull(),
}, t => [uniqueIndex('people_cedula_unique').on(t.normalized_cedula), index('people_name_idx').on(t.last_name,t.first_name)]);
export const visits = pgTable('visits', {
  id: text('id').primaryKey(), person_id: text('person_id').notNull().references(() => people.id), branch_id: text('branch_id').notNull().references(() => branches.id),
  entry_at: text('entry_at').notNull(), exit_at: text('exit_at'), entry_notes: text('entry_notes').notNull().default(''), exit_notes: text('exit_notes').notNull().default(''),
  entry_user: text('entry_user').notNull(), exit_user: text('exit_user'), voided_at: text('voided_at'), void_reason: text('void_reason'), void_user: text('void_user'),
  created_at: text('created_at').notNull(), updated_at: text('updated_at').notNull(),
}, t => [index('visit_person_idx').on(t.person_id,t.entry_at), index('visit_branch_idx').on(t.branch_id,t.entry_at),
  uniqueIndex('visits_one_open').on(t.person_id).where(sql`${t.exit_at} is null and ${t.voided_at} is null`)]);
export const audit = pgTable('audit', {
  id: text('id').primaryKey(), user_id: text('user_id').notNull(), user_name: text('user_name').notNull(), action: text('action').notNull(), entity: text('entity').notNull(),
  entity_id: text('entity_id').notNull(), at: text('at').notNull(), before_json: text('before_json'), after_json: text('after_json'), reason: text('reason'),
}, t => [index('audit_date_idx').on(t.at)]);
export const settings = pgTable('settings', {
  id: text('id').primaryKey(), timezone: text('timezone').notNull().default('America/Panama'), retention_days: integer('retention_days'), last_backup: text('last_backup'),
});
export const photos = pgTable('photos', {
  id: text('id').primaryKey(), person_id: text('person_id').notNull().references(() => people.id), content: bytea('content').notNull(),
  content_type: text('content_type').notNull(), size: integer('size').notNull(), updated_at: text('updated_at').notNull(),
}, t => [uniqueIndex('photos_person_unique').on(t.person_id)]);
export const intakes = pgTable('intakes', {
  id: text('id').primaryKey(), person_id: text('person_id').notNull().references(() => people.id), branch_id: text('branch_id').notNull().references(() => branches.id),
  general_json: text('general_json').notNull().default('{}'), created_at: text('created_at').notNull(), updated_at: text('updated_at').notNull(),
}, t => [uniqueIndex('intakes_person_branch_unique').on(t.person_id,t.branch_id)]);
export const intakeConfidential = pgTable('intake_confidential', {
  intake_id: text('intake_id').primaryKey().references(() => intakes.id), data_json: text('data_json').notNull().default('{}'), updated_at: text('updated_at').notNull(),
});
// Check constraints, triggers, grants and exclusion indexes are maintained by
// versioned SQL in migrations/, not by runtime schema generation.
