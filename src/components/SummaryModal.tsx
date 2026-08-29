import React, { useState } from 'react';
import { X, Sparkles, Copy, Check, BookOpen, BrainCircuit } from 'lucide-react';
import Markdown from 'react-markdown';

interface SummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  summaryText: string;
  entryTitle: string;
  onSaveToEntry?: () => void;
}

export const SummaryModal: React.FC<SummaryModalProps> = ({
  isOpen,
  onClose,
  summaryText,
  entryTitle,
  onSaveToEntry,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(summaryText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-xs">
      <div className="bg-white dark:bg-[#0c0c0c] border border-neutral-200 dark:border-[#1f1f1f] rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl dark:shadow-[0_10px_40px_rgba(0,0,0,0.7)] overflow-hidden transition-colors">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-[#1c1c1c] flex items-center justify-between bg-neutral-50 dark:bg-[#080808]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 dark:border-amber-500/25 flex items-center justify-center text-amber-600 dark:text-amber-400 shadow-xs">
              <BrainCircuit className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-editorial font-medium text-neutral-900 dark:text-neutral-100">
                Gemini Structured Summary & Takeaways
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate max-w-md">
                {entryTitle}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-200/60 dark:hover:bg-[#1c1c1c] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4 text-neutral-800 dark:text-neutral-300 text-sm leading-relaxed bg-white dark:bg-[#0c0c0c]">
          <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#080808] border border-neutral-200 dark:border-[#1a1a1a]">
            <div className="prose dark:prose-invert prose-stone max-w-none text-sm leading-relaxed space-y-3">
              <Markdown>{summaryText}</Markdown>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 border-t border-neutral-200 dark:border-[#1c1c1c] bg-neutral-50 dark:bg-[#080808] flex items-center justify-between">
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white bg-white hover:bg-neutral-100 dark:bg-[#141414] dark:hover:bg-[#1c1c1c] transition-colors border border-neutral-200 dark:border-[#262626] cursor-pointer shadow-xs"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied to Clipboard' : 'Copy Summary'}</span>
          </button>

          <div className="flex items-center gap-2">
            {onSaveToEntry && (
              <button
                onClick={() => {
                  onSaveToEntry();
                  onClose();
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-medium bg-amber-600 hover:bg-amber-500 text-white transition-colors shadow-xs border border-amber-500/30 cursor-pointer"
              >
                Attach & Save to Entry
              </button>
            )}
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200 hover:bg-neutral-200/50 dark:hover:bg-[#171717] transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
