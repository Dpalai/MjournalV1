import React, { useState } from 'react';
import { X, Search, Calendar, MessageSquare, BookOpen, Trash2, MapPin, CloudRain, Sun, Snowflake, Cloud, CloudFog, Zap, Sparkles, Clock } from 'lucide-react';
import { motion } from 'motion/react';
import { JournalEntry, WeatherCondition } from '../types';
import { getStaticMapUrl, formatDisplayPlaceName } from '../services/locationService';
import { calculateReadTime } from '../utils';

interface EntryHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  entries: JournalEntry[];
  onSelectEntry: (id: string) => void;
  onDeleteEntry: (id: string) => void;
  onNewEntry?: () => void;
}

export const EntryHistoryModal: React.FC<EntryHistoryModalProps> = ({
  isOpen,
  onClose,
  entries,
  onSelectEntry,
  onDeleteEntry,
  onNewEntry,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  if (!isOpen) return null;

  const filtered = entries.filter((e) =>
    e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    e.messages.some((m) => m.content.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (e.summary && e.summary.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (e.location?.placeName && e.location.placeName.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (e.weather?.description && e.weather.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const totalTurns = entries.reduce((acc, curr) => acc + curr.messages.length, 0);
  const locationCount = entries.filter((e) => e.location?.placeName).length;

  const renderWeatherIcon = (condition?: WeatherCondition) => {
    switch (condition) {
      case 'rain':
        return <CloudRain className="w-3 h-3 text-sky-500 dark:text-sky-400" />;
      case 'storm':
        return <Zap className="w-3 h-3 text-amber-500 dark:text-amber-400" />;
      case 'snow':
        return <Snowflake className="w-3 h-3 text-indigo-500 dark:text-indigo-300" />;
      case 'clear':
        return <Sun className="w-3 h-3 text-amber-500 dark:text-amber-400" />;
      case 'fog':
        return <CloudFog className="w-3 h-3 text-neutral-500 dark:text-neutral-400" />;
      case 'clouds':
        return <Cloud className="w-3 h-3 text-neutral-500 dark:text-neutral-300" />;
      default:
        return <Sparkles className="w-3 h-3 text-amber-500 dark:text-amber-400" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-xs">
      <motion.div 
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="bg-white dark:bg-[#0c0c0c] border border-neutral-200 dark:border-[#1f1f1f] rounded-2xl w-full max-w-4xl max-h-[88vh] flex flex-col shadow-2xl dark:shadow-[0_10px_40px_rgba(0,0,0,0.7)] overflow-hidden transition-colors"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-[#1c1c1c] flex items-center justify-between bg-neutral-50 dark:bg-[#080808]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 dark:border-amber-500/25 flex items-center justify-center text-amber-600 dark:text-amber-400 shadow-xs">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-editorial font-medium text-neutral-900 dark:text-neutral-100">
                Journal Reflection History
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Review and jump to past reflections, weather atmospheres, and location tags stored in Firestore
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onNewEntry && (
              <button
                id="btn-modal-new-entry"
                onClick={() => {
                  onNewEntry();
                  onClose();
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-600 hover:bg-amber-500 text-white transition-all shadow-xs border border-amber-500/30 cursor-pointer active:scale-[0.98]"
              >
                <span>+ New Reflection</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-200/60 dark:hover:bg-[#1c1c1c] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Stats Row & Search */}
        <div className="p-6 border-b border-neutral-200 dark:border-[#1c1c1c] bg-neutral-50/70 dark:bg-[#090909] space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-lg bg-white dark:bg-[#0f0f0f] border border-neutral-200 dark:border-[#222222] text-center shadow-xs">
              <span className="text-[10px] text-neutral-500 uppercase tracking-wider block">Total Entries</span>
              <span className="text-lg font-bold text-amber-600 dark:text-amber-400">{entries.length}</span>
            </div>
            <div className="p-3 rounded-lg bg-white dark:bg-[#0f0f0f] border border-neutral-200 dark:border-[#222222] text-center shadow-xs">
              <span className="text-[10px] text-neutral-500 uppercase tracking-wider block">Total AI Turns</span>
              <span className="text-lg font-bold text-neutral-800 dark:text-neutral-200">{totalTurns}</span>
            </div>
            <div className="p-3 rounded-lg bg-white dark:bg-[#0f0f0f] border border-neutral-200 dark:border-[#222222] text-center shadow-xs">
              <span className="text-[10px] text-neutral-500 uppercase tracking-wider block">Location Tagged</span>
              <span className="text-lg font-bold text-sky-600 dark:text-sky-400">{locationCount}</span>
            </div>
            <div className="p-3 rounded-lg bg-white dark:bg-[#0f0f0f] border border-neutral-200 dark:border-[#222222] text-center shadow-xs">
              <span className="text-[10px] text-neutral-500 uppercase tracking-wider block">Storage Mode</span>
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 block mt-1">Firestore Isolated</span>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500" />
            <input
              type="text"
              placeholder="Search past reflections, places, weather, insights..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-[#0f0f0f] border border-neutral-200 dark:border-[#222222] text-neutral-800 dark:text-neutral-200 placeholder-neutral-400 dark:placeholder-neutral-500 text-xs sm:text-sm focus:outline-none focus:border-amber-500 transition-colors shadow-xs"
            />
          </div>
        </div>

        {/* List of Entries */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4 bg-neutral-100/50 dark:bg-[#0c0c0c]">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-neutral-500 text-xs sm:text-sm">
              No matching entries found.
            </div>
          ) : (
            filtered.map((entry, idx) => {
              const hasLocation = Boolean(entry.location?.latitude && entry.location?.longitude);
              const mapThumbnailUrl = hasLocation 
                ? getStaticMapUrl(entry.location!.latitude, entry.location!.longitude)
                : null;

              return (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, delay: Math.min(idx * 0.025, 0.2) }}
                  onClick={() => {
                    onSelectEntry(entry.id);
                    onClose();
                  }}
                  className="group p-4 rounded-xl bg-white dark:bg-[#080808] border border-neutral-200 dark:border-[#1c1c1c] hover:border-amber-500/50 hover:bg-amber-50/30 dark:hover:bg-[#121212] cursor-pointer transition-all flex flex-col md:flex-row gap-4 shadow-xs dark:shadow-[0_2px_10px_rgba(0,0,0,0.3)] overflow-hidden"
                >
                  {/* Left Thumbnail / Map Pin */}
                  {hasLocation && mapThumbnailUrl ? (
                    <div className="w-full md:w-44 h-28 shrink-0 rounded-lg overflow-hidden border border-neutral-200 dark:border-[#222222] bg-neutral-100 dark:bg-[#111111] relative group/map">
                      <img
                        src={mapThumbnailUrl}
                        alt={`Map of ${formatDisplayPlaceName(entry.location) || 'Entry location'}`}
                        className="w-full h-full object-cover group-hover/map:scale-105 transition-transform duration-300"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-1.5">
                        <span className="text-[10px] text-neutral-300 truncate font-mono flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-amber-400" />
                          <span className="truncate">{formatDisplayPlaceName(entry.location)}</span>
                        </span>
                      </div>
                    </div>
                  ) : null}

                  {/* Main Entry Info */}
                  <div className="flex-1 flex flex-col justify-between gap-2 min-w-0">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded text-[10px] uppercase font-semibold bg-neutral-100 dark:bg-[#171717] text-amber-700 dark:text-amber-400 border border-neutral-200 dark:border-amber-500/20">
                            {entry.mode}
                          </span>

                          <h3 className="text-sm font-medium text-neutral-900 dark:text-neutral-200 group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors truncate max-w-sm">
                            {entry.title || 'Untitled Entry'}
                          </h3>

                          {/* Read-Time Estimation Badge */}
                          {(() => {
                            const { words, label } = calculateReadTime(entry);
                            return (
                              <span 
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25 font-medium"
                                title={`${words.toLocaleString()} words (estimated at 200 wpm)`}
                              >
                                <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                                <span>{label}</span>
                              </span>
                            );
                          })()}

                          {/* Weather & Moon Tag */}
                          {entry.weather && (
                            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-neutral-100 dark:bg-[#141414] text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-[#262626]">
                              {renderWeatherIcon(entry.weather.condition)}
                              <span>{entry.weather.description}</span>
                              {typeof entry.weather.temperature === 'number' && (
                                <span className="text-neutral-500 dark:text-neutral-400">{entry.weather.temperature}°C</span>
                              )}
                              {entry.weather.moonEmoji && (
                                <span className="ml-0.5 text-indigo-600 dark:text-indigo-400 font-medium" title={entry.weather.moonPhaseName}>
                                  {entry.weather.moonEmoji}
                                </span>
                              )}
                            </span>
                          )}

                          {/* Location Tag */}
                          {formatDisplayPlaceName(entry.location) && (
                            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/30 truncate max-w-[200px]" title={formatDisplayPlaceName(entry.location)}>
                              <MapPin className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                              <span className="truncate">{formatDisplayPlaceName(entry.location)}</span>
                            </span>
                          )}
                        </div>

                        <span className="text-xs text-neutral-500 flex items-center gap-1 shrink-0">
                          <Calendar className="w-3.5 h-3.5" />
                          {new Date(entry.createdAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                      </div>

                      <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed font-light">
                        {entry.messages[0]?.content || 'Empty reflection...'}
                      </p>

                      {entry.summary && (
                        <div className="p-2 rounded-md bg-amber-500/5 dark:bg-[#12100a] border border-amber-500/25 text-[11px] text-amber-800 dark:text-amber-300/90 line-clamp-2">
                          <span className="font-semibold text-amber-700 dark:text-amber-400">AI Summary: </span>
                          {entry.summary}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-neutral-100 dark:border-[#1a1a1a] text-[11px] text-neutral-500">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5 text-neutral-400 dark:text-neutral-500" />
                          <span>{entry.messages.length} conversation messages</span>
                        </span>
                        <span className="text-neutral-400 flex items-center gap-1 font-mono text-[10px]">
                          <span>•</span>
                          <span>{calculateReadTime(entry).words.toLocaleString()} words</span>
                        </span>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm('Delete this reflection entry permanently?')) {
                            onDeleteEntry(entry.id);
                          }
                        }}
                        className="p-1 hover:text-rose-600 dark:hover:text-rose-400 text-neutral-400 dark:text-neutral-500 transition-colors cursor-pointer"
                        title="Delete Entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-neutral-200 dark:border-[#1c1c1c] bg-neutral-50 dark:bg-[#080808] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-neutral-100 dark:bg-[#141414] dark:hover:bg-[#1c1c1c] text-neutral-700 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white transition-colors border border-neutral-200 dark:border-[#262626] cursor-pointer shadow-xs"
          >
            Close
          </button>
        </div>
      </motion.div>
    </div>
  );
};
