import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signInAnonymously,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  User 
} from 'firebase/auth';
import { 
  getFirestore 
} from 'firebase/firestore';
import firebaseConfigData from '../firebase-applet-config.json';

const firebaseConfig = {
  apiKey: firebaseConfigData.apiKey,
  authDomain: firebaseConfigData.authDomain,
  projectId: firebaseConfigData.projectId,
  storageBucket: firebaseConfigData.storageBucket,
  messagingSenderId: firebaseConfigData.messagingSenderId,
  appId: firebaseConfigData.appId,
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);

// Configure local persistence and language preferences safely
try {
  setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn('[Firebase Auth] Persistence configuration notice:', err);
  });
} catch (e) {
  console.warn('[Firebase Auth] Could not set browser persistence:', e);
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

// Initialize Firestore with custom database ID specified in firebase-applet-config.json if available
export const db = firebaseConfigData.firestoreDatabaseId && firebaseConfigData.firestoreDatabaseId !== '(default)'
  ? getFirestore(app, firebaseConfigData.firestoreDatabaseId)
  : getFirestore(app);

export const signInWithGoogle = async (): Promise<User | null> => {
  try {
    const result = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
    return result.user;
  } catch (error: any) {
    if (
      error?.code === 'auth/popup-closed-by-user' ||
      error?.code === 'auth/cancelled-popup-request' ||
      error?.message?.includes('popup-closed-by-user')
    ) {
      console.info('[Firebase Auth] User closed or cancelled the Google Sign-In popup.');
      return null;
    }
    console.error('Error during Google Sign-In:', error);
    throw error;
  }
};

export const signInAsGuest = async (): Promise<User | { uid: string; displayName: string; email: null; photoURL: null }> => {
  try {
    // Attempt Firebase Anonymous authentication first
    const result = await signInAnonymously(auth);
    return result.user;
  } catch (error: any) {
    console.warn('[Firebase Auth] Anonymous sign-in unavailable or restricted in console, generating safe guest session:', error);
    
    // Fallback: Generate or retrieve persistent local guest user
    let guestId = localStorage.getItem('gemini_journal_guest_uid');
    if (!guestId) {
      guestId = 'guest_' + Math.random().toString(36).substring(2, 12) + '_' + Date.now().toString(36);
      localStorage.setItem('gemini_journal_guest_uid', guestId);
    }
    
    return {
      uid: guestId,
      displayName: 'Guest Writer',
      email: null,
      photoURL: null,
    };
  }
};

export const logOut = async (): Promise<void> => {
  try {
    await firebaseSignOut(auth);
    localStorage.removeItem('gemini_journal_guest_uid');
  } catch (error: any) {
    console.error('Error during Sign-Out:', error);
    throw error;
  }
};

export { onAuthStateChanged };

