import React, { useState } from 'react';
import { 
  Plus, 
  Search, 
  Trash2, 
  Sparkles, 
  MessageSquare, 
  Clock, 
  Calendar, 
  Pin, 
  ChevronRight,
  Filter,
  Activity
} from 'lucide-react';
import { JournalEntry, ReflectionMode, UserStreak } from '../types';
import { formatDisplayPlaceName } from '../services/locationService';
import { calculateReadTime } from '../utils';
import { Flame, Trophy } from 'lucide-react';

interface SidebarProps {
  entries: JournalEntry[];
  selectedEntryId: string | null;
  streak?: UserStreak | null;
  onSelectEntry: (id: string) => void;
  onNewEntry: () => void;
  onDeleteEntry: (id: string) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onOpenMoodTrends?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  entries,
  selectedEntryId,
  streak,
  onSelectEntry,
  onNewEntry,
  onDeleteEntry,
  isOpenMobile,
  onCloseMobile,
  onOpenMoodTrends,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<string>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredEntries = entries.filter((entry) => {
    const matchesSearch = 
      entry.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.messages.some((m) => m.content.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (entry.summary && entry.summary.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesMode = modeFilter === 'all' || entry.mode === modeFilter;
    return matchesSearch && matchesMode;
  });

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return '';
    }
  };

  const getModeBadge = (mode: ReflectionMode) => {
    switch (mode) {
      case 'brainstorm':
        return <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950/80 text-sky-800 dark:text-sky-300 border border-sky-300 dark:border-sky-800/50">Brainstorm</span>;
      case 'socratic':
        return <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800/50">Socratic</span>;
      default:
        return <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800/50">Reflect</span>;
    }
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div 
          className="fixed inset-0 bg-black/60 dark:bg-black/80 z-20 md:hidden backdrop-blur-xs"
          onClick={onCloseMobile}
        />
      )}

      <aside className={`
        fixed md:static inset-y-0 left-0 z-20
        w-72 sm:w-80 bg-white/90 dark:bg-[#080808]/90 backdrop-blur-md border-r border-neutral-200 dark:border-[#1a1a1a] flex flex-col
        transition-all duration-200 ease-in-out
        ${isOpenMobile ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        h-[calc(100vh-4rem)]
      `}>
        {/* Top Header & New Entry */}
        <div className="p-3.5 border-b border-neutral-200 dark:border-[#1a1a1a] flex flex-col gap-2.5 bg-transparent">
          <button
            id="btn-sidebar-new-entry"
            onClick={() => {
              onNewEntry();
              onCloseMobile();
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-medium text-sm transition-all shadow-[0_0_15px_rgba(217,119,6,0.2)] border border-amber-500/30 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Reflection Entry</span>
          </button>

          {/* Streak Mini Indicator in Sidebar */}
          {streak && (
            <div className="px-2.5 py-1.5 rounded-lg bg-neutral-50 dark:bg-[#111111] border border-neutral-200/80 dark:border-[#1e1e1e] flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-medium">
                <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                <span>{streak.currentStreak} {streak.currentStreak === 1 ? 'Day' : 'Days'} Streak</span>
              </div>
              <div className="flex items-center gap-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                <Trophy className="w-3 h-3 text-amber-500/80" />
                <span>Best: {streak.longestStreak}d</span>
              </div>
            </div>
          )}

          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500" />
            <input
              type="text"
              id="input-sidebar-search"
              placeholder="Search entries & reflections..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-md bg-neutral-100 dark:bg-[#0f0f0f] border border-neutral-200 dark:border-[#222222] text-neutral-800 dark:text-neutral-200 placeholder-neutral-400 dark:placeholder-neutral-500 text-xs focus:outline-none focus:border-amber-500 transition-colors"
            />
          </div>

          {/* Mode Filters */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 text-xs">
            <button
              onClick={() => setModeFilter('all')}
              className={`px-2 py-0.5 rounded text-[11px] whitespace-nowrap transition-colors cursor-pointer ${
                modeFilter === 'all' 
                  ? 'bg-neutral-200 dark:bg-[#171717] text-amber-700 dark:text-amber-400 font-medium border border-amber-500/30' 
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-300'
              }`}
            >
              All ({entries.length})
            </button>
            <button
              onClick={() => setModeFilter('reflective')}
              className={`px-2 py-0.5 rounded text-[11px] whitespace-nowrap transition-colors cursor-pointer ${
                modeFilter === 'reflective' 
                  ? 'bg-neutral-200 dark:bg-[#171717] text-amber-700 dark:text-amber-400 font-medium border border-amber-500/30' 
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-300'
              }`}
            >
              Reflect
            </button>
            <button
              onClick={() => setModeFilter('brainstorm')}
              className={`px-2 py-0.5 rounded text-[11px] whitespace-nowrap transition-colors cursor-pointer ${
                modeFilter === 'brainstorm' 
                  ? 'bg-neutral-200 dark:bg-[#171717] text-sky-700 dark:text-sky-400 font-medium border border-sky-500/30' 
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-300'
              }`}
            >
              Brainstorm
            </button>
            <button
              onClick={() => setModeFilter('socratic')}
              className={`px-2 py-0.5 rounded text-[11px] whitespace-nowrap transition-colors cursor-pointer ${
                modeFilter === 'socratic' 
                  ? 'bg-neutral-200 dark:bg-[#171717] text-emerald-700 dark:text-emerald-400 font-medium border border-emerald-500/30' 
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-300'
              }`}
            >
              Socratic
            </button>
          </div>
        </div>

        {/* Entries List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1.5 bg-neutral-50/50 dark:bg-[#080808]">
          {filteredEntries.length === 0 ? (
            <div className="py-12 px-4 text-center text-neutral-500 text-xs">
              {searchQuery ? (
                <p>No entries matching "{searchQuery}"</p>
              ) : (
                <div className="space-y-2">
                  <MessageSquare className="w-8 h-8 mx-auto text-neutral-300 dark:text-neutral-700" />
                  <p className="font-medium text-neutral-600 dark:text-neutral-400">No reflections yet</p>
                  <p className="text-[11px] text-neutral-500">Click "New Reflection Entry" above to start your first journal conversation with Gemini.</p>
                </div>
              )}
            </div>
          ) : (
            filteredEntries.map((entry) => {
              const isSelected = entry.id === selectedEntryId;
              const lastMsg = entry.messages[entry.messages.length - 1];

              return (
                <div
                  key={entry.id}
                  id={`entry-item-${entry.id}`}
                  onClick={() => {
                    onSelectEntry(entry.id);
                    onCloseMobile();
                  }}
                  className={`
                    group relative rounded-lg p-2.5 cursor-pointer transition-all border
                    ${isSelected 
                      ? 'bg-amber-50/80 dark:bg-[#141414] border-amber-500/50 dark:border-amber-500/40 text-neutral-900 dark:text-neutral-100 shadow-xs dark:shadow-[0_0_12px_rgba(217,119,6,0.1)]' 
                      : 'bg-white/80 dark:bg-[#0c0c0c]/80 border-neutral-200 dark:border-[#1c1c1c] hover:bg-neutral-100/80 dark:hover:bg-[#121212] hover:border-neutral-300 dark:hover:border-[#2a2a2a] text-neutral-700 dark:text-neutral-300'}
                  `}
                >
                  <div className="flex items-start justify-between gap-1.5 mb-1">
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      {getModeBadge(entry.mode)}
                      <h3 className="text-xs font-medium truncate text-neutral-900 dark:text-neutral-200">
                        {entry.title || 'Untitled Reflection'}
                      </h3>
                    </div>
                    <span className="text-[10px] text-neutral-500 flex-shrink-0">
                      {formatDate(entry.updatedAt || entry.createdAt)}
                    </span>
                  </div>

                  {/* Snippet Preview */}
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed font-light">
                    {lastMsg?.content || entry.initialPrompt || 'Empty journal entry...'}
                  </p>

                  {/* Location & Weather Tags if present */}
                  {(formatDisplayPlaceName(entry.location) || entry.weather?.description) && (
                    <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                      {entry.weather && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-neutral-100 dark:bg-[#161616] text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-[#262626]">
                          {entry.weather.condition === 'rain' ? '🌧️' : entry.weather.condition === 'snow' ? '❄️' : entry.weather.condition === 'clear' ? '☀️' : '☁️'} {entry.weather.temperature ? `${entry.weather.temperature}°C` : ''}
                        </span>
                      )}
                      {formatDisplayPlaceName(entry.location) && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/30 truncate max-w-[140px] flex items-center gap-0.5" title={formatDisplayPlaceName(entry.location)}>
                          <Pin className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400 flex-shrink-0" />
                          <span className="truncate">{formatDisplayPlaceName(entry.location)}</span>
                        </span>
                      )}
                    </div>
                  )}

                  {/* Footer Meta & Actions */}
                  <div className="mt-2 flex items-center justify-between pt-1.5 border-t border-neutral-100 dark:border-[#1a1a1a] text-[10px] text-neutral-500">
                    <div className="flex items-center gap-2">
                      <span className="flex items-center gap-1">
                        <MessageSquare className="w-3 h-3 text-neutral-400 dark:text-neutral-500" />
                        <span>{entry.messages.length}</span>
                      </span>
                      <span className="flex items-center gap-1 text-amber-700 dark:text-amber-400/80 font-medium" title={`${calculateReadTime(entry).words} words`}>
                        <Clock className="w-2.5 h-2.5" />
                        <span>{calculateReadTime(entry).label}</span>
                      </span>
                    </div>

                    {/* Delete Action with inline confirm */}
                    {confirmDeleteId === entry.id ? (
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => onDeleteEntry(entry.id)}
                          className="text-rose-700 dark:text-rose-300 font-semibold px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/80 border border-rose-300 dark:border-rose-800 text-[10px] cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-300 px-1 text-[10px] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteId(entry.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-600 dark:hover:text-rose-400 text-neutral-400 dark:text-neutral-500 transition-opacity cursor-pointer"
                        title="Delete Entry"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Sidebar Footer Info */}
        <div className="p-3 border-t border-neutral-200 dark:border-[#1a1a1a] text-[11px] text-neutral-600 dark:text-neutral-400 flex flex-col gap-2 bg-neutral-50 dark:bg-[#080808]">
          {onOpenMoodTrends && (
            <button
              id="btn-sidebar-mood-trends"
              onClick={() => {
                onOpenMoodTrends();
                onCloseMobile();
              }}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white hover:bg-neutral-100 dark:bg-[#111111] dark:hover:bg-[#181818] border border-neutral-200 dark:border-[#222222] hover:border-amber-500/40 text-neutral-700 dark:text-neutral-300 hover:text-amber-800 dark:hover:text-amber-300 transition-all text-xs cursor-pointer shadow-xs"
            >
              <div className="flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Mood Trends Chart</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-neutral-400 dark:text-neutral-500" />
            </button>
          )}

          <div className="flex items-center justify-between text-neutral-500 text-[10px]">
            <span>{entries.length} Reflections</span>
            <span className="text-amber-600 dark:text-amber-500/90 font-medium">Firestore Synced</span>
          </div>
        </div>
      </aside>
    </>
  );
};
