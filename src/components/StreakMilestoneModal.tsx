import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Flame, Trophy, Sparkles, X, Check, Award } from 'lucide-react';
import { triggerConfettiCelebration } from '../services/streakService';

interface StreakMilestoneModalProps {
  isOpen: boolean;
  milestone: number | null;
  onClose: () => void;
}

const MILESTONE_DETAILS: Record<number, { title: string; subtitle: string; description: string; badge: string }> = {
  7: {
    title: '7-Day Mindful Streak!',
    subtitle: 'One Full Week of Reflection',
    description: 'You have returned to your sanctuary for seven consecutive calendar days. Consistency turns mindful pauses into lifelong insight.',
    badge: '🔥 Week of Mindfulness',
  },
  30: {
    title: '30-Day Dedication Master!',
    subtitle: 'One Month of Daily Clarity',
    description: 'A remarkable milestone. You have forged a resilient habit of self-awareness and mindful introspection through every turn of the month.',
    badge: '🌟 Monthly Dedication',
  },
  100: {
    title: '100-Day Centurion Sage!',
    subtitle: 'A Masterwork of Continuity',
    description: 'One hundred days of profound dialogue and mindful growth. Your journal is now a rich tapestry of wisdom, perspective, and personal evolution.',
    badge: '👑 Centurion Sage',
  },
};

export const StreakMilestoneModal: React.FC<StreakMilestoneModalProps> = ({
  isOpen,
  milestone,
  onClose,
}) => {
  useEffect(() => {
    if (isOpen && milestone) {
      triggerConfettiCelebration();
    }
  }, [isOpen, milestone]);

  if (!isOpen || !milestone) return null;

  const info = MILESTONE_DETAILS[milestone] || {
    title: `${milestone}-Day Streak Milestone!`,
    subtitle: 'Consecutive Daily Journaling',
    description: `Congratulations on reaching ${milestone} days of consecutive daily journaling reflections.`,
    badge: `🔥 ${milestone} Days Achieved`,
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop with dark blur */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/75 backdrop-blur-md"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.88, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="relative w-full max-w-md rounded-3xl bg-white dark:bg-[#111111] border border-amber-500/40 p-6 sm:p-8 shadow-[0_0_50px_rgba(245,158,11,0.25)] text-center text-neutral-900 dark:text-neutral-100 z-10 overflow-hidden"
        >
          {/* Ambient Glow Background Effect */}
          <div className="absolute -top-24 -left-24 w-48 h-48 rounded-full bg-amber-500/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-48 h-48 rounded-full bg-orange-500/20 blur-3xl pointer-events-none" />

          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#1a1a1a] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Animated Flame & Trophy Emblem */}
          <div className="relative mx-auto mb-4 w-20 h-20 flex items-center justify-center">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-0 rounded-full border-2 border-dashed border-amber-500/40"
            />
            <motion.div
              animate={{ scale: [1, 1.12, 1] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              className="w-16 h-16 rounded-2xl bg-linear-to-tr from-amber-500 to-orange-400 flex items-center justify-center text-white shadow-[0_0_25px_rgba(245,158,11,0.5)]"
            >
              <Flame className="w-9 h-9 fill-white drop-shadow-md" />
            </motion.div>
          </div>

          {/* Badge Pill */}
          <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-semibold uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{info.badge}</span>
          </div>

          {/* Titles */}
          <h3 className="text-2xl sm:text-3xl font-editorial font-bold text-neutral-900 dark:text-white mb-1">
            {info.title}
          </h3>
          <p className="text-sm font-medium text-amber-600 dark:text-amber-400 mb-3">
            {info.subtitle}
          </p>

          {/* Description */}
          <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed max-w-sm mx-auto mb-6">
            {info.description}
          </p>

          {/* Action Button */}
          <button
            onClick={onClose}
            className="w-full py-3 px-4 rounded-xl bg-linear-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white font-medium text-sm shadow-[0_0_20px_rgba(217,119,6,0.3)] transition-all cursor-pointer flex items-center justify-center gap-2 group"
          >
            <span>Continue Mindful Journaling</span>
            <Check className="w-4 h-4 group-hover:scale-110 transition-transform" />
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
