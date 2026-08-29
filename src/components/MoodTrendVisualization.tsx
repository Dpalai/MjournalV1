import React, { useState, useMemo } from 'react';
import { 
  X, 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  Sparkles, 
  Calendar, 
  Heart, 
  Activity, 
  BarChart3, 
  PieChart as PieIcon, 
  ArrowUpRight,
  Filter,
  Layers
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar
} from 'recharts';
import { JournalEntry } from '../types';
import { buildMoodTrendDataset, SentimentDataPoint } from '../services/sentimentService';

interface MoodTrendVisualizationProps {
  isOpen: boolean;
  onClose: () => void;
  entries: JournalEntry[];
  onSelectEntry?: (id: string) => void;
}

export const MoodTrendVisualization: React.FC<MoodTrendVisualizationProps> = ({
  isOpen,
  onClose,
  entries,
  onSelectEntry,
}) => {
  const [timeFilter, setTimeFilter] = useState<'all' | '30d' | '7d'>('all');
  const [activeTab, setActiveTab] = useState<'timeline' | 'distribution' | 'correlation'>('timeline');

  // Filter entries according to timeFilter
  const filteredEntries = useMemo(() => {
    if (timeFilter === 'all') return entries;
    const now = Date.now();
    const daysLimit = timeFilter === '7d' ? 7 : 30;
    const cutoff = now - daysLimit * 24 * 60 * 60 * 1000;
    return entries.filter((e) => new Date(e.createdAt || e.updatedAt).getTime() >= cutoff);
  }, [entries, timeFilter]);

  // Compute dataset and metrics
  const { dataPoints, stats } = useMemo(() => {
    return buildMoodTrendDataset(filteredEntries);
  }, [filteredEntries]);

  if (!isOpen) return null;

  // Custom Glassmorphism Tooltip for Recharts
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data: SentimentDataPoint = payload[0].payload;
      return (
        <div className="p-3 bg-white/95 dark:bg-[#0d0d0d]/95 border border-neutral-200 dark:border-[#2a2a2a] rounded-xl shadow-xl dark:shadow-[0_10px_30px_rgba(0,0,0,0.8)] backdrop-blur-md max-w-xs text-xs z-50">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="font-semibold text-neutral-900 dark:text-neutral-100 truncate max-w-[170px]">{data.title}</span>
            <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-mono">{data.date}</span>
          </div>

          <div className="flex items-center gap-2 mb-2">
            <span 
              className="px-2 py-0.5 rounded-md text-[10px] font-medium border"
              style={{ 
                backgroundColor: `${data.moodColor}20`, 
                borderColor: `${data.moodColor}60`,
                color: data.moodColor 
              }}
            >
              {data.moodLabel}
            </span>
            <span className="text-neutral-700 dark:text-neutral-300 font-mono font-bold text-xs">
              {data.score} <span className="text-[10px] text-neutral-500 font-normal">/ 100</span>
            </span>
          </div>

          <p className="text-neutral-600 dark:text-neutral-400 text-[11px] line-clamp-2 leading-relaxed italic mb-2">
            "{data.snippet}"
          </p>

          <div className="flex items-center justify-between text-[10px] text-neutral-500 pt-1.5 border-t border-neutral-200 dark:border-[#1e1e1e]">
            <span className="capitalize text-neutral-600 dark:text-neutral-400">Mode: {data.mode}</span>
            {data.weatherCondition && (
              <span className="capitalize text-neutral-600 dark:text-neutral-400">Weather: {data.weatherCondition}</span>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 dark:bg-black/80 backdrop-blur-xs">
      <div className="relative w-full max-w-4xl bg-white dark:bg-[#090909] border border-neutral-200 dark:border-[#222222] rounded-2xl shadow-2xl dark:shadow-[0_20px_60px_rgba(0,0,0,0.9)] flex flex-col max-h-[90vh] overflow-hidden text-neutral-900 dark:text-neutral-100 transition-colors">
        
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-[#1c1c1c] bg-neutral-50 dark:bg-[#0c0c0c] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 shadow-xs">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-editorial font-medium text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <span>Mood & Sentiment Trends</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-sans font-normal">
                  D3 / Recharts
                </span>
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Emotional valence and reflective clarity tracked chronologically over your journal entries
              </p>
            </div>
          </div>

          <button
            id="btn-close-mood-trends"
            onClick={onClose}
            className="p-2 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-100 hover:bg-neutral-200/60 dark:hover:bg-[#1c1c1c] transition-colors cursor-pointer"
            title="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Top KPI Metrics Overview */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-4 sm:p-5 bg-neutral-50/70 dark:bg-[#0a0a0a] border-b border-neutral-200 dark:border-[#181818]">
          {/* Average Sentiment */}
          <div className="p-3 rounded-xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-[#222222] flex flex-col justify-between shadow-xs">
            <span className="text-[11px] text-neutral-600 dark:text-neutral-400 font-medium">Average Valence</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl sm:text-2xl font-editorial font-bold text-amber-600 dark:text-amber-400">
                {stats.averageScore}
              </span>
              <span className="text-[11px] text-neutral-500">/ 100</span>
            </div>
            <div className="w-full bg-neutral-200 dark:bg-[#222222] h-1.5 rounded-full mt-2 overflow-hidden">
              <div 
                className="bg-gradient-to-r from-amber-500 to-amber-300 h-full rounded-full transition-all duration-500"
                style={{ width: `${stats.averageScore}%` }}
              />
            </div>
          </div>

          {/* Dominant Mood */}
          <div className="p-3 rounded-xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-[#222222] flex flex-col justify-between shadow-xs">
            <span className="text-[11px] text-neutral-600 dark:text-neutral-400 font-medium">Dominant Tone</span>
            <div className="mt-1">
              <span className="text-sm font-medium text-sky-700 dark:text-sky-300 truncate block">
                {stats.dominantMood}
              </span>
            </div>
            <span className="text-[10px] text-neutral-500 mt-2">
              Based on keyword & mode valence
            </span>
          </div>

          {/* Trend Trajectory */}
          <div className="p-3 rounded-xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-[#222222] flex flex-col justify-between shadow-xs">
            <span className="text-[11px] text-neutral-600 dark:text-neutral-400 font-medium">Trajectory</span>
            <div className="flex items-center gap-1.5 mt-1">
              {stats.trendDirection === 'rising' && (
                <>
                  <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">Uplifting</span>
                </>
              )}
              {stats.trendDirection === 'declining' && (
                <>
                  <TrendingDown className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                  <span className="text-sm font-medium text-orange-700 dark:text-orange-300">Contemplative</span>
                </>
              )}
              {stats.trendDirection === 'steady' && (
                <>
                  <Minus className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span className="text-sm font-medium text-amber-700 dark:text-amber-300">Equilibrium</span>
                </>
              )}
            </div>
            <span className="text-[10px] text-neutral-500 mt-2">
              Moving window average
            </span>
          </div>

          {/* Entries Analyzed */}
          <div className="p-3 rounded-xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-[#222222] flex flex-col justify-between shadow-xs">
            <span className="text-[11px] text-neutral-600 dark:text-neutral-400 font-medium">Sample Size</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl sm:text-2xl font-editorial font-bold text-neutral-900 dark:text-neutral-100">
                {stats.totalEntriesAnalyzed}
              </span>
              <span className="text-[11px] text-neutral-500">reflections</span>
            </div>
            <span className="text-[10px] text-neutral-500 mt-2">
              Synced from Firestore
            </span>
          </div>
        </div>

        {/* Navigation Tabs and Time Filter Bar */}
        <div className="px-5 py-3 bg-neutral-50 dark:bg-[#0c0c0c] border-b border-neutral-200 dark:border-[#1c1c1c] flex flex-wrap items-center justify-between gap-3">
          {/* Visual Tabs */}
          <div className="flex items-center bg-neutral-200/70 dark:bg-[#141414] p-1 rounded-lg border border-neutral-300/60 dark:border-[#242424] text-xs">
            <button
              id="tab-trend-timeline"
              onClick={() => setActiveTab('timeline')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                activeTab === 'timeline'
                  ? 'bg-amber-600 text-white font-medium shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Trend Timeline</span>
            </button>

            <button
              id="tab-trend-distribution"
              onClick={() => setActiveTab('distribution')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                activeTab === 'distribution'
                  ? 'bg-amber-600 text-white font-medium shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              <PieIcon className="w-3.5 h-3.5" />
              <span>Mood Breakdown</span>
            </button>

            <button
              id="tab-trend-correlation"
              onClick={() => setActiveTab('correlation')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                activeTab === 'correlation'
                  ? 'bg-amber-600 text-white font-medium shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Mode Insights</span>
            </button>
          </div>

          {/* Time Filter Pills */}
          <div className="flex items-center gap-1.5 bg-neutral-200/70 dark:bg-[#141414] p-1 rounded-lg border border-neutral-300/60 dark:border-[#242424] text-xs">
            <button
              onClick={() => setTimeFilter('7d')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                timeFilter === '7d'
                  ? 'bg-white dark:bg-[#222222] text-amber-700 dark:text-amber-300 font-medium shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              Last 7 Days
            </button>
            <button
              onClick={() => setTimeFilter('30d')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                timeFilter === '30d'
                  ? 'bg-white dark:bg-[#222222] text-amber-700 dark:text-amber-300 font-medium shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              Last 30 Days
            </button>
            <button
              onClick={() => setTimeFilter('all')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                timeFilter === 'all'
                  ? 'bg-white dark:bg-[#222222] text-amber-700 dark:text-amber-300 font-medium shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              All Time
            </button>
          </div>
        </div>

        {/* Main Chart Content Area */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-white dark:bg-[#090909]">
          {dataPoints.length === 0 ? (
            <div className="py-16 text-center text-neutral-500 dark:text-neutral-400 flex flex-col items-center justify-center">
              <Sparkles className="w-8 h-8 text-neutral-400 dark:text-neutral-600 mb-3" />
              <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">No reflections in this time window</p>
              <p className="text-xs text-neutral-500 mt-1 max-w-sm">
                Create new journal entries or switch to "All Time" to visualize your emotional trajectory.
              </p>
            </div>
          ) : (
            <>
              {/* TAB 1: Trend Timeline (Area + Line Chart) */}
              {activeTab === 'timeline' && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between text-xs text-neutral-600 dark:text-neutral-400 px-1">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded-full bg-amber-500 shadow-xs" />
                        <span className="text-neutral-700 dark:text-neutral-300 font-medium">Sentiment Score</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-0.5 bg-sky-500 dark:bg-sky-400" />
                        <span className="text-neutral-600 dark:text-neutral-400">Moving Average</span>
                      </div>
                    </div>
                    <span className="text-[11px] text-neutral-500">
                      Hover point for journal snippet
                    </span>
                  </div>

                  {/* Recharts Area Container */}
                  <div className="w-full h-72 sm:h-80 bg-neutral-50 dark:bg-[#0e0e0e] rounded-xl border border-neutral-200 dark:border-[#1e1e1e] p-2 pt-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={dataPoints}
                        margin={{ top: 10, right: 20, left: -20, bottom: 0 }}
                        onClick={(e: any) => {
                          if (e && e.activePayload && e.activePayload.length && onSelectEntry) {
                            const selectedId = e.activePayload[0].payload.id;
                            onSelectEntry(selectedId);
                            onClose();
                          }
                        }}
                      >
                        <defs>
                          <linearGradient id="sentimentGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.45} />
                            <stop offset="50%" stopColor="#d97706" stopOpacity={0.15} />
                            <stop offset="95%" stopColor="#b45309" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>

                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" className="dark:stroke-[#1c1c1c]" vertical={false} />

                        <XAxis 
                          dataKey="date" 
                          stroke="#888" 
                          fontSize={11}
                          tickLine={false}
                          axisLine={{ stroke: '#ddd' }}
                        />

                        <YAxis 
                          domain={[0, 100]} 
                          ticks={[20, 50, 80]}
                          stroke="#888" 
                          fontSize={10}
                          tickLine={false}
                          axisLine={{ stroke: '#ddd' }}
                          tickFormatter={(val) => {
                            if (val === 80) return 'Joy';
                            if (val === 50) return 'Calm';
                            if (val === 20) return 'Deep';
                            return `${val}`;
                          }}
                        />

                        {/* Baseline equilibrium line */}
                        <ReferenceLine 
                          y={50} 
                          stroke="#aaa" 
                          strokeDasharray="4 4" 
                          label={{ value: 'Equilibrium (50)', fill: '#888', fontSize: 9, position: 'insideBottomRight' }}
                        />

                        <Tooltip content={<CustomTooltip />} />

                        <Area
                          type="monotone"
                          dataKey="score"
                          name="Valence Score"
                          stroke="#f59e0b"
                          strokeWidth={2.5}
                          fillOpacity={1}
                          fill="url(#sentimentGradient)"
                          activeDot={{ r: 6, fill: '#f59e0b', stroke: '#fff', strokeWidth: 2, className: 'cursor-pointer' }}
                        />

                        <Line
                          type="monotone"
                          dataKey="movingAverage"
                          name="Moving Average"
                          stroke="#0284c7"
                          strokeWidth={1.5}
                          strokeDasharray="4 4"
                          dot={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Highlights Bar */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    {stats.highestEntry && (
                      <div className="p-3 rounded-lg bg-neutral-50 dark:bg-[#111111] border border-neutral-200 dark:border-[#222222] flex items-center justify-between shadow-xs">
                        <div className="truncate mr-2">
                          <span className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold uppercase tracking-wider block">
                            Peak Joy & Energy
                          </span>
                          <span className="text-xs text-neutral-900 dark:text-neutral-200 font-medium truncate block">
                            {stats.highestEntry.title}
                          </span>
                          <span className="text-[10px] text-neutral-500 font-mono">
                            {stats.highestEntry.date}
                          </span>
                        </div>
                        <span className="px-2 py-1 rounded bg-amber-500/20 text-amber-800 dark:text-amber-300 font-mono font-bold text-xs border border-amber-500/30">
                          {stats.highestEntry.score}/100
                        </span>
                      </div>
                    )}

                    {stats.mostContemplativeEntry && (
                      <div className="p-3 rounded-lg bg-neutral-50 dark:bg-[#111111] border border-neutral-200 dark:border-[#222222] flex items-center justify-between shadow-xs">
                        <div className="truncate mr-2">
                          <span className="text-[10px] text-indigo-700 dark:text-indigo-400 font-semibold uppercase tracking-wider block">
                            Deepest Inquiry & Reflection
                          </span>
                          <span className="text-xs text-neutral-900 dark:text-neutral-200 font-medium truncate block">
                            {stats.mostContemplativeEntry.title}
                          </span>
                          <span className="text-[10px] text-neutral-500 font-mono">
                            {stats.mostContemplativeEntry.date}
                          </span>
                        </div>
                        <span className="px-2 py-1 rounded bg-indigo-500/20 text-indigo-800 dark:text-indigo-300 font-mono font-bold text-xs border border-indigo-500/30">
                          {stats.mostContemplativeEntry.score}/100
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: Mood Distribution Breakdown */}
              {activeTab === 'distribution' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                  <div className="h-64 sm:h-72 flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={stats.moodDistribution}
                          dataKey="count"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={95}
                          paddingAngle={4}
                          stroke="#fff"
                          className="dark:stroke-[#0e0e0e]"
                          strokeWidth={2}
                        >
                          {stats.moodDistribution.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip 
                          formatter={(value: any, name: any) => [`${value} entries`, name]}
                          contentStyle={{ backgroundColor: '#fff', borderColor: '#e5e5e5', borderRadius: '8px', fontSize: '12px' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Distribution Legend & Percentages */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">
                      Emotional Spectrum Frequency
                    </h4>
                    <div className="space-y-2.5">
                      {stats.moodDistribution.map((item, idx) => (
                        <div key={idx} className="p-2.5 rounded-lg bg-neutral-50 dark:bg-[#111111] border border-neutral-200 dark:border-[#222222] flex items-center justify-between shadow-xs">
                          <div className="flex items-center gap-2.5">
                            <span 
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: item.color }}
                            />
                            <span className="text-xs font-medium text-neutral-800 dark:text-neutral-200">
                              {item.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-neutral-500 font-mono">
                              {item.count} {item.count === 1 ? 'entry' : 'entries'}
                            </span>
                            <span className="text-xs font-bold font-mono text-neutral-800 dark:text-neutral-200 px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-[#1c1c1c]">
                              {item.percentage}%
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Reflection Mode Correlation */}
              {activeTab === 'correlation' && (
                <div className="space-y-5">
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    Comparing average sentiment valence across different Gemini reflection modalities:
                  </p>

                  <div className="w-full h-64 bg-neutral-50 dark:bg-[#0e0e0e] rounded-xl border border-neutral-200 dark:border-[#1e1e1e] p-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={stats.modeCorrelation}
                        margin={{ top: 10, right: 20, left: -20, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" className="dark:stroke-[#1c1c1c]" vertical={false} />
                        <XAxis dataKey="mode" stroke="#888" fontSize={12} tickLine={false} />
                        <YAxis domain={[0, 100]} stroke="#888" fontSize={10} tickLine={false} />
                        <Tooltip 
                          formatter={(value: any) => [`${value} / 100 average valence`, 'Average Valence']}
                          contentStyle={{ backgroundColor: '#fff', borderColor: '#e5e5e5', borderRadius: '8px', fontSize: '12px' }}
                        />
                        <Bar 
                          dataKey="averageScore" 
                          fill="#f59e0b" 
                          radius={[6, 6, 0, 0]}
                          barSize={40}
                        >
                          {stats.modeCorrelation.map((entry, index) => {
                            const colors = ['#f59e0b', '#0284c7', '#059669'];
                            return <Cell key={`bar-${index}`} fill={colors[index % colors.length]} />;
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {stats.modeCorrelation.map((m, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-neutral-50 dark:bg-[#111111] border border-neutral-200 dark:border-[#222222] shadow-xs">
                        <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-300 block">{m.mode} Mode</span>
                        <div className="flex items-baseline gap-2 mt-1">
                          <span className="text-lg font-bold font-mono text-amber-600 dark:text-amber-400">{m.averageScore}</span>
                          <span className="text-[10px] text-neutral-500">avg score</span>
                        </div>
                        <span className="text-[10px] text-neutral-500 mt-1 block">
                          {m.count} total session{m.count !== 1 ? 's' : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer with Interactive Recent Points */}
        <div className="px-5 py-3 border-t border-neutral-200 dark:border-[#1c1c1c] bg-neutral-50 dark:bg-[#0c0c0c] flex items-center justify-between text-xs text-neutral-600 dark:text-neutral-400">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Click any data point or reflection in history to open and review full conversation.</span>
          </div>

          <button
            id="btn-close-mood-trends-bottom"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-white hover:bg-neutral-100 dark:bg-[#1a1a1a] dark:hover:bg-[#252525] text-neutral-800 dark:text-neutral-200 font-medium transition-colors border border-neutral-200 dark:border-[#333] cursor-pointer shadow-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
