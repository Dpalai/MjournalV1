import React, { useState, useEffect } from 'react';
import { auth, onAuthStateChanged, signInWithGoogle, signInAsGuest, logOut } from './firebase';
import { UserProfile, JournalEntry, SaveStatus } from './types';
import { Navbar } from './components/Navbar';
import { LandingPage } from './components/LandingPage';
import { Dashboard } from './components/Dashboard';
import { subscribeUserEntries } from './services/firestoreService';
import { AmbientSound } from './services/ambientAudioService';
import { speechService } from './services/speechService';
import { Loader2 } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  // Firestore user entries state
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ state: 'idle' });
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isMoodTrendsOpen, setIsMoodTrendsOpen] = useState<boolean>(false);

  // Track Firebase Auth state & restore local guest session if present
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName || (firebaseUser.isAnonymous ? 'Guest Writer' : 'Writer'),
          photoURL: firebaseUser.photoURL,
        });
      } else {
        const guestUid = localStorage.getItem('gemini_journal_guest_uid');
        if (guestUid) {
          setUser({
            uid: guestUid,
            email: null,
            displayName: 'Guest Writer',
            photoURL: null,
          });
        } else {
          // Immediately halt ambient audio and speech when no authenticated or guest user exists
          AmbientSound.stop();
          speechService.stop();
          setUser(null);
          setEntries([]);
        }
      }
      setIsAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Subscribe to Firestore entries whenever authenticated user changes
  useEffect(() => {
    if (!user?.uid) {
      setEntries([]);
      return;
    }

    const unsubscribeFirestore = subscribeUserEntries(
      user.uid,
      (updatedEntries) => {
        setEntries(updatedEntries);
      },
      (error) => {
        console.warn('Firestore subscription status:', error);
        // Only set error if no entries could be loaded
        if (entries.length === 0) {
          setSaveStatus({
            state: 'idle',
          });
        }
      }
    );

    return () => unsubscribeFirestore();
  }, [user?.uid]);

  const handleSignIn = async () => {
    setAuthError(null);
    setIsAuthLoading(true);
    try {
      const signedInUser = await signInWithGoogle();
      setUser({
        uid: signedInUser.uid,
        email: signedInUser.email,
        displayName: signedInUser.displayName,
        photoURL: signedInUser.photoURL,
      });
    } catch (err: any) {
      console.error('Google Sign-In caught error:', err);
      const isInternalOrPopup = 
        err?.code === 'auth/internal-error' || 
        err?.code === 'auth/popup-blocked' ||
        err?.code === 'auth/cancelled-popup-request' ||
        err?.message?.includes('internal-error');

      if (isInternalOrPopup) {
        setAuthError(
          'Google Sign-In popup was blocked or restricted by the browser iframe sandbox. You can open the app in a new window or continue as Guest to start journaling immediately.'
        );
      } else {
        setAuthError(err?.message || 'Google Sign-In failed. Please try again or continue as Guest.');
      }
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleGuestSignIn = async () => {
    setAuthError(null);
    setIsAuthLoading(true);
    try {
      const guestUser = await signInAsGuest();
      setUser({
        uid: guestUser.uid,
        email: guestUser.email,
        displayName: guestUser.displayName || 'Guest Writer',
        photoURL: guestUser.photoURL,
      });
    } catch (err: any) {
      console.error('Guest Sign-In failed:', err);
      setAuthError('Could not start guest session: ' + err?.message);
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      // 1. Explicitly stop and unload ambient audio immediately (pause, reset time, unload)
      AmbientSound.stop();
      // 2. Stop any in-progress voice recording
      speechService.stop();
      // 3. Close open modal overlays
      setIsHistoryOpen(false);
      setIsSettingsOpen(false);
      setIsMoodTrendsOpen(false);
      // 4. Perform Firebase sign out and remove guest session key
      await logOut();
      // 5. Cleanly reset user session state to prevent any state leakage between user logins
      setUser(null);
      setEntries([]);
      setSaveStatus({ state: 'idle' });
      setAuthError(null);
    } catch (err: any) {
      console.error('Sign-Out failed:', err);
    }
  };

  const handleNewEntry = () => {
    // Passed to Dashboard
  };

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-[#050505] flex flex-col items-center justify-center text-neutral-300 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
        <p className="text-sm font-medium font-editorial">Connecting to Firebase & Gemini...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] text-neutral-100 flex flex-col selection:bg-amber-500/30 selection:text-amber-200">
      <Navbar
        user={user}
        saveStatus={saveStatus}
        onSignIn={handleSignIn}
        onGuestSignIn={handleGuestSignIn}
        onSignOut={handleSignOut}
        onOpenHistory={() => setIsHistoryOpen(true)}
        onOpenMoodTrends={() => setIsMoodTrendsOpen(true)}
        onNewEntry={handleNewEntry}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <main className="flex-1 flex flex-col">
        {!user ? (
          <LandingPage
            onSignIn={handleSignIn}
            onGuestSignIn={handleGuestSignIn}
            isLoading={isAuthLoading}
            error={authError}
          />
        ) : (
          <Dashboard
            user={user}
            entries={entries}
            saveStatus={saveStatus}
            setSaveStatus={setSaveStatus}
            isHistoryOpen={isHistoryOpen}
            setIsHistoryOpen={setIsHistoryOpen}
            isMoodTrendsOpen={isMoodTrendsOpen}
            setIsMoodTrendsOpen={setIsMoodTrendsOpen}
            onNewEntryTrigger={handleNewEntry}
            isSettingsOpen={isSettingsOpen}
            setIsSettingsOpen={setIsSettingsOpen}
          />
        )}
      </main>
    </div>
  );
}
