import React from 'react';
import { Sparkles, LogIn, LogOut, History, Shield, CloudCheck, CloudOff, RefreshCw, Sliders, Activity } from 'lucide-react';
import { UserProfile, SaveStatus, UserStreak } from '../types';
import { StreakBadge } from './StreakBadge';

interface NavbarProps {
  user: UserProfile | null;
  saveStatus: SaveStatus;
  streak?: UserStreak | null;
  isStreakIncrementing?: boolean;
  onSignIn: () => void;
  onGuestSignIn?: () => void;
  onSignOut: () => void;
  onOpenHistory: () => void;
  onOpenMoodTrends?: () => void;
  onNewEntry: () => void;
  onOpenSettings?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  saveStatus,
  streak,
  isStreakIncrementing,
  onSignIn,
  onGuestSignIn,
  onSignOut,
  onOpenHistory,
  onOpenMoodTrends,
  onNewEntry,
  onOpenSettings,
}) => {
  return (
    <header className="w-full bg-white/90 dark:bg-[#080808]/90 backdrop-blur-md text-neutral-900 dark:text-neutral-100 border-b border-neutral-200 dark:border-[#1c1c1c] sticky top-0 z-30 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Left: Brand Identity */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 dark:border-amber-500/25 flex items-center justify-center text-amber-600 dark:text-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.12)]">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-editorial tracking-tight text-lg sm:text-xl font-medium text-neutral-900 dark:text-neutral-100">
                Mjournal
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
              <Shield className="w-3 h-3 text-emerald-600 dark:text-emerald-400/90" />
              <span>User-Isolated Firestore Storage</span>
            </div>
          </div>
        </div>

        {/* Right: Controls & Profile */}
        <div className="flex items-center gap-2 sm:gap-3">
          {user ? (
            <>
              {/* Status Indicators Cluster */}
              <div className="flex items-center gap-2">
                {/* Streak Badge Indicator */}
                <StreakBadge streak={streak || null} isIncrementing={isStreakIncrementing} />

                {/* Save Status Badge */}
                <div className="hidden lg:flex items-center gap-1.5 h-8.5 px-2.5 rounded-lg text-xs bg-neutral-100/90 dark:bg-[#111111] border border-neutral-200 dark:border-[#222222] text-neutral-700 dark:text-neutral-300">
                  {saveStatus.state === 'saving' && (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-600 dark:text-amber-400" />
                      <span className="text-[11px] font-medium">Syncing...</span>
                    </>
                  )}
                  {saveStatus.state === 'saved' && (
                    <>
                      <CloudCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-[11px] font-medium">Saved</span>
                    </>
                  )}
                  {saveStatus.state === 'error' && (
                    <>
                      <CloudOff className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                      <span className="text-[11px] text-rose-600 dark:text-rose-300 font-medium">Sync issue</span>
                    </>
                  )}
                  {saveStatus.state === 'idle' && (
                    <>
                      <CloudCheck className="w-3.5 h-3.5 text-neutral-400" />
                      <span className="text-[11px] font-medium">Ready</span>
                    </>
                  )}
                </div>
              </div>

              {/* Visual Divider */}
              <div className="hidden md:block w-px h-5 bg-neutral-200 dark:bg-[#222222]" />

              {/* Navigation Actions Group */}
              <div className="flex items-center gap-1.5">
                {/* History Button */}
                <button
                  id="btn-nav-history"
                  onClick={onOpenHistory}
                  className="flex items-center gap-1.5 h-8.5 px-3 rounded-lg text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white bg-neutral-100/90 hover:bg-neutral-200/80 dark:bg-[#121212] dark:hover:bg-[#1a1a1a] transition-all border border-neutral-200 dark:border-[#222222] hover:border-neutral-300 dark:hover:border-[#333333] cursor-pointer active:scale-[0.98]"
                  title="View All Past Entries"
                >
                  <History className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                  <span className="hidden sm:inline">History</span>
                </button>

                {/* Mood Trends Button */}
                {onOpenMoodTrends && (
                  <button
                    id="btn-nav-mood-trends"
                    onClick={onOpenMoodTrends}
                    className="flex items-center gap-1.5 h-8.5 px-3 rounded-lg text-xs sm:text-sm font-medium text-amber-800 dark:text-amber-300 hover:text-amber-900 dark:hover:text-amber-200 bg-amber-500/10 hover:bg-amber-500/15 dark:bg-[#16130e] dark:hover:bg-[#201b13] transition-all border border-amber-500/30 hover:border-amber-500/50 shadow-xs cursor-pointer active:scale-[0.98]"
                    title="View Mood & Sentiment Trend Charts"
                  >
                    <Activity className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span className="hidden sm:inline">Trends</span>
                  </button>
                )}

                {/* Settings Button */}
                {onOpenSettings && (
                  <button
                    id="btn-nav-settings"
                    onClick={onOpenSettings}
                    className="flex items-center justify-center w-8.5 h-8.5 rounded-lg text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white bg-neutral-100/90 hover:bg-neutral-200/80 dark:bg-[#121212] dark:hover:bg-[#1a1a1a] transition-all border border-neutral-200 dark:border-[#222222] hover:border-neutral-300 dark:hover:border-[#333333] cursor-pointer active:scale-[0.98]"
                    title="Atmosphere, Theme & Audio Settings"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Primary Action: New Entry */}
              <button
                id="btn-nav-new-entry"
                onClick={onNewEntry}
                className="flex items-center gap-1.5 h-8.5 px-3.5 rounded-lg text-xs sm:text-sm font-medium bg-amber-600 hover:bg-amber-500 text-white transition-all shadow-[0_0_12px_rgba(217,119,6,0.25)] border border-amber-500/30 cursor-pointer active:scale-[0.98] shrink-0"
              >
                <span>+ New Entry</span>
              </button>

              {/* Visual Divider */}
              <div className="w-px h-5 bg-neutral-200 dark:bg-[#222222]" />

              {/* Profile & Account Pill */}
              <div className="flex items-center gap-2 p-1 pl-1.5 pr-1.5 rounded-xl bg-neutral-100/70 dark:bg-[#111111] border border-neutral-200/80 dark:border-[#222222]">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    className="w-7 h-7 rounded-lg border border-neutral-300/80 dark:border-[#2a2a2a] object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/30 dark:border-amber-500/25 flex items-center justify-center text-xs font-semibold text-amber-700 dark:text-amber-400">
                    {(user.displayName || user.email || 'U')[0].toUpperCase()}
                  </div>
                )}

                <div className="hidden xl:block text-left pr-1">
                  <p className="text-xs font-medium text-neutral-800 dark:text-neutral-200 leading-tight truncate max-w-[110px]">
                    {user.displayName || user.email?.split('@')[0]}
                  </p>
                </div>

                <button
                  id="btn-nav-signout"
                  onClick={onSignOut}
                  className="p-1 rounded-lg text-neutral-500 hover:text-rose-600 dark:text-neutral-400 dark:hover:text-rose-400 hover:bg-neutral-200/80 dark:hover:bg-[#1c1c1c] transition-colors cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              {onGuestSignIn && (
                <button
                  id="btn-nav-guest-signin"
                  onClick={onGuestSignIn}
                  className="hidden sm:inline-flex items-center h-8.5 px-3 rounded-lg text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white bg-neutral-100 hover:bg-neutral-200 dark:bg-[#141414] dark:hover:bg-[#1f1f1f] transition-all border border-neutral-200 dark:border-[#262626] cursor-pointer"
                >
                  <span>Guest Mode</span>
                </button>
              )}
              <button
                id="btn-nav-signin"
                onClick={onSignIn}
                className="flex items-center gap-1.5 h-8.5 px-3.5 rounded-lg text-xs sm:text-sm font-medium bg-amber-600 hover:bg-amber-500 text-white transition-all shadow-[0_0_15px_rgba(217,119,6,0.2)] border border-amber-500/30 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
