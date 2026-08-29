import { 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  getDoc, 
  deleteDoc, 
  query, 
  orderBy, 
  onSnapshot 
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { JournalEntry, UserSettings } from '../types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Utility to strip undefined properties recursively so Firestore never rejects payloads.
 */
export function sanitizePayload<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj, (_key, value) => (value === undefined ? null : value)));
}

/**
 * Save or update user settings under /users/{userId}/settings/preferences
 */
export async function saveUserSettings(userId: string, settings: Partial<UserSettings>): Promise<void> {
  if (!userId) return;

  const localKey = `gemini_journal_settings_${userId}`;
  try {
    const existing = JSON.parse(localStorage.getItem(localKey) || '{}');
    const updated = { ...existing, ...settings };
    localStorage.setItem(localKey, JSON.stringify(updated));
  } catch (e) {
    console.warn('Local storage settings cache warning:', e);
  }

  if (!auth.currentUser) return;

  const path = `users/${userId}/settings/preferences`;
  try {
    const settingsRef = doc(db, 'users', userId, 'settings', 'preferences');
    const cleanData = sanitizePayload({
      ...settings,
      userId,
      updatedAt: new Date().toISOString(),
    });
    await setDoc(settingsRef, cleanData, { merge: true });
  } catch (error) {
    console.warn('Non-blocking user settings save error:', error);
  }
}

/**
 * Fetch user settings with local cache fallback
 */
export async function fetchUserSettings(userId: string): Promise<Partial<UserSettings> | null> {
  if (!userId) return null;
  const localKey = `gemini_journal_settings_${userId}`;

  let localData: Partial<UserSettings> | null = null;
  try {
    const raw = localStorage.getItem(localKey);
    if (raw) localData = JSON.parse(raw);
  } catch {}

  if (!auth.currentUser) {
    return localData;
  }

  try {
    const settingsRef = doc(db, 'users', userId, 'settings', 'preferences');
    const docSnap = await getDoc(settingsRef);
    if (docSnap.exists()) {
      const data = docSnap.data() as Partial<UserSettings>;
      try {
        localStorage.setItem(localKey, JSON.stringify(data));
      } catch {}
      return data;
    }
    return localData;
  } catch (error) {
    console.warn('Could not fetch remote settings, using local:', error);
    return localData;
  }
}

/**
 * Save or update a Journal Entry under /users/{userId}/entries/{entryId}
 */
export async function saveJournalEntry(userId: string, entry: JournalEntry): Promise<void> {
  if (!userId) throw new Error('User ID is required to save an entry.');
  if (!entry.id) throw new Error('Entry ID is required.');

  // Always cache locally first for resilience
  try {
    const localKey = `gemini_journal_entries_${userId}`;
    const cached = JSON.parse(localStorage.getItem(localKey) || '[]');
    const filtered = cached.filter((e: any) => e.id !== entry.id);
    localStorage.setItem(localKey, JSON.stringify([entry, ...filtered]));
  } catch (e) {
    console.warn('Local storage cache warning:', e);
  }

  const path = `users/${userId}/entries/${entry.id}`;
  const entryRef = doc(db, 'users', userId, 'entries', entry.id);
  const cleanData = sanitizePayload({
    ...entry,
    userId,
    updatedAt: new Date().toISOString(),
  });

  try {
    await setDoc(entryRef, cleanData, { merge: true });
  } catch (error) {
    if (!auth.currentUser) {
      console.info('Saved to persistent local guest cache');
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Save an individual interaction log under /users/{userId}/interactions/{interactionId}
 */
export async function logUserInteraction(
  userId: string, 
  interactionId: string, 
  entryId: string,
  userPrompt: string, 
  aiResponse: string,
  modelUsed?: string
): Promise<void> {
  if (!userId) return;
  const path = `users/${userId}/interactions/${interactionId}`;
  try {
    const interactionRef = doc(db, 'users', userId, 'interactions', interactionId);
    const cleanData = sanitizePayload({
      id: interactionId,
      userId,
      entryId,
      userPrompt,
      aiResponse,
      modelUsed: modelUsed || 'gemini-3.6-flash',
      createdAt: new Date().toISOString(),
    });
    await setDoc(interactionRef, cleanData);
  } catch (error) {
    console.warn('Non-blocking interaction log error:', error);
  }
}

/**
 * Fetch all entries for a specific user.
 */
export async function fetchUserEntries(userId: string): Promise<JournalEntry[]> {
  if (!userId) return [];
  const localKey = `gemini_journal_entries_${userId}`;

  try {
    const entriesRef = collection(db, 'users', userId, 'entries');
    const q = query(entriesRef, orderBy('updatedAt', 'desc'));
    const snapshot = await getDocs(q);
    
    const entries: JournalEntry[] = [];
    snapshot.forEach((docSnap) => {
      entries.push(docSnap.data() as JournalEntry);
    });
    try {
      localStorage.setItem(localKey, JSON.stringify(entries));
    } catch (e) {}
    return entries;
  } catch (error) {
    if (!auth.currentUser) {
      const cached = JSON.parse(localStorage.getItem(localKey) || '[]');
      return cached;
    }
    handleFirestoreError(error, OperationType.LIST, `users/${userId}/entries`);
  }
}

/**
 * Subscribe to real-time updates for a user's journal entries.
 */
export function subscribeUserEntries(
  userId: string, 
  onUpdate: (entries: JournalEntry[]) => void,
  onError: (error: Error) => void
) {
  if (!userId) {
    onUpdate([]);
    return () => {};
  }

  const localKey = `gemini_journal_entries_${userId}`;

  // Instant local load
  try {
    const cached = JSON.parse(localStorage.getItem(localKey) || '[]');
    if (cached.length > 0) {
      onUpdate(cached);
    }
  } catch (e) {}

  if (!auth.currentUser) {
    return () => {};
  }

  const path = `users/${userId}/entries`;
  const entriesRef = collection(db, 'users', userId, 'entries');
  const q = query(entriesRef, orderBy('updatedAt', 'desc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const entries: JournalEntry[] = [];
      snapshot.forEach((docSnap) => {
        entries.push(docSnap.data() as JournalEntry);
      });
      try {
        localStorage.setItem(localKey, JSON.stringify(entries));
      } catch (e) {}
      onUpdate(entries);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (err: any) {
        onError(err);
      }
    }
  );
}

/**
 * Delete a user's journal entry.
 */
export async function deleteJournalEntry(userId: string, entryId: string): Promise<void> {
  if (!userId || !entryId) throw new Error('User ID and Entry ID required.');
  
  // Clean local cache
  try {
    const localKey = `gemini_journal_entries_${userId}`;
    const cached = JSON.parse(localStorage.getItem(localKey) || '[]');
    const filtered = cached.filter((e: any) => e.id !== entryId);
    localStorage.setItem(localKey, JSON.stringify(filtered));
  } catch (e) {}

  const path = `users/${userId}/entries/${entryId}`;
  try {
    const entryRef = doc(db, 'users', userId, 'entries', entryId);
    await deleteDoc(entryRef);
  } catch (error) {
    if (!auth.currentUser) return;
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
