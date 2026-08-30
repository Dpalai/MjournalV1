import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { JournalEntry, UserStreak } from '../types';
import { handleFirestoreError, OperationType, sanitizePayload } from './firestoreService';
import confetti from 'canvas-confetti';

export const STREAK_MILESTONES = [7, 30, 100];

/**
 * Returns a local calendar date key 'YYYY-MM-DD' strictly in the user's local timezone.
 * Handles Date objects, ISO strings, epoch numbers, or Firestore Timestamp objects safely.
 */
export function getLocalCalendarDateKey(
  dateInput?: Date | string | number | { toDate?: () => Date; seconds?: number } | null
): string {
  if (!dateInput) {
    return formatYMD(new Date());
  }

  let d: Date;
  if (dateInput instanceof Date) {
    d = dateInput;
  } else if (typeof dateInput === 'string' || typeof dateInput === 'number') {
    d = new Date(dateInput);
  } else if (typeof dateInput === 'object' && typeof (dateInput as any).toDate === 'function') {
    d = (dateInput as any).toDate();
  } else if (typeof dateInput === 'object' && typeof (dateInput as any).seconds === 'number') {
    d = new Date((dateInput as any).seconds * 1000);
  } else {
    d = new Date(dateInput as any);
  }

  if (isNaN(d.getTime())) {
    return formatYMD(new Date());
  }
  return formatYMD(d);
}

function formatYMD(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Calculates the exact signed difference in calendar days between two 'YYYY-MM-DD' keys.
 * dateKey2 - dateKey1 in full calendar days.
 * E.g., ('2026-08-28', '2026-08-29') => 1
 */
export function getCalendarDaysDiff(dateKey1: string, dateKey2: string): number {
  if (!dateKey1 || !dateKey2) return 0;
  const [y1, m1, d1] = dateKey1.split('-').map(Number);
  const [y2, m2, d2] = dateKey2.split('-').map(Number);

  if (isNaN(y1) || isNaN(m1) || isNaN(d1) || isNaN(y2) || isNaN(m2) || isNaN(d2)) {
    return 0;
  }

  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((utc2 - utc1) / msPerDay);
}

/**
 * Computes streak data from all historical journal entries in user's local timezone.
 */
export function calculateStreakFromEntries(entries: JournalEntry[]): UserStreak {
  const todayKey = getLocalCalendarDateKey(new Date());
  if (!entries || entries.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      lastEntryDateKey: null,
      celebratedMilestones: [],
      updatedAt: new Date().toISOString(),
    };
  }

  // Filter entries that have actual content (messages, summary, custom title, or created timestamp)
  const validEntries = entries.filter((e) =>
    (e.messages && e.messages.length > 0) ||
    (e.summary && e.summary.trim().length > 0) ||
    (e.title && e.title.trim().length > 0 && e.title !== 'Untitled Reflection') ||
    e.createdAt
  );

  const listToUse = validEntries.length > 0 ? validEntries : entries;

  // Extract unique sorted local calendar date keys (descending: newest first)
  const dateSet = new Set<string>();
  for (const e of listToUse) {
    const raw = e.createdAt || e.updatedAt || e.messages?.[0]?.timestamp;
    if (raw) {
      const key = getLocalCalendarDateKey(raw);
      if (key && !key.includes('NaN')) {
        dateSet.add(key);
      }
    }
  }

  const uniqueDates = Array.from(dateSet).sort((a, b) => (a > b ? -1 : 1));

  if (uniqueDates.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      lastEntryDateKey: null,
      celebratedMilestones: [],
      updatedAt: new Date().toISOString(),
    };
  }

  // Compute longest streak ever across all historical date keys
  let longestStreak = 0;
  let runningStreak = 0;
  let prevDateKey: string | null = null;

  // Iterate oldest to newest for historical longest streak
  const ascendingDates = [...uniqueDates].reverse();
  for (const dateKey of ascendingDates) {
    if (!prevDateKey) {
      runningStreak = 1;
    } else {
      const diff = getCalendarDaysDiff(prevDateKey, dateKey);
      if (diff === 1) {
        runningStreak += 1;
      } else if (diff > 1) {
        runningStreak = 1;
      }
    }
    prevDateKey = dateKey;
    if (runningStreak > longestStreak) {
      longestStreak = runningStreak;
    }
  }

  // Calculate current active streak based on today's local date
  const mostRecentDate = uniqueDates[0];
  const diffFromToday = getCalendarDaysDiff(mostRecentDate, todayKey);

  let currentStreak = 0;
  if (diffFromToday === 0 || diffFromToday === 1) {
    // Streak is active (either journaled today, or journaled yesterday and ready to extend today)
    currentStreak = 1;
    for (let i = 0; i < uniqueDates.length - 1; i++) {
      const diff = getCalendarDaysDiff(uniqueDates[i + 1], uniqueDates[i]);
      if (diff === 1) {
        currentStreak += 1;
      } else {
        break;
      }
    }
  } else {
    // Missed at least one full calendar day (diffFromToday >= 2), reset active streak to 0
    currentStreak = 0;
  }

  longestStreak = Math.max(longestStreak, currentStreak);

  return {
    currentStreak,
    longestStreak,
    lastEntryDateKey: mostRecentDate,
    lastEntryTimestamp: entries[0]?.createdAt || new Date().toISOString(),
    celebratedMilestones: STREAK_MILESTONES.filter((m) => currentStreak >= m),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Evaluates the streak status upon application launch or when entries update.
 * Accurately calculates ground truth from historical entries while preserving permanent records.
 */
export function evaluateStreakOnAppOpen(
  currentStreakData: UserStreak | null,
  entries: JournalEntry[] = []
): { updatedStreak: UserStreak; hasChanged: boolean } {
  const fromEntries = calculateStreakFromEntries(entries);

  if (!currentStreakData) {
    return { updatedStreak: fromEntries, hasChanged: true };
  }

  // Ground truth active streak from user entries
  const bestCurrent = entries.length > 0 ? fromEntries.currentStreak : (currentStreakData.currentStreak || 0);

  // Longest streak never decreases
  const bestLongest = Math.max(
    currentStreakData.longestStreak || 0,
    fromEntries.longestStreak || 0,
    bestCurrent
  );

  const bestLastDateKey = fromEntries.lastEntryDateKey || currentStreakData.lastEntryDateKey;

  const mergedMilestones = Array.from(
    new Set([
      ...(currentStreakData.celebratedMilestones || []),
      ...(fromEntries.celebratedMilestones || []),
      ...STREAK_MILESTONES.filter((m) => bestCurrent >= m),
    ])
  );

  const updated: UserStreak = {
    currentStreak: bestCurrent,
    longestStreak: bestLongest,
    lastEntryDateKey: bestLastDateKey,
    lastEntryTimestamp: fromEntries.lastEntryTimestamp || currentStreakData.lastEntryTimestamp || new Date().toISOString(),
    celebratedMilestones: mergedMilestones,
    updatedAt: new Date().toISOString(),
  };

  const hasChanged =
    updated.currentStreak !== currentStreakData.currentStreak ||
    updated.longestStreak !== currentStreakData.longestStreak ||
    updated.lastEntryDateKey !== currentStreakData.lastEntryDateKey ||
    updated.celebratedMilestones.length !== (currentStreakData.celebratedMilestones || []).length;

  return { updatedStreak: updated, hasChanged };
}

/**
 * Records a new journal entry creation to update the streak.
 * - Same day: streak stays unchanged.
 * - Next consecutive day (e.g. yesterday 11:58 PM and today 12:02 AM): streak increments +1.
 * - Missed days: streak restarts at 1.
 * - Returns whether it incremented and if a milestone (7, 30, 100) was freshly achieved.
 */
export function recordEntryForStreak(
  currentStreakData: UserStreak | null,
  entryTimestampInput: Date | string = new Date()
): { updatedStreak: UserStreak; incremented: boolean; achievedMilestone: number | null } {
  const entryDateKey = getLocalCalendarDateKey(entryTimestampInput);
  const nowIso = new Date().toISOString();

  let streak = currentStreakData
    ? { ...currentStreakData }
    : {
        currentStreak: 0,
        longestStreak: 0,
        lastEntryDateKey: null,
        celebratedMilestones: [] as number[],
        updatedAt: nowIso,
      };

  let incremented = false;
  let achievedMilestone: number | null = null;

  if (!streak.lastEntryDateKey) {
    // First entry ever
    streak.currentStreak = 1;
    streak.longestStreak = Math.max(streak.longestStreak, 1);
    streak.lastEntryDateKey = entryDateKey;
    streak.lastEntryTimestamp = nowIso;
    streak.updatedAt = nowIso;
    incremented = true;
  } else {
    const diffDays = getCalendarDaysDiff(streak.lastEntryDateKey, entryDateKey);

    if (diffDays === 0) {
      // Same calendar day: update timestamp, but streak count does not double-increment
      streak.lastEntryTimestamp = nowIso;
      streak.updatedAt = nowIso;
    } else if (diffDays === 1) {
      // Exactly consecutive calendar day (e.g. yesterday to today): increment streak!
      streak.currentStreak = streak.currentStreak + 1;
      streak.longestStreak = Math.max(streak.longestStreak, streak.currentStreak);
      streak.lastEntryDateKey = entryDateKey;
      streak.lastEntryTimestamp = nowIso;
      streak.updatedAt = nowIso;
      incremented = true;
    } else if (diffDays > 1) {
      // Missed at least one calendar day: restart streak at 1, preserve longest streak
      streak.currentStreak = 1;
      streak.longestStreak = Math.max(streak.longestStreak, 1);
      streak.lastEntryDateKey = entryDateKey;
      streak.lastEntryTimestamp = nowIso;
      streak.updatedAt = nowIso;
      incremented = true;
    } else {
      // Entry backdated or time shift (diffDays < 0): ensure longest is sound
      streak.longestStreak = Math.max(streak.longestStreak, streak.currentStreak);
      streak.updatedAt = nowIso;
    }
  }

  // Check milestone achievement (7, 30, 100 days)
  const celebrated = Array.isArray(streak.celebratedMilestones) ? [...streak.celebratedMilestones] : [];
  for (const milestone of STREAK_MILESTONES) {
    if (streak.currentStreak >= milestone && !celebrated.includes(milestone)) {
      achievedMilestone = milestone;
      celebrated.push(milestone);
    }
  }
  streak.celebratedMilestones = celebrated;

  return {
    updatedStreak: streak,
    incremented,
    achievedMilestone,
  };
}

/**
 * Triggers a sleek particle confetti celebration for milestones.
 */
export function triggerConfettiCelebration() {
  try {
    // Primary burst from center
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#f59e0b', '#d97706', '#fbbf24', '#fef3c7', '#10b981'],
    });

    // Secondary side cannons for enhanced delight
    setTimeout(() => {
      confetti({
        particleCount: 40,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors: ['#f59e0b', '#d97706', '#ec4899', '#8b5cf6'],
      });
      confetti({
        particleCount: 40,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors: ['#f59e0b', '#d97706', '#ec4899', '#8b5cf6'],
      });
    }, 250);
  } catch (e) {
    console.warn('Celebration confetti trigger warning:', e);
  }
}

/**
 * Saves streak data inside the user's isolated Firestore document path (/users/{userId}/settings/streak)
 * and syncs to local storage for offline resilience.
 */
export async function saveUserStreak(userId: string, streak: UserStreak): Promise<void> {
  if (!userId) return;

  const localKey = `gemini_journal_streak_${userId}`;
  try {
    localStorage.setItem(localKey, JSON.stringify(streak));
  } catch (e) {
    console.warn('Local storage streak save warning:', e);
  }

  if (!auth.currentUser) return;

  const path = `users/${userId}/settings/streak`;
  try {
    const streakRef = doc(db, 'users', userId, 'settings', 'streak');
    const cleanData = sanitizePayload({
      ...streak,
      userId,
      updatedAt: new Date().toISOString(),
    });
    await setDoc(streakRef, cleanData, { merge: true });
  } catch (error) {
    console.warn('Non-blocking user streak save error:', error);
  }
}

/**
 * Fetches user streak data from Firestore with local storage fallback.
 */
export async function fetchUserStreak(userId: string): Promise<UserStreak | null> {
  if (!userId) return null;
  const localKey = `gemini_journal_streak_${userId}`;

  let localData: UserStreak | null = null;
  try {
    const raw = localStorage.getItem(localKey);
    if (raw) localData = JSON.parse(raw);
  } catch {}

  if (!auth.currentUser) {
    return localData;
  }

  try {
    const streakRef = doc(db, 'users', userId, 'settings', 'streak');
    const docSnap = await getDoc(streakRef);
    if (docSnap.exists()) {
      const data = docSnap.data() as UserStreak;
      try {
        localStorage.setItem(localKey, JSON.stringify(data));
      } catch {}
      return data;
    }
    return localData;
  } catch (error) {
    console.warn('Could not fetch remote streak data, using local fallback:', error);
    return localData;
  }
}

/**
 * Real-time listener for user streak data under /users/{userId}/settings/streak
 */
export function subscribeUserStreak(
  userId: string,
  onUpdate: (streak: UserStreak) => void,
  onError?: (error: Error) => void
) {
  if (!userId) return () => {};

  const localKey = `gemini_journal_streak_${userId}`;
  try {
    const cached = localStorage.getItem(localKey);
    if (cached) {
      onUpdate(JSON.parse(cached));
    }
  } catch {}

  if (!auth.currentUser) {
    return () => {};
  }

  const streakRef = doc(db, 'users', userId, 'settings', 'streak');
  return onSnapshot(
    streakRef,
    (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as UserStreak;
        try {
          localStorage.setItem(localKey, JSON.stringify(data));
        } catch {}
        onUpdate(data);
      }
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `users/${userId}/settings/streak`);
      } catch (e: any) {
        onError?.(e);
      }
    }
  );
}
