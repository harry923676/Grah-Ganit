import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const kundaliProfiles = pgTable('kundali_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  gender: text('gender').default('unspecified').notNull(),
  birthDate: text('birth_date').notNull(), // YYYY-MM-DD
  birthTime: text('birth_time').notNull(), // HH:mm:ss
  placeName: text('place_name').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  timezone: text('timezone').notNull(),
  utcOffsetMinutes: doublePrecision('utc_offset_minutes'),
  ayanamsa: text('ayanamsa').default('lahiri').notNull(),
  houseSystem: text('house_system').default('placidus').notNull(),
  nodeMode: text('node_mode').default('true').notNull(),
  notes: text('notes').default('').notNull(),
  tags: text('tags').default('').notNull(),
  isPrimary: boolean('is_primary').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const savedMatches = pgTable('saved_matches', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  boyPayload: jsonb('boy_payload').notNull(),
  girlPayload: jsonb('girl_payload').notNull(),
  totalScore: doublePrecision('total_score').notNull(),
  notes: text('notes').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const worksheets = pgTable('worksheets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  layoutJson: jsonb('layout_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userPreferences = pgTable('user_preferences', {
  userId: integer('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  defaultChartStyle: text('default_chart_style').default('north').notNull(),
  defaultAyanamsa: text('default_ayanamsa').default('lahiri').notNull(),
  defaultLanguage: text('default_language').default('en').notNull(),
  defaultTheme: text('default_theme').default('light').notNull(),
  nodeMode: text('node_mode').default('true').notNull(),
  dashaYearDays: doublePrecision('dasha_year_days').default(365.25).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many, one }) => ({
  kundaliProfiles: many(kundaliProfiles),
  savedMatches: many(savedMatches),
  worksheets: many(worksheets),
  preferences: one(userPreferences, {
    fields: [users.id],
    references: [userPreferences.userId],
  }),
}));

export const kundaliProfilesRelations = relations(kundaliProfiles, ({ one }) => ({
  owner: one(users, {
    fields: [kundaliProfiles.userId],
    references: [users.id],
  }),
}));

export const savedMatchesRelations = relations(savedMatches, ({ one }) => ({
  owner: one(users, {
    fields: [savedMatches.userId],
    references: [users.id],
  }),
}));

export const worksheetsRelations = relations(worksheets, ({ one }) => ({
  owner: one(users, {
    fields: [worksheets.userId],
    references: [users.id],
  }),
}));
