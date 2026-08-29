import { JournalEntry, ReflectionMode } from '../types';

export interface SentimentDataPoint {
  id: string;
  title: string;
  date: string;
  rawDate: string;
  score: number; // 0 to 100
  moodLabel: string;
  moodColor: string;
  mode: ReflectionMode;
  weatherCondition?: string;
  messageCount: number;
  snippet: string;
  movingAverage?: number;
}

export interface MoodSummaryStats {
  averageScore: number;
  dominantMood: string;
  totalEntriesAnalyzed: number;
  trendDirection: 'rising' | 'steady' | 'declining';
  highestEntry: { title: string; score: number; date: string } | null;
  mostContemplativeEntry: { title: string; score: number; date: string } | null;
  moodDistribution: { name: string; count: number; percentage: number; color: string }[];
  modeCorrelation: { mode: string; averageScore: number; count: number }[];
}

// Lexicon for lightweight, deterministic, client-side emotional valence estimation
const POSITIVE_WORDS = new Set([
  'happy', 'joy', 'grateful', 'gratitude', 'blessed', 'excited', 'inspired', 'love', 'peace', 'peaceful',
  'calm', 'serene', 'clarity', 'energized', 'confident', 'progress', 'accomplished', 'growth', 'hope',
  'optimistic', 'wonderful', 'great', 'good', 'beautiful', 'relieved', 'motivated', 'empowered', 'proud',
  'thriving', 'fulfilled', 'zen', 'mindful', 'content', 'refreshing', 'bright', 'triumph', 'smiling',
  'harmony', 'balance', 'kindness', 'support', 'appreciate', 'delight', 'creative', 'victory', 'healing'
]);

const CHALLENGE_WORDS = new Set([
  'stressed', 'anxious', 'worried', 'tired', 'exhausted', 'sad', 'frustrated', 'overwhelmed', 'doubt',
  'fear', 'angry', 'stuck', 'hard', 'difficult', 'pain', 'hurts', 'heavy', 'drained', 'confused',
  'struggling', 'nervous', 'lonely', 'disappointed', 'grief', 'lost', 'uncertain', 'restless', 'burden',
  'hesitant', 'afraid', 'regret', 'pressure', 'chaotic', 'burnout', 'gloomy', 'irritated'
]);

const CONTEMPLATIVE_WORDS = new Set([
  'reflect', 'wonder', 'curious', 'learning', 'thought', 'think', 'realize', 'perspective', 'meaning',
  'insight', 'question', 'contemplate', 'explore', 'deep', 'seeking', 'understanding', 'ponder',
  'purpose', 'journey', 'wisdom', 'balance', 'introspect', 'observe', 'unravel', 'discover'
]);

/**
 * Calculates a sentiment score from 0 to 100 for a journal entry
 */
export function analyzeEntrySentiment(entry: JournalEntry): { score: number; moodLabel: string; moodColor: string } {
  // Combine title, user messages, and summary
  const textContent = [
    entry.title || '',
    ...(entry.messages || []).map((m) => m.content),
    entry.summary || ''
  ].join(' ').toLowerCase();

  const words = textContent.match(/[a-zA-Z]+/g) || [];
  
  if (words.length === 0) {
    return { score: 50, moodLabel: 'Reflective', moodColor: '#8b5cf6' };
  }

  let positiveCount = 0;
  let challengeCount = 0;
  let contemplativeCount = 0;

  for (const w of words) {
    if (POSITIVE_WORDS.has(w)) positiveCount++;
    if (CHALLENGE_WORDS.has(w)) challengeCount++;
    if (CONTEMPLATIVE_WORDS.has(w)) contemplativeCount++;
  }

  // Base score centered at 50 (neutral/mindful reflection)
  let score = 50;

  const totalHits = positiveCount + challengeCount + contemplativeCount;
  if (totalHits > 0) {
    const netPositivity = (positiveCount - challengeCount) / Math.max(1, totalHits);
    score = 50 + netPositivity * 40;
  } else {
    // Mode bias if no explicit emotion keywords
    if (entry.mode === 'brainstorm') score += 10;
    if (entry.mode === 'reflective') score += 5;
  }

  // Bound score between 10 and 95 to keep graph within aesthetic bounds
  score = Math.max(12, Math.min(96, Math.round(score)));

  // Determine Mood category and theme color
  let moodLabel = 'Reflective';
  let moodColor = '#a855f7'; // Violet

  if (score >= 78) {
    moodLabel = 'Joyful & Uplifted';
    moodColor = '#f59e0b'; // Warm Amber Gold
  } else if (score >= 62) {
    moodLabel = 'Calm & Content';
    moodColor = '#06b6d4'; // Cyan/Sky
  } else if (score >= 46) {
    moodLabel = 'Deep & Reflective';
    moodColor = '#8b5cf6'; // Indigo/Purple
  } else if (score >= 32) {
    moodLabel = 'Challenged & Seeking';
    moodColor = '#f97316'; // Orange
  } else {
    moodLabel = 'Heavy & Contemplative';
    moodColor = '#64748b'; // Slate
  }

  return { score, moodLabel, moodColor };
}

/**
 * Processes an array of JournalEntry records into chronological trend points for Recharts.
 */
export function buildMoodTrendDataset(entries: JournalEntry[]): {
  dataPoints: SentimentDataPoint[];
  stats: MoodSummaryStats;
} {
  if (!entries || entries.length === 0) {
    return {
      dataPoints: [],
      stats: {
        averageScore: 50,
        dominantMood: 'No data yet',
        totalEntriesAnalyzed: 0,
        trendDirection: 'steady',
        highestEntry: null,
        mostContemplativeEntry: null,
        moodDistribution: [],
        modeCorrelation: [],
      }
    };
  }

  // Sort entries chronologically (oldest to newest)
  const sorted = [...entries].sort((a, b) => {
    const timeA = new Date(a.createdAt || a.updatedAt).getTime();
    const timeB = new Date(b.createdAt || b.updatedAt).getTime();
    return timeA - timeB;
  });

  const moodCounts: Record<string, { count: number; color: string }> = {};
  const modeStats: Record<string, { totalScore: number; count: number }> = {};
  let totalScoreSum = 0;
  let highestScore = -1;
  let highestEntryObj: SentimentDataPoint | null = null;
  let lowestScore = 999;
  let lowestEntryObj: SentimentDataPoint | null = null;

  const rawDataPoints: SentimentDataPoint[] = sorted.map((entry) => {
    const { score, moodLabel, moodColor } = analyzeEntrySentiment(entry);
    const dateObj = new Date(entry.createdAt || entry.updatedAt);
    const formattedDate = dateObj.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });

    const snippet = entry.messages && entry.messages.length > 0
      ? entry.messages[0].content.slice(0, 100) + '...'
      : entry.summary || 'Personal reflection entry';

    // Accumulate distribution
    if (!moodCounts[moodLabel]) {
      moodCounts[moodLabel] = { count: 0, color: moodColor };
    }
    moodCounts[moodLabel].count += 1;

    // Accumulate mode stats
    const modeKey = entry.mode || 'reflective';
    if (!modeStats[modeKey]) {
      modeStats[modeKey] = { totalScore: 0, count: 0 };
    }
    modeStats[modeKey].totalScore += score;
    modeStats[modeKey].count += 1;

    totalScoreSum += score;

    const point: SentimentDataPoint = {
      id: entry.id,
      title: entry.title || 'Untitled Reflection',
      date: formattedDate,
      rawDate: entry.createdAt || entry.updatedAt,
      score,
      moodLabel,
      moodColor,
      mode: entry.mode,
      weatherCondition: entry.weather?.condition,
      messageCount: entry.messages ? entry.messages.length : 0,
      snippet,
    };

    if (score > highestScore) {
      highestScore = score;
      highestEntryObj = point;
    }
    if (score < lowestScore) {
      lowestScore = score;
      lowestEntryObj = point;
    }

    return point;
  });

  // Compute 3-point moving average for smoothing curve
  const dataPoints: SentimentDataPoint[] = rawDataPoints.map((point, index, arr) => {
    const windowStart = Math.max(0, index - 1);
    const windowEnd = Math.min(arr.length, index + 2);
    const slice = arr.slice(windowStart, windowEnd);
    const avg = Math.round(slice.reduce((acc, curr) => acc + curr.score, 0) / slice.length);
    return {
      ...point,
      movingAverage: avg,
    };
  });

  // Calculate stats
  const avgScore = Math.round(totalScoreSum / rawDataPoints.length);

  // Determine trend direction comparing first third to last third
  let trendDirection: 'rising' | 'steady' | 'declining' = 'steady';
  if (dataPoints.length >= 3) {
    const earlyAvg = dataPoints.slice(0, Math.ceil(dataPoints.length / 3)).reduce((a, b) => a + b.score, 0) / Math.ceil(dataPoints.length / 3);
    const lateAvg = dataPoints.slice(-Math.ceil(dataPoints.length / 3)).reduce((a, b) => a + b.score, 0) / Math.ceil(dataPoints.length / 3);
    if (lateAvg - earlyAvg > 5) trendDirection = 'rising';
    else if (earlyAvg - lateAvg > 5) trendDirection = 'declining';
  }

  // Dominant mood
  let dominantMood = 'Balanced';
  let maxCount = 0;
  for (const [mood, info] of Object.entries(moodCounts)) {
    if (info.count > maxCount) {
      maxCount = info.count;
      dominantMood = mood;
    }
  }

  const moodDistribution = Object.entries(moodCounts).map(([name, info]) => ({
    name,
    count: info.count,
    percentage: Math.round((info.count / rawDataPoints.length) * 100),
    color: info.color,
  }));

  const modeCorrelation = Object.entries(modeStats).map(([mode, info]) => ({
    mode: mode.charAt(0).toUpperCase() + mode.slice(1),
    averageScore: Math.round(info.totalScore / info.count),
    count: info.count,
  }));

  return {
    dataPoints,
    stats: {
      averageScore: avgScore,
      dominantMood,
      totalEntriesAnalyzed: rawDataPoints.length,
      trendDirection,
      highestEntry: highestEntryObj ? { title: highestEntryObj.title, score: highestEntryObj.score, date: highestEntryObj.date } : null,
      mostContemplativeEntry: lowestEntryObj ? { title: lowestEntryObj.title, score: lowestEntryObj.score, date: lowestEntryObj.date } : null,
      moodDistribution,
      modeCorrelation,
    },
  };
}
