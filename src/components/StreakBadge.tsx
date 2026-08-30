import React, { useState } from 'react';
import { Flame, Trophy, Calendar, CheckCircle2, Clock, Award, X, Sparkles, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserStreak } from '../types';
import { getCalendarDaysDiff, getLocalCalendarDateKey, STREAK_MILESTONES } from '../services/streakService';

interface StreakBadgeProps {
  streak: UserStreak | null;
  onOpenModal?: () => void;
  variant?: 'compact' | 'detailed' | 'hero';
  isIncrementing?: boolean;
}

export const StreakBadge: React.FC<StreakBadgeProps> = ({
  streak,
  variant = 'compact',
  isIncrementing = false,
}) => {
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);

  const currentCount = streak?.currentStreak || 0;
  const longestCount = streak?.longestStreak || 0;
  const todayKey = getLocalCalendarDateKey(new Date());
  
  // Status calculation
  const hasJournaledToday = Boolean(streak?.lastEntryDateKey && streak.lastEntryDateKey === todayKey);
  const isStreakAlive = currentCount > 0;

  // Next milestone calculation
  const nextMilestone = STREAK_MILESTONES.find((m) => currentCount < m) || 100;
  const prevMilestone = [...STREAK_MILESTONES].reverse().find((m) => currentCount >= m) || 0;
  const milestoneProgress = Math.min(
    100,
    Math.max(0, Math.round(((currentCount - prevMilestone) / (nextMilestone - prevMilestone)) * 100))
  );

  return (
    <div className="relative inline-block">
      {/* Interactive Badge Button */}
      <motion.button
        id="btn-streak-badge"
        onClick={() => setIsPopoverOpen(!isPopoverOpen)}
        animate={isIncrementing ? { scale: [1, 1.25, 1], rotate: [0, -8, 8, 0] } : {}}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium transition-all cursor-pointer border select-none ${
          isStreakAlive
            ? 'bg-amber-500/10 dark:bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.15)] hover:border-amber-500/60'
            : 'bg-neutral-100 dark:bg-[#141414] border-neutral-200 dark:border-[#262626] text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
        }`}
        title={`Journaling Streak: ${currentCount} days (Longest: ${longestCount} days)`}
      >
        {/* Flame Icon with Animated Ambient Glow */}
        <div className="relative flex items-center justify-center">
          {isStreakAlive && (
            <span className="absolute -inset-1 rounded-full bg-amber-400/20 animate-ping opacity-75" />
          )}
          <Flame
            className={`w-4 h-4 transition-transform duration-300 group-hover:scale-110 ${
              isStreakAlive
                ? 'text-amber-500 fill-amber-500/70 drop-shadow-[0_0_6px_rgba(245,158,11,0.6)]'
                : 'text-neutral-400 dark:text-neutral-500'
            }`}
          />
        </div>

        <span className="text-xs sm:text-sm font-semibold tracking-tight">
          {currentCount} {currentCount === 1 ? 'day' : 'days'}
        </span>

        {hasJournaledToday && (
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" title="Journaled today" />
        )}
      </motion.button>

      {/* Streak Popover / Detailed Stats Flyout */}
      <AnimatePresence>
        {isPopoverOpen && (
          <>
            {/* Backdrop for click outside */}
            <div
              className="fixed inset-0 z-40"
              onClick={() => setIsPopoverOpen(false)}
            />

            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.95 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-[#222222] shadow-2xl p-4 z-50 text-neutral-900 dark:text-neutral-100"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-[#1e1e1e]">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-500">
                    <Flame className="w-4 h-4 fill-amber-500/60" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold font-editorial">Journaling Streak</h4>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
                      Local calendar day continuity
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsPopoverOpen(false)}
                  className="p-1 rounded-md text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#1c1c1c] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Main Counts */}
              <div className="grid grid-cols-2 gap-2 my-3.5">
                {/* Current Streak Card */}
                <div className="p-3 rounded-xl bg-amber-500/5 dark:bg-amber-500/10 border border-amber-500/20 text-center flex flex-col items-center justify-center">
                  <span className="text-[10px] uppercase font-medium tracking-wider text-amber-700 dark:text-amber-300">
                    Current Streak
                  </span>
                  <div className="flex items-baseline gap-1 my-0.5">
                    <span className="text-2xl sm:text-3xl font-bold font-editorial text-amber-600 dark:text-amber-400">
                      {currentCount}
                    </span>
                    <span className="text-xs text-neutral-500 dark:text-neutral-400">
                      {currentCount === 1 ? 'day' : 'days'}
                    </span>
                  </div>
                  <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
                    {hasJournaledToday ? 'Logged today ✨' : 'Not yet logged today'}
                  </span>
                </div>

                {/* Longest Streak Card */}
                <div className="p-3 rounded-xl bg-neutral-100/70 dark:bg-[#171717] border border-neutral-200 dark:border-[#262626] text-center flex flex-col items-center justify-center">
                  <span className="text-[10px] uppercase font-medium tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                    <Trophy className="w-3 h-3 text-amber-500" />
                    Best Record
                  </span>
                  <div className="flex items-baseline gap-1 my-0.5">
                    <span className="text-2xl sm:text-3xl font-bold font-editorial text-neutral-800 dark:text-neutral-200">
                      {longestCount}
                    </span>
                    <span className="text-xs text-neutral-500 dark:text-neutral-400">
                      {longestCount === 1 ? 'day' : 'days'}
                    </span>
                  </div>
                  <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
                    Permanent record 🏆
                  </span>
                </div>
              </div>

              {/* Today's Status Banner */}
              <div
                className={`p-2.5 rounded-xl border flex items-center gap-2.5 text-xs mb-3 ${
                  hasJournaledToday
                    ? 'bg-emerald-50 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300'
                    : 'bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/40 text-amber-800 dark:text-amber-300'
                }`}
              >
                {hasJournaledToday ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="leading-tight">
                      <strong>Streak secured for today!</strong> Come back tomorrow to continue building momentum.
                    </span>
                  </>
                ) : (
                  <>
                    <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 animate-pulse" />
                    <span className="leading-tight">
                      <strong>Pending today:</strong> Write a reflection before midnight to keep your streak alive!
                    </span>
                  </>
                )}
              </div>

              {/* Milestone Progress */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                    <Award className="w-3.5 h-3.5 text-amber-500" />
                    Next Milestone:
                  </span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400 font-mono text-[11px]">
                    {nextMilestone} Days ({nextMilestone - currentCount} to go)
                  </span>
                </div>

                <div className="w-full h-1.5 rounded-full bg-neutral-200 dark:bg-[#202020] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${milestoneProgress}%` }}
                    transition={{ duration: 0.6, ease: 'easeOut' }}
                    className="h-full bg-linear-to-r from-amber-500 to-amber-400 rounded-full"
                  />
                </div>

                {/* Milestone Badges Pills */}
                <div className="flex items-center justify-between pt-2">
                  {STREAK_MILESTONES.map((m) => {
                    const achieved = currentCount >= m;
                    return (
                      <div
                        key={m}
                        className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md border ${
                          achieved
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300 font-semibold'
                            : 'bg-neutral-100 dark:bg-[#161616] border-neutral-200 dark:border-[#262626] text-neutral-400 dark:text-neutral-500'
                        }`}
                      >
                        {achieved ? '🏆' : '🔒'} {m}d
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
