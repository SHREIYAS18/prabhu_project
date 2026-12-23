import { index, integer, jsonb, pgTable, serial, text, timestamp, unique } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial().primaryKey(),
  otr_id: text().notNull().unique(),
  full_name: text().notNull(),
  email: text().notNull().unique(),
  mobile: text().notNull(),
  password_hash: text().notNull(),
  role: text().notNull().default('user'),
  state: text().notNull(),
  district: text().notNull(),
  community_category: text().notNull(),
  annual_income: integer().notNull(),
  occupation: text().notNull(),
  education_qualification: text().notNull(),
  aadhaar_last4: text(),
  profile_details: jsonb().$type<Record<string, unknown>>(),
});

export const sessions = pgTable('sessions', {
  id: text().primaryKey(),
  user_id: integer().notNull().references(() => users.id, { onDelete: 'cascade' }),
  expires_at: timestamp({ withTimezone: true }).notNull(),
}, (table) => [index().on(table.user_id, table.expires_at)]);

export const schemes = pgTable('schemes', {
  id: serial().primaryKey(),
  external_id: text().notNull().unique(),
  title: text().notNull(),
  source_portal: text().notNull(),
  portal_url: text().notNull(),
  item_type: text().notNull(),
  level: text().notNull(),
  state: text().notNull(),
  field_category: text().notNull(),
  benefit_summary: text().notNull(),
  last_date: text(),
  eligibility_rules: jsonb().$type<Record<string, unknown>>().notNull(),
  required_documents: jsonb().$type<string[]>().notNull(),
});

export const applications = pgTable('applications', {
  id: serial().primaryKey(),
  reference_no: text().notNull().unique(),
  user_id: integer().notNull().references(() => users.id),
  scheme_id: integer().notNull().references(() => schemes.id),
  form_data: jsonb().$type<Record<string, unknown>>().notNull(),
  status: text().notNull().default('Submitted'),
  submitted_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (table) => [unique().on(table.user_id, table.scheme_id)]);
