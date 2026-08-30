import React from 'react';
import { Sparkles, Shield, BookOpen, BrainCircuit, Lock, CheckCircle2, ArrowRight, UserCheck, ExternalLink } from 'lucide-react';

interface LandingPageProps {
  onSignIn: () => void;
  onGuestSignIn?: () => void;
  isLoading: boolean;
  error?: string | null;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onSignIn, onGuestSignIn, isLoading, error }) => {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-white dark:bg-[#050505] text-neutral-900 dark:text-neutral-100 flex flex-col justify-between transition-colors">
      {/* Hero Section */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 pb-16 w-full my-auto">
        <div className="text-center max-w-3xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-neutral-100 dark:bg-[#121212] border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs sm:text-sm font-medium shadow-[0_0_20px_rgba(217,119,6,0.08)]">
            <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>Powered by Gemini 3.6 Flash & Cloud Firestore</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-normal tracking-tight text-neutral-900 dark:text-neutral-100 leading-[1.15]">
            Your Private, AI-Powered <br />
            <span className="text-amber-600 dark:text-amber-400 font-editorial italic font-normal text-4xl sm:text-6xl">
              Mjournal
            </span>
          </h1>

          <p className="text-base sm:text-lg text-neutral-600 dark:text-neutral-400 max-w-2xl mx-auto leading-relaxed font-light">
            Write daily reflections, converse through multi-turn thoughts, brainstorm creative solutions, and generate structured insights. Every entry is isolated and securely stored in your personal Firestore account.
          </p>

          {/* Error Banner with helpful diagnosis & one-click fallback */}
          {error && (
            <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl text-rose-800 dark:text-rose-200 text-sm max-w-lg mx-auto space-y-2 text-left shadow-md dark:shadow-[0_4px_20px_rgba(0,0,0,0.5)]">
              <div className="flex items-start gap-2">
                <Shield className="w-4 h-4 text-rose-600 dark:text-rose-400 flex-shrink-0 mt-0.5" />
                <p className="text-xs leading-relaxed">{error}</p>
              </div>
              <div className="pt-2 flex items-center justify-between border-t border-rose-200 dark:border-rose-900/50 text-xs">
                {onGuestSignIn && (
                  <button
                    onClick={onGuestSignIn}
                    className="font-medium text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 underline underline-offset-2 flex items-center gap-1 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Continue as Guest Writer</span>
                  </button>
                )}
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200 flex items-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open in new tab</span>
                </a>
              </div>
            </div>
          )}

          {/* Action CTAs */}
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              id="btn-landing-signin"
              onClick={onSignIn}
              disabled={isLoading}
              className="w-full sm:w-auto px-7 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-medium text-sm sm:text-base transition-all shadow-[0_0_25px_rgba(217,119,6,0.3)] hover:shadow-[0_0_35px_rgba(217,119,6,0.45)] border border-amber-500/30 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer active:scale-[0.98]"
            >
              {isLoading ? (
                <span>Connecting...</span>
              ) : (
                <>
                  <span>Sign In with Google</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            {onGuestSignIn && (
              <button
                id="btn-landing-guest-signin"
                onClick={onGuestSignIn}
                disabled={isLoading}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-[#121212] dark:hover:bg-[#1a1a1a] text-neutral-800 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white font-medium text-sm sm:text-base transition-all border border-neutral-200 dark:border-[#262626] hover:border-amber-500/40 flex items-center justify-center gap-2 shadow-xs cursor-pointer active:scale-[0.98]"
              >
                <UserCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>Continue as Guest</span>
              </button>
            )}
          </div>

          <div className="flex items-center justify-center gap-6 text-xs text-neutral-500 pt-2">
            <span className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="text-neutral-600 dark:text-neutral-400">Strict User Isolation</span>
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span className="text-neutral-600 dark:text-neutral-400">No Password Management</span>
            </span>
          </div>
        </div>

        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-16">
          <div className="bg-white/90 dark:bg-[#0a0a0a] border border-neutral-200 dark:border-[#1e1e1e] hover:border-amber-500/30 rounded-xl p-5 space-y-3 transition-colors shadow-xs dark:shadow-[0_4px_20px_rgba(0,0,0,0.4)]">
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <BrainCircuit className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-neutral-800 dark:text-neutral-200">Multi-Turn AI Reflections</h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed font-light">
              Explore your thoughts with Gemini 3.6 Flash. Switch between empathetic reflection, creative brainstorming, and Socratic inquiry.
            </p>
          </div>

          <div className="bg-white/90 dark:bg-[#0a0a0a] border border-neutral-200 dark:border-[#1e1e1e] hover:border-emerald-500/30 rounded-xl p-5 space-y-3 transition-colors shadow-xs dark:shadow-[0_4px_20px_rgba(0,0,0,0.4)]">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <Shield className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-neutral-800 dark:text-neutral-200">Firestore User Isolation</h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed font-light">
              Backed by strict Firestore Security Rules. Your journal entries and interaction logs are exclusively accessible by your authenticated Google account.
            </p>
          </div>

          <div className="bg-white/90 dark:bg-[#0a0a0a] border border-neutral-200 dark:border-[#1e1e1e] hover:border-sky-500/30 rounded-xl p-5 space-y-3 transition-colors shadow-xs dark:shadow-[0_4px_20px_rgba(0,0,0,0.4)]">
            <div className="w-10 h-10 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-600 dark:text-sky-400">
              <BookOpen className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-neutral-800 dark:text-neutral-200">Structured Insights & History</h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed font-light">
              Generate 1-click summaries, identify key insights, extract action steps, and review your historical timeline anytime.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-neutral-200 dark:border-[#141414] py-6 text-center text-xs text-neutral-500">
        <p>Built with Firebase Auth, Cloud Firestore, and the Gemini API.</p>
      </footer>
    </div>
  );
};

