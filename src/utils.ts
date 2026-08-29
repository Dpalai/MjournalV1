import { JournalEntry } from './types';

/**
 * Calculates estimated reading time based on total word count across
 * title, summary, initial prompt, and all messages.
 * Uses standard average reading speed of 200 words per minute.
 */
export function calculateReadTime(entry: Partial<JournalEntry> | null | undefined): {
  words: number;
  minutes: number;
  label: string;
} {
  if (!entry) {
    return { words: 0, minutes: 1, label: '< 1 min read' };
  }

  const parts: string[] = [];
  if (entry.title) parts.push(entry.title);
  if (entry.summary) parts.push(entry.summary);
  if (entry.initialPrompt) parts.push(entry.initialPrompt);

  if (entry.messages && Array.isArray(entry.messages)) {
    for (const msg of entry.messages) {
      if (msg && msg.content) {
        parts.push(msg.content);
      }
    }
  }

  const combinedText = parts.join(' ');
  // Split on whitespace and filter empty strings
  const words = combinedText.trim() ? combinedText.trim().split(/\s+/).filter(Boolean).length : 0;
  
  if (words === 0) {
    return { words: 0, minutes: 1, label: '< 1 min read' };
  }

  const minutes = Math.max(1, Math.ceil(words / 200));
  const label = words < 120 ? '< 1 min read' : `${minutes} min read`;

  return {
    words,
    minutes,
    label,
  };
}
