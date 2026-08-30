import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, 
  Send, 
  BrainCircuit, 
  BookOpen, 
  HelpCircle, 
  Lightbulb, 
  Menu, 
  Copy, 
  Check, 
  RefreshCw, 
  Trash2, 
  Share2, 
  AlertCircle,
  FileText,
  Pin,
  Clock,
  MapPin,
  Sliders,
  X,
  Volume2,
  VolumeX,
  Activity,
  Mic,
  MicOff
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import { 
  JournalEntry, 
  JournalMessage, 
  ReflectionMode, 
  SaveStatus, 
  UserProfile, 
  EntryLocation, 
  EntryWeather, 
  UserSettings,
  ThemePreference,
  UserStreak
} from '../types';
import { Sidebar } from './Sidebar';
import { SummaryModal } from './SummaryModal';
import { EntryHistoryModal } from './EntryHistoryModal';
import { SettingsModal } from './SettingsModal';
import { WeatherAtmosphere } from './WeatherAtmosphere';
import { MoodTrendVisualization } from './MoodTrendVisualization';
import { StreakBadge } from './StreakBadge';
import { requestGeminiReflection, requestGeminiSummary } from '../services/geminiService';
import { 
  saveJournalEntry, 
  logUserInteraction, 
  deleteJournalEntry, 
  sanitizePayload,
  saveUserSettings,
  fetchUserSettings
} from '../services/firestoreService';
import { recordEntryForStreak, saveUserStreak } from '../services/streakService';
import { useTheme } from '../context/ThemeContext';
import { speechService, isSpeechRecognitionSupported } from '../services/speechService';
import { 
  getBrowserCoordinates, 
  reverseGeocode, 
  isLocationCaptureEnabled, 
  setLocationCaptureEnabled, 
  isAmbientSoundEnabled, 
  setAmbientSoundEnabled, 
  getAmbientVolume, 
  setAmbientVolume,
  formatDisplayPlaceName
} from '../services/locationService';
import { fetchCurrentWeather } from '../services/weatherService';

interface DashboardProps {
  user: UserProfile;
  entries: JournalEntry[];
  streak?: UserStreak | null;
  isStreakIncrementing?: boolean;
  onUpdateStreak?: (updatedStreak: UserStreak, incremented: boolean, achievedMilestone: number | null) => void;
  saveStatus: SaveStatus;
  setSaveStatus: React.Dispatch<React.SetStateAction<SaveStatus>>;
  isHistoryOpen: boolean;
  setIsHistoryOpen: (open: boolean) => void;
  newEntryTrigger?: number;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (open: boolean) => void;
  isMoodTrendsOpen?: boolean;
  setIsMoodTrendsOpen?: (open: boolean) => void;
}

const PROMPT_STARTERS = [
  { text: 'What energized or drained my energy today?', mode: 'reflective' as ReflectionMode },
  { text: 'Brainstorm 5 creative approaches to a project challenge I have.', mode: 'brainstorm' as ReflectionMode },
  { text: 'Help me unpack a decision I am hesitating to make.', mode: 'socratic' as ReflectionMode },
  { text: 'Reflect on what I learned from an unexpected outcome this week.', mode: 'reflective' as ReflectionMode },
];

export const Dashboard: React.FC<DashboardProps> = ({
  user,
  entries,
  streak,
  isStreakIncrementing,
  onUpdateStreak,
  saveStatus,
  setSaveStatus,
  isHistoryOpen,
  setIsHistoryOpen,
  newEntryTrigger,
  isSettingsOpen,
  setIsSettingsOpen,
  isMoodTrendsOpen,
  setIsMoodTrendsOpen,
}) => {
  const { themePreference, setThemePreference } = useTheme();

  // Current active entry state
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);
  const [entryTitle, setEntryTitle] = useState<string>('My Reflection');
  const [selectedMode, setSelectedMode] = useState<ReflectionMode>('reflective');
  const [messages, setMessages] = useState<JournalMessage[]>([]);
  const [entryLocation, setEntryLocation] = useState<EntryLocation | null>(null);
  const [entryWeather, setEntryWeather] = useState<EntryWeather | null>(null);
  const [inputPrompt, setInputPrompt] = useState<string>('');
  const [isAiGenerating, setIsAiGenerating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLocationLoading, setIsLocationLoading] = useState<boolean>(false);

  // Settings state
  const [settings, setSettings] = useState<UserSettings>({
    themePreference: themePreference,
    locationCaptureEnabled: isLocationCaptureEnabled(),
    ambientSoundEnabled: isAmbientSoundEnabled(),
    ambientVolume: getAmbientVolume(),
  });
  const [isSoundMuted, setIsSoundMuted] = useState<boolean>(!isAmbientSoundEnabled());

  // Summary Modal state
  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState<boolean>(false);
  const [currentSummaryText, setCurrentSummaryText] = useState<string>('');
  const [isSummarizing, setIsSummarizing] = useState<boolean>(false);

  // Mobile sidebar state
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // Copy state for individual messages
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);

  // Voice recording state (Web Speech API)
  const [isRecordingVoice, setIsRecordingVoice] = useState<boolean>(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Fetch user settings from Firestore upon login
  useEffect(() => {
    if (!user.uid) return;
    let isMounted = true;
    fetchUserSettings(user.uid).then((remoteSettings) => {
      if (isMounted && remoteSettings) {
        setSettings((prev) => ({
          ...prev,
          ...remoteSettings,
        }));
        if (remoteSettings.themePreference) {
          setThemePreference(remoteSettings.themePreference);
        }
        if (remoteSettings.ambientSoundEnabled !== undefined) {
          setIsSoundMuted(!remoteSettings.ambientSoundEnabled);
          setAmbientSoundEnabled(remoteSettings.ambientSoundEnabled);
        }
        if (remoteSettings.ambientVolume !== undefined) {
          setAmbientVolume(remoteSettings.ambientVolume);
        }
        if (remoteSettings.locationCaptureEnabled !== undefined) {
          setLocationCaptureEnabled(remoteSettings.locationCaptureEnabled);
        }
      }
    });
    return () => {
      isMounted = false;
    };
  }, [user.uid]);

  // Stop voice recording on unmount
  useEffect(() => {
    return () => {
      speechService.stop();
    };
  }, []);

  // When entries list changes or initializes, select the latest entry or initialize an in-memory draft
  useEffect(() => {
    if (entries.length > 0) {
      if (!activeEntryId || !entries.some((e) => e.id === activeEntryId)) {
        loadEntry(entries[0]);
      } else {
        const current = entries.find((e) => e.id === activeEntryId);
        if (current) {
          setEntryTitle(current.title);
          setSelectedMode(current.mode);
          setMessages(current.messages || []);
          setEntryLocation(current.location || null);
          setEntryWeather(current.weather || null);
        }
      }
    } else if (!activeEntryId) {
      // Initialize an in-memory draft reflection without persisting to Firestore
      initDraftEntry();
    }
  }, [entries]);

  // Respond to global "+ New Entry" trigger from Navbar or external navigation
  useEffect(() => {
    if (newEntryTrigger && newEntryTrigger > 0) {
      initDraftEntry();
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
        }
      }, 80);
    }
  }, [newEntryTrigger]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isAiGenerating]);

  // Auto-resize textarea
  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputPrompt(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  };

  const loadEntry = (entry: JournalEntry) => {
    if (isRecordingVoice) {
      speechService.stop();
      setIsRecordingVoice(false);
    }
    setActiveEntryId(entry.id);
    setEntryTitle(entry.title || 'Untitled Reflection');
    setSelectedMode(entry.mode || 'reflective');
    setMessages(entry.messages || []);
    setEntryLocation(entry.location || null);
    setEntryWeather(entry.weather || null);
    setErrorMessage(null);
  };

  /**
   * Voice-to-text recording toggle using Web Speech API
   */
  const handleToggleVoiceRecording = () => {
    if (isRecordingVoice) {
      speechService.stop();
      setIsRecordingVoice(false);
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      setSpeechNotice('Voice dictation is not supported in this browser. Please try Chrome, Edge, or Safari.');
      setTimeout(() => setSpeechNotice(null), 6000);
      return;
    }

    setSpeechNotice(null);
    const initialText = inputPrompt;
    const started = speechService.start(
      {
        onTranscript: (finalText, interimText) => {
          const separator = (finalText && interimText) ? ' ' : '';
          const fullText = interimText ? `${finalText}${separator}${interimText}` : finalText;
          setInputPrompt(fullText);
          if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
          }
        },
        onStateChange: (listening) => {
          setIsRecordingVoice(listening);
        },
        onError: (err) => {
          setSpeechNotice(err);
          setIsRecordingVoice(false);
          setTimeout(() => setSpeechNotice(null), 6000);
        },
      },
      initialText
    );

    if (!started) {
      setIsRecordingVoice(false);
    }
  };

  /**
   * Acquire location & weather with graceful fallback
   */
  const detectAtmosphere = async (): Promise<{ location: EntryLocation | null; weather: EntryWeather | null }> => {
    if (!settings.locationCaptureEnabled) {
      return { location: null, weather: null };
    }

    setIsLocationLoading(true);
    try {
      const coords = await getBrowserCoordinates();
      if (!coords) {
        return { location: null, weather: null };
      }

      // Parallelize Open-Meteo weather and Google Maps reverse geocoding
      const [weatherData, locationData] = await Promise.all([
        fetchCurrentWeather(coords.latitude, coords.longitude),
        reverseGeocode(coords.latitude, coords.longitude),
      ]);

      return {
        location: locationData,
        weather: weatherData,
      };
    } catch (err) {
      console.warn('Atmospheric detection skipped:', err);
      return { location: null, weather: null };
    } finally {
      setIsLocationLoading(false);
    }
  };

  const initDraftEntry = async () => {
    if (isRecordingVoice) {
      speechService.stop();
      setIsRecordingVoice(false);
    }
    const newId = `entry_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    
    // Reset composer state
    setActiveEntryId(newId);
    setEntryTitle(`Reflection ${new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`);
    setSelectedMode('reflective');
    setMessages([]);
    setInputPrompt('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    setErrorMessage(null);
    setIsSummaryModalOpen(false);
    setIsMobileSidebarOpen(false);
    setIsHistoryOpen(false);
    if (setIsMoodTrendsOpen) setIsMoodTrendsOpen(false);
    if (setIsSettingsOpen) setIsSettingsOpen(false);

    // Attempt atmospheric detection
    const { location, weather } = await detectAtmosphere();
    setEntryLocation(location || null);
    setEntryWeather(weather || null);
    // Crucial: We do NOT call persistEntry here. Draft is only persisted once real content is submitted.
  };

  const handleCreateNewEntry = async () => {
    await initDraftEntry();
  };

  const persistEntry = async (entryToSave: JournalEntry) => {
    if (!user.uid) return;

    const hasRealContent = 
      (entryToSave.messages && entryToSave.messages.length > 0) ||
      (entryToSave.summary && entryToSave.summary.trim().length > 0);

    const isExistingInHistory = entries.some((e) => e.id === entryToSave.id);

    // Stop empty drafts from being written to Firestore on login, logout, or initial draft creation
    if (!hasRealContent && !isExistingInHistory) {
      return;
    }

    try {
      setSaveStatus({ state: 'saving' });
      await saveJournalEntry(user.uid, entryToSave);
      setSaveStatus({ state: 'saved', lastSavedAt: new Date().toISOString() });

      // Automatically update streak only when the user has actually authored reflection content
      if (onUpdateStreak && hasRealContent) {
        const { updatedStreak, incremented, achievedMilestone } = recordEntryForStreak(
          streak || null,
          entryToSave.createdAt || new Date()
        );
        onUpdateStreak(updatedStreak, incremented, achievedMilestone);
        saveUserStreak(user.uid, updatedStreak);
      }
    } catch (err: any) {
      console.error('Error saving to Firestore:', err);
      setSaveStatus({ 
        state: 'error', 
        errorMessage: err?.message || 'Failed to save entry to Firestore.' 
      });
    }
  };

  const handleTitleChange = (newTitle: string) => {
    setEntryTitle(newTitle);
    if (!activeEntryId) return;

    // Only update Firestore if this entry has already been saved to the user's history
    const existing = entries.find((e) => e.id === activeEntryId);
    if (existing) {
      const updatedEntry: JournalEntry = {
        ...existing,
        title: newTitle,
        updatedAt: new Date().toISOString(),
      };
      persistEntry(updatedEntry);
    }
  };

  const handleModeChange = (mode: ReflectionMode) => {
    setSelectedMode(mode);
    if (!activeEntryId) return;

    // Only update Firestore if this entry has already been saved to the user's history
    const existing = entries.find((e) => e.id === activeEntryId);
    if (existing) {
      const updatedEntry: JournalEntry = {
        ...existing,
        mode,
        updatedAt: new Date().toISOString(),
      };
      persistEntry(updatedEntry);
    }
  };

  const handleManualAtmosphereRequest = async () => {
    const { location, weather } = await detectAtmosphere();
    if (location || weather) {
      setEntryLocation(location);
      setEntryWeather(weather);

      if (activeEntryId) {
        const current = entries.find((e) => e.id === activeEntryId);
        if (current) {
          const updated: JournalEntry = {
            ...current,
            location: location || current.location,
            weather: weather || current.weather,
            updatedAt: new Date().toISOString(),
          };
          persistEntry(updated);
        }
      }
    }
  };

  const handleRemoveLocationTag = () => {
    setEntryLocation(null);
    setEntryWeather(null);
    if (activeEntryId) {
      const current = entries.find((e) => e.id === activeEntryId);
      if (current) {
        const updated: JournalEntry = {
          ...current,
          location: null,
          weather: null,
          updatedAt: new Date().toISOString(),
        };
        persistEntry(updated);
      }
    }
  };

  const handleSendMessage = async (customPrompt?: string) => {
    if (isRecordingVoice) {
      speechService.stop();
      setIsRecordingVoice(false);
    }
    const textToSend = customPrompt || inputPrompt;
    if (!textToSend.trim() || isAiGenerating || !user.uid) return;

    setErrorMessage(null);
    const userMsgId = `msg_user_${Date.now()}`;
    const userMessage: JournalMessage = {
      id: userMsgId,
      role: 'user',
      content: textToSend.trim(),
      timestamp: new Date().toISOString(),
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    if (!customPrompt) {
      setInputPrompt('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }

    // Prepare current entry state with location & weather attached
    const currentId = activeEntryId || `entry_${Date.now()}`;
    const currentEntry: JournalEntry = {
      id: currentId,
      userId: user.uid,
      title: entryTitle,
      mode: selectedMode,
      messages: newMessages,
      location: entryLocation,
      weather: entryWeather,
      createdAt: entries.find((e) => e.id === currentId)?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Optimistically save user message to Firestore
    await persistEntry(currentEntry);

    // Call Gemini API via server route
    setIsAiGenerating(true);
    try {
      const response = await requestGeminiReflection(newMessages, selectedMode, entryTitle);
      
      const aiMsgId = `msg_ai_${Date.now()}`;
      const aiMessage: JournalMessage = {
        id: aiMsgId,
        role: 'model',
        content: response.text,
        timestamp: response.timestamp || new Date().toISOString(),
        modelUsed: response.modelUsed,
      };

      const finalMessages = [...newMessages, aiMessage];
      setMessages(finalMessages);

      const finalEntry: JournalEntry = {
        ...currentEntry,
        messages: finalMessages,
        updatedAt: new Date().toISOString(),
      };

      // 1. Persist the updated multi-turn reflection to user's entries collection
      await persistEntry(finalEntry);

      // 2. Persist interaction log for auditing under /users/{userId}/interactions/{interactionId}
      const interactionId = `int_${Date.now()}`;
      await logUserInteraction(
        user.uid,
        interactionId,
        currentId,
        textToSend.trim(),
        response.text,
        response.modelUsed
      );

    } catch (err: any) {
      console.error('Reflection Generation Error:', err);
      const friendlyError = err?.message || 'Could not generate reflection. Please try again.';
      setErrorMessage(friendlyError);
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleGenerateSummary = async () => {
    if (messages.length === 0 || isSummarizing || !user.uid) return;

    setIsSummarizing(true);
    try {
      const fullConversationText = messages
        .map((m) => `${m.role === 'user' ? 'Author' : 'Gemini'}: ${m.content}`)
        .join('\n\n');
      const result = await requestGeminiSummary(fullConversationText, entryTitle);
      setCurrentSummaryText(result.summary);
      setIsSummaryModalOpen(true);
    } catch (err: any) {
      console.error('Summary Error:', err);
      setErrorMessage('Failed to generate summary with Gemini. Please try again.');
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleAttachSummaryToEntry = async () => {
    if (!activeEntryId || !currentSummaryText || !user.uid) return;

    const current = entries.find((e) => e.id === activeEntryId);
    if (!current) return;

    const updatedEntry: JournalEntry = {
      ...current,
      summary: currentSummaryText,
      updatedAt: new Date().toISOString(),
    };

    await persistEntry(updatedEntry);
  };

  const handleDeleteEntry = async (id: string) => {
    if (!user.uid) return;
    try {
      await deleteJournalEntry(user.uid, id);
      if (activeEntryId === id) {
        const remaining = entries.filter((e) => e.id !== id);
        if (remaining.length > 0) {
          loadEntry(remaining[0]);
        } else {
          handleCreateNewEntry();
        }
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to delete entry.');
    }
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMessageId(id);
    setTimeout(() => setCopiedMessageId(null), 2000);
  };

  const handleUpdateSettings = (newSettings: Partial<UserSettings>) => {
    const updated = { ...settings, ...newSettings };
    setSettings(updated);
    if (newSettings.themePreference !== undefined) {
      setThemePreference(newSettings.themePreference);
    }
    if (newSettings.locationCaptureEnabled !== undefined) {
      setLocationCaptureEnabled(newSettings.locationCaptureEnabled);
    }
    if (newSettings.ambientSoundEnabled !== undefined) {
      setAmbientSoundEnabled(newSettings.ambientSoundEnabled);
      setIsSoundMuted(!newSettings.ambientSoundEnabled);
    }
    if (newSettings.ambientVolume !== undefined) {
      setAmbientVolume(newSettings.ambientVolume);
    }
    if (user.uid) {
      saveUserSettings(user.uid, updated);
    }
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] bg-transparent text-neutral-900 dark:text-neutral-100 overflow-hidden relative">
      {/* Dynamic Weather-Reactive Theme & Atmosphere Canvas */}
      <WeatherAtmosphere
        weather={entryWeather}
        location={entryLocation}
        isSoundMuted={isSoundMuted}
        soundVolume={settings.ambientVolume}
        onToggleMute={() => {
          const nextMuted = !isSoundMuted;
          setIsSoundMuted(nextMuted);
          handleUpdateSettings({ ambientSoundEnabled: !nextMuted });
        }}
        onRequestLocation={handleManualAtmosphereRequest}
        isLocationLoading={isLocationLoading}
      />

      {/* Left Sidebar */}
      <Sidebar
        entries={entries}
        selectedEntryId={activeEntryId}
        streak={streak}
        onSelectEntry={(id) => {
          const found = entries.find((e) => e.id === id);
          if (found) loadEntry(found);
        }}
        onNewEntry={handleCreateNewEntry}
        onDeleteEntry={handleDeleteEntry}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onOpenMoodTrends={() => setIsMoodTrendsOpen?.(true)}
      />

      {/* Main Chat & Reflection Workspace */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-transparent">
        {/* Workspace Toolbar / Header */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-neutral-200 dark:border-[#1a1a1a] bg-white/90 dark:bg-[#080808]/90 backdrop-blur-md flex flex-wrap items-center justify-between gap-2.5 z-10 transition-colors">
          {/* Left: Mobile Toggle, Editable Title & Location Chip */}
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <button
              onClick={() => setIsMobileSidebarOpen(true)}
              className="flex items-center justify-center w-8.5 h-8.5 rounded-lg text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#181818] md:hidden cursor-pointer transition-colors"
              title="Open Sidebar"
            >
              <Menu className="w-4.5 h-4.5" />
            </button>

            {/* Editable Title */}
            <input
              type="text"
              id="input-entry-title"
              value={entryTitle}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="Reflection Title..."
              className="text-base sm:text-lg font-editorial font-medium bg-transparent border-b border-transparent hover:border-neutral-300 dark:hover:border-[#2a2a2a] focus:border-amber-500 text-neutral-900 dark:text-neutral-100 focus:outline-none px-1.5 py-0.5 w-full max-w-sm transition-colors"
            />

            {/* Location / Weather Tag in Workspace Header */}
            {formatDisplayPlaceName(entryLocation) && (
              <div className="hidden lg:flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-sky-100/80 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/40 text-xs text-sky-800 dark:text-sky-200 group/loc">
                <MapPin className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="truncate max-w-[150px]" title={formatDisplayPlaceName(entryLocation)}>
                  {formatDisplayPlaceName(entryLocation)}
                </span>
                {entryWeather?.description && (
                  <span className="text-neutral-500 dark:text-neutral-400 font-mono text-[10px]">
                    • {entryWeather.description} {entryWeather.temperature ? `${entryWeather.temperature}°C` : ''}
                  </span>
                )}
                <button
                  onClick={handleRemoveLocationTag}
                  className="text-neutral-400 hover:text-rose-600 dark:text-neutral-500 dark:hover:text-rose-400 ml-0.5 transition-colors cursor-pointer"
                  title="Remove location tag from this entry"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          {/* Right: Mode Selector & Action Buttons Grouped */}
          <div className="flex items-center gap-2">
            {/* Mode Select Segmented Control */}
            <div className="flex items-center bg-neutral-100/90 dark:bg-[#0f0f0f] p-0.5 rounded-lg border border-neutral-200 dark:border-[#222222] text-xs">
              <button
                id="btn-mode-reflective"
                onClick={() => handleModeChange('reflective')}
                className={`flex items-center gap-1.5 h-7.5 px-2.5 sm:px-3 rounded-md transition-all cursor-pointer ${
                  selectedMode === 'reflective'
                    ? 'bg-amber-600 text-white font-medium shadow-xs border border-amber-500/30'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
                title="Reflective Companion: Validates, deepens understanding, and offers mindful perspectives"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reflective</span>
              </button>

              <button
                id="btn-mode-brainstorm"
                onClick={() => handleModeChange('brainstorm')}
                className={`flex items-center gap-1.5 h-7.5 px-2.5 sm:px-3 rounded-md transition-all cursor-pointer ${
                  selectedMode === 'brainstorm'
                    ? 'bg-sky-600 text-white font-medium shadow-xs border border-sky-500/30'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
                title="Creative Brainstorming: Generates actionable ideas, options, and structured frameworks"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Brainstorm</span>
              </button>

              <button
                id="btn-mode-socratic"
                onClick={() => handleModeChange('socratic')}
                className={`flex items-center gap-1.5 h-7.5 px-2.5 sm:px-3 rounded-md transition-all cursor-pointer ${
                  selectedMode === 'socratic'
                    ? 'bg-emerald-600 text-white font-medium shadow-xs border border-emerald-500/30'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
                title="Socratic Inquiry: Asks clarifying questions to expose assumptions"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Socratic</span>
              </button>
            </div>

            {/* Summarize AI Action Button */}
            <button
              id="btn-generate-summary"
              onClick={handleGenerateSummary}
              disabled={messages.length === 0 || isSummarizing}
              className="flex items-center gap-1.5 h-8.5 px-3 rounded-lg text-xs font-medium bg-neutral-100/90 hover:bg-neutral-200/80 dark:bg-[#121212] dark:hover:bg-[#1a1a1a] text-amber-800 dark:text-amber-300 border border-amber-500/30 hover:border-amber-500/50 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-xs active:scale-[0.98]"
              title="Generate a structured summary of insights and action items"
            >
              {isSummarizing ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <BrainCircuit className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              )}
              <span className="hidden md:inline">Summarize</span>
            </button>

            {/* Utility Group: Trends & Settings */}
            <div className="flex items-center gap-1 pl-1 border-l border-neutral-200 dark:border-[#222222]">
              {setIsMoodTrendsOpen && (
                <button
                  id="btn-open-mood-trends-workspace"
                  onClick={() => setIsMoodTrendsOpen(true)}
                  className="flex items-center justify-center w-8.5 h-8.5 rounded-lg text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-200 bg-amber-500/10 hover:bg-amber-500/20 dark:bg-[#16130e] dark:hover:bg-[#201b13] border border-amber-500/30 transition-all cursor-pointer shadow-xs active:scale-[0.98]"
                  title="View Mood & Sentiment Trend Charts"
                >
                  <Activity className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                id="btn-open-settings"
                onClick={() => setIsSettingsOpen(true)}
                className="flex items-center justify-center w-8.5 h-8.5 rounded-lg text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200 bg-neutral-100/90 hover:bg-neutral-200/80 dark:bg-[#121212] dark:hover:bg-[#1a1a1a] border border-neutral-200 dark:border-[#222222] transition-colors cursor-pointer active:scale-[0.98]"
                title="Atmosphere, Theme & Audio Settings"
              >
                <Sliders className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Error Alert Banner */}
        {errorMessage && (
          <div className="mx-4 sm:mx-6 mt-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200 text-xs sm:text-sm flex items-center justify-between gap-3 z-10">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => handleSendMessage()}
              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 rounded text-xs font-medium text-white transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 z-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeEntryId || 'empty-reflection'}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="w-full"
            >
              {messages.length === 0 ? (
                <div className="max-w-2xl mx-auto py-8 text-center space-y-6">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 dark:border-amber-500/25 flex items-center justify-center text-amber-600 dark:text-amber-400 mx-auto shadow-[0_0_20px_rgba(217,119,6,0.15)]">
                    <Sparkles className="w-6 h-6" />
                  </div>

                  <div className="space-y-2">
                    <h2 className="text-2xl font-editorial font-normal text-neutral-900 dark:text-neutral-100">
                      Begin your reflection
                    </h2>
                    <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md mx-auto font-light leading-relaxed">
                      Write freely. Gemini will listen, respond constructively in <span className="text-amber-600 dark:text-amber-400 font-medium">{selectedMode}</span> mode, and preserve your thoughts in your private Firestore database.
                    </p>

                    {formatDisplayPlaceName(entryLocation) && (
                      <div className="pt-2 flex items-center justify-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                        <MapPin className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span>Reflecting from <strong className="text-neutral-800 dark:text-neutral-200">{formatDisplayPlaceName(entryLocation)}</strong></span>
                        {entryWeather && <span>• {entryWeather.description} ({entryWeather.temperature}°C)</span>}
                      </div>
                    )}
                  </div>

                  {/* Starter Prompt Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left pt-2">
                    {PROMPT_STARTERS.map((starter, index) => (
                      <button
                        key={index}
                        id={`starter-prompt-${index}`}
                        onClick={() => {
                          setSelectedMode(starter.mode);
                          handleSendMessage(starter.text);
                        }}
                        className="p-3.5 rounded-xl bg-white/80 dark:bg-[#0a0a0a]/90 backdrop-blur-md border border-neutral-200 dark:border-[#1e1e1e] hover:border-amber-500/40 hover:bg-neutral-50 dark:hover:bg-[#121212] transition-all text-xs text-neutral-700 dark:text-neutral-300 flex flex-col justify-between gap-2.5 group shadow-xs cursor-pointer"
                      >
                        <span className="font-editorial text-sm font-normal text-neutral-800 dark:text-neutral-200 group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
                          "{starter.text}"
                        </span>
                        <div className="flex items-center justify-between text-[10px] text-neutral-500">
                          <span className="capitalize">{starter.mode} Mode</span>
                          <span className="text-amber-600 dark:text-amber-500 font-medium">Tap to start &rarr;</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto space-y-5">
                  {messages.map((message) => {
                    const isUser = message.role === 'user';

                    return (
                      <motion.div
                        key={message.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} group`}
                      >
                        {/* Role Header */}
                        <div className="flex items-center gap-2 mb-1 px-1 text-[11px] text-neutral-500">
                          {isUser ? (
                            <>
                              <span className="text-neutral-600 dark:text-neutral-400">You (Journal Entry)</span>
                              <span>&bull;</span>
                              <span>{new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                              <span className="font-medium text-amber-600 dark:text-amber-400">Gemini 3.6 Flash</span>
                              <span>&bull;</span>
                              <span>{new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </>
                          )}
                        </div>

                        {/* Message Bubble */}
                        <div
                          className={`
                            relative max-w-full sm:max-w-2xl rounded-2xl p-4 sm:p-5 text-sm leading-relaxed border
                            ${isUser
                              ? 'bg-amber-50/90 dark:bg-[#15120d]/95 backdrop-blur-md border-amber-200 dark:border-[#382713] text-neutral-900 dark:text-neutral-100 rounded-tr-xs shadow-xs dark:shadow-[0_2px_15px_rgba(0,0,0,0.3)]'
                              : 'bg-white/90 dark:bg-[#0d0d0d]/95 backdrop-blur-md border-neutral-200 dark:border-[#1e1e1e] text-neutral-800 dark:text-neutral-200 rounded-tl-xs shadow-xs dark:shadow-[0_2px_15px_rgba(0,0,0,0.3)]'}
                          `}
                        >
                          <div className="prose dark:prose-invert prose-stone max-w-none text-sm leading-relaxed space-y-2">
                            <Markdown>{message.content}</Markdown>
                          </div>

                          {/* Copy Message Floating Action */}
                          <button
                            onClick={() => handleCopyMessage(message.id, message.content)}
                            className="absolute top-2 right-2 p-1.5 rounded-md bg-neutral-100/90 dark:bg-[#1a1a1a]/80 hover:bg-neutral-200 dark:hover:bg-[#262626] text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                            title="Copy message text"
                          >
                            {copiedMessageId === message.id ? (
                              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}

                  {/* AI Loading Bubble */}
                  {isAiGenerating && (
                    <motion.div 
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex flex-col items-start space-y-1"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400 px-1">
                        <Sparkles className="w-3 h-3 animate-spin" />
                        <span>Gemini is reflecting...</span>
                      </div>
                      <div className="p-4 rounded-2xl rounded-tl-xs bg-white/90 dark:bg-[#0d0d0d]/90 backdrop-blur-md border border-neutral-200 dark:border-[#1e1e1e] flex items-center gap-2 text-neutral-600 dark:text-neutral-400 text-sm shadow-xs">
                        <div className="w-2 h-2 rounded-full bg-amber-500 animate-bounce" />
                        <div className="w-2 h-2 rounded-full bg-amber-500 animate-bounce [animation-delay:0.2s]" />
                        <div className="w-2 h-2 rounded-full bg-amber-500 animate-bounce [animation-delay:0.4s]" />
                        <span className="text-xs text-neutral-600 dark:text-neutral-400 ml-2">Crafting thoughtful response</span>
                      </div>
                    </motion.div>
                  )}

                  <div ref={messagesEndRef} />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Input Bar */}
        <div className="p-4 sm:p-6 border-t border-neutral-200 dark:border-[#1a1a1a] bg-white/85 dark:bg-[#080808]/85 backdrop-blur-md z-10 transition-colors">
          <div className="max-w-3xl mx-auto">
            {/* Speech Notice Toast */}
            {speechNotice && (
              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-2 px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-300 text-xs flex items-center justify-between"
              >
                <div className="flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span>{speechNotice}</span>
                </div>
                <button
                  onClick={() => setSpeechNotice(null)}
                  className="text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-200 ml-2 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}

            <div className={`relative rounded-2xl bg-white/95 dark:bg-[#0c0c0c]/90 border ${isRecordingVoice ? 'border-rose-500 ring-1 ring-rose-500/30' : 'border-neutral-200 dark:border-[#222222] focus-within:border-amber-500 focus-within:ring-1 focus-within:ring-amber-500/30'} transition-all shadow-md dark:shadow-[0_4px_25px_rgba(0,0,0,0.5)] overflow-hidden`}>
              <textarea
                ref={textareaRef}
                id="input-reflection-chat"
                value={inputPrompt}
                onChange={handleTextareaChange}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder={isRecordingVoice ? "Listening... Speak your reflection freely" : `Write your reflection in ${selectedMode} mode... (Shift+Enter for new line)`}
                rows={2}
                disabled={isAiGenerating}
                className="w-full bg-transparent text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 px-4 pt-3.5 pb-2 text-sm focus:outline-none resize-none max-h-48 leading-relaxed"
              />

              <div className="px-3 py-2 bg-neutral-50/90 dark:bg-[#080808]/90 border-t border-neutral-200 dark:border-[#1a1a1a] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {/* Voice-to-Text Microphone Button */}
                  <button
                    type="button"
                    id="btn-voice-recording"
                    onClick={handleToggleVoiceRecording}
                    disabled={isAiGenerating}
                    title={isRecordingVoice ? "Listening... Click to stop recording" : "Voice dictation (Web Speech API)"}
                    className={`
                      flex items-center gap-1.5 h-8.5 px-3 rounded-lg text-xs font-medium transition-all cursor-pointer active:scale-[0.98]
                      ${isRecordingVoice
                        ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-500/50 shadow-xs'
                        : 'bg-white hover:bg-neutral-100 dark:bg-[#141414] dark:hover:bg-[#1f1f1f] text-neutral-700 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white border border-neutral-200 dark:border-[#262626]'}
                      disabled:opacity-40 disabled:cursor-not-allowed
                    `}
                  >
                    {isRecordingVoice ? (
                      <>
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                        </span>
                        <Mic className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 animate-pulse" />
                        <span className="font-semibold text-rose-800 dark:text-rose-200">Listening...</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400 group-hover:text-amber-500" />
                        <span className="hidden sm:inline">Voice Dictate</span>
                      </>
                    )}
                  </button>

                  <span className="text-[11px] text-neutral-500 hidden md:inline">
                    Press <kbd className="px-1.5 py-0.5 bg-neutral-200 dark:bg-[#171717] border border-neutral-300 dark:border-[#262626] rounded text-[10px] text-neutral-700 dark:text-neutral-300">Enter</kbd> to reflect
                  </span>
                </div>

                <button
                  id="btn-send-reflection"
                  onClick={() => handleSendMessage()}
                  disabled={!inputPrompt.trim() || isAiGenerating}
                  className="flex items-center gap-1.5 h-8.5 px-4 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-medium text-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_0_15px_rgba(217,119,6,0.25)] border border-amber-500/30 cursor-pointer active:scale-[0.98] shrink-0"
                >
                  {isAiGenerating ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>Reflect</span>
                </button>
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[11px] text-neutral-500 px-1">
              <span>All reflections strictly isolated under your Firestore profile</span>
              <span className="hidden sm:inline">Model Fallback: gemini-3.6-flash &rarr; gemini-3.1-flash-lite</span>
            </div>
          </div>
        </div>
      </div>

      {/* Summary Modal */}
      <SummaryModal
        isOpen={isSummaryModalOpen}
        onClose={() => setIsSummaryModalOpen(false)}
        summaryText={currentSummaryText}
        entryTitle={entryTitle}
        onSaveToEntry={handleAttachSummaryToEntry}
      />

      {/* Entry History Modal */}
      <EntryHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        entries={entries}
        onSelectEntry={(id) => {
          const found = entries.find((e) => e.id === id);
          if (found) loadEntry(found);
        }}
        onDeleteEntry={handleDeleteEntry}
        onNewEntry={handleCreateNewEntry}
      />

      {/* Atmosphere, Theme & Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
      />

      {/* Mood & Sentiment Trends Visualization (Recharts) */}
      <MoodTrendVisualization
        isOpen={!!isMoodTrendsOpen}
        onClose={() => setIsMoodTrendsOpen?.(false)}
        entries={entries}
        onSelectEntry={(id) => {
          const found = entries.find((e) => e.id === id);
          if (found) loadEntry(found);
        }}
      />
    </div>
  );
};
