import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  kundaliProfiles,
  savedMatches,
  userPreferences,
  users,
  worksheets,
} from './schema.ts';

export interface ProfileInput {
  name: string;
  gender: string;
  birthDate: string;
  birthTime: string;
  placeName: string;
  latitude: number;
  longitude: number;
  timezone: string;
  utcOffsetMinutes?: number | null;
  ayanamsa?: string;
  houseSystem?: string;
  nodeMode?: string;
  notes?: string;
  tags?: string;
  isPrimary?: boolean;
}

export interface PreferencesInput {
  defaultChartStyle?: string;
  defaultAyanamsa?: string;
  defaultLanguage?: string;
  defaultTheme?: string;
  nodeMode?: string;
  dashaYearDays?: number;
}

export async function getOrCreateUser(uid: string, email: string, displayName = '') {
  try {
    const result = await db
      .insert(users)
      .values({ uid, email, displayName })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, displayName },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Unable to synchronize account record. Please try again.', { cause: error });
  }
}

export async function listProfiles(userId: number) {
  try {
    return await db
      .select()
      .from(kundaliProfiles)
      .where(eq(kundaliProfiles.userId, userId))
      .orderBy(desc(kundaliProfiles.isPrimary), desc(kundaliProfiles.updatedAt));
  } catch (error) {
    console.error('Failed to list Kundali profiles:', error);
    throw new Error('Unable to load saved Kundali profiles.', { cause: error });
  }
}

export async function createProfile(userId: number, input: ProfileInput) {
  try {
    if (input.isPrimary) {
      await db
        .update(kundaliProfiles)
        .set({ isPrimary: false })
        .where(eq(kundaliProfiles.userId, userId));
    }
    const [created] = await db
      .insert(kundaliProfiles)
      .values({
        userId,
        name: input.name,
        gender: input.gender || 'unspecified',
        birthDate: input.birthDate,
        birthTime: input.birthTime,
        placeName: input.placeName,
        latitude: input.latitude,
        longitude: input.longitude,
        timezone: input.timezone,
        utcOffsetMinutes: input.utcOffsetMinutes ?? null,
        ayanamsa: input.ayanamsa || 'lahiri',
        houseSystem: input.houseSystem || 'placidus',
        nodeMode: input.nodeMode || 'true',
        notes: input.notes || '',
        tags: input.tags || '',
        isPrimary: Boolean(input.isPrimary),
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to create Kundali profile:', error);
    throw new Error('Unable to save Kundali profile.', { cause: error });
  }
}

export async function updateProfile(userId: number, profileId: number, input: ProfileInput) {
  try {
    if (input.isPrimary) {
      await db
        .update(kundaliProfiles)
        .set({ isPrimary: false })
        .where(eq(kundaliProfiles.userId, userId));
    }
    const [updated] = await db
      .update(kundaliProfiles)
      .set({
        name: input.name,
        gender: input.gender || 'unspecified',
        birthDate: input.birthDate,
        birthTime: input.birthTime,
        placeName: input.placeName,
        latitude: input.latitude,
        longitude: input.longitude,
        timezone: input.timezone,
        utcOffsetMinutes: input.utcOffsetMinutes ?? null,
        ayanamsa: input.ayanamsa || 'lahiri',
        houseSystem: input.houseSystem || 'placidus',
        nodeMode: input.nodeMode || 'true',
        notes: input.notes || '',
        tags: input.tags || '',
        isPrimary: Boolean(input.isPrimary),
        updatedAt: new Date(),
      })
      .where(and(eq(kundaliProfiles.id, profileId), eq(kundaliProfiles.userId, userId)))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Failed to update Kundali profile:', error);
    throw new Error('Unable to update Kundali profile.', { cause: error });
  }
}

export async function deleteProfile(userId: number, profileId: number) {
  try {
    const [deleted] = await db
      .delete(kundaliProfiles)
      .where(and(eq(kundaliProfiles.id, profileId), eq(kundaliProfiles.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    console.error('Failed to delete Kundali profile:', error);
    throw new Error('Unable to delete Kundali profile.', { cause: error });
  }
}

export async function listMatches(userId: number) {
  try {
    return await db
      .select()
      .from(savedMatches)
      .where(eq(savedMatches.userId, userId))
      .orderBy(desc(savedMatches.createdAt));
  } catch (error) {
    console.error('Failed to list saved matches:', error);
    throw new Error('Unable to load saved matchmaking reports.', { cause: error });
  }
}

export async function createMatch(
  userId: number,
  title: string,
  boyPayload: unknown,
  girlPayload: unknown,
  totalScore: number,
  notes = '',
) {
  try {
    const [created] = await db
      .insert(savedMatches)
      .values({ userId, title, boyPayload, girlPayload, totalScore, notes })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to save match:', error);
    throw new Error('Unable to save matchmaking report.', { cause: error });
  }
}

export async function deleteMatch(userId: number, matchId: number) {
  try {
    const [deleted] = await db
      .delete(savedMatches)
      .where(and(eq(savedMatches.id, matchId), eq(savedMatches.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    console.error('Failed to delete match:', error);
    throw new Error('Unable to delete matchmaking report.', { cause: error });
  }
}

export async function listWorksheets(userId: number) {
  try {
    return await db
      .select()
      .from(worksheets)
      .where(eq(worksheets.userId, userId))
      .orderBy(desc(worksheets.updatedAt));
  } catch (error) {
    console.error('Failed to list worksheets:', error);
    throw new Error('Unable to load custom worksheets.', { cause: error });
  }
}

export async function upsertWorksheet(
  userId: number,
  title: string,
  layoutJson: unknown,
  worksheetId?: number,
) {
  try {
    if (worksheetId) {
      const [updated] = await db
        .update(worksheets)
        .set({ title, layoutJson, updatedAt: new Date() })
        .where(and(eq(worksheets.id, worksheetId), eq(worksheets.userId, userId)))
        .returning();
      if (updated) return updated;
    }
    const [created] = await db
      .insert(worksheets)
      .values({ userId, title, layoutJson })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to save worksheet:', error);
    throw new Error('Unable to save worksheet layout.', { cause: error });
  }
}

export async function deleteWorksheet(userId: number, worksheetId: number) {
  try {
    const [deleted] = await db
      .delete(worksheets)
      .where(and(eq(worksheets.id, worksheetId), eq(worksheets.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    console.error('Failed to delete worksheet:', error);
    throw new Error('Unable to delete worksheet.', { cause: error });
  }
}

export async function getPreferences(userId: number) {
  try {
    const rows = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId));
    return rows[0] ?? null;
  } catch (error) {
    console.error('Failed to load user preferences:', error);
    throw new Error('Unable to load calculation preferences.', { cause: error });
  }
}

export async function savePreferences(userId: number, input: PreferencesInput) {
  try {
    const [saved] = await db
      .insert(userPreferences)
      .values({
        userId,
        defaultChartStyle: input.defaultChartStyle || 'north',
        defaultAyanamsa: input.defaultAyanamsa || 'lahiri',
        defaultLanguage: input.defaultLanguage || 'en',
        defaultTheme: input.defaultTheme || 'light',
        nodeMode: input.nodeMode || 'true',
        dashaYearDays: input.dashaYearDays || 365.25,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: {
          defaultChartStyle: input.defaultChartStyle || 'north',
          defaultAyanamsa: input.defaultAyanamsa || 'lahiri',
          defaultLanguage: input.defaultLanguage || 'en',
          defaultTheme: input.defaultTheme || 'light',
          nodeMode: input.nodeMode || 'true',
          dashaYearDays: input.dashaYearDays || 365.25,
          updatedAt: new Date(),
        },
      })
      .returning();
    return saved;
  } catch (error) {
    console.error('Failed to save user preferences:', error);
    throw new Error('Unable to save calculation preferences.', { cause: error });
  }
}
