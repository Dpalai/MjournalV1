import { JournalMessage, ReflectionMode } from '../types';

export interface ReflectResponse {
  text: string;
  modelUsed: string;
  timestamp: string;
}

export interface SummarizeResponse {
  summary: string;
  modelUsed: string;
  timestamp: string;
}

export async function requestGeminiReflection(
  messages: JournalMessage[],
  mode: ReflectionMode,
  entryTitle: string
): Promise<ReflectResponse> {
  const response = await fetch('/api/gemini/reflect', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      mode,
      entryTitle,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Reflection failed with status ${response.status}`);
  }

  return response.json();
}

export async function requestGeminiSummary(
  content: string,
  title: string
): Promise<SummarizeResponse> {
  const response = await fetch('/api/gemini/summarize', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      content,
      title,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Summary request failed with status ${response.status}`);
  }

  return response.json();
}
