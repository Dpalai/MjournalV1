export type ReflectionMode = 'reflective' | 'brainstorm' | 'socratic';

export type WeatherCondition = 'clear' | 'rain' | 'snow' | 'clouds' | 'fog' | 'storm' | 'default';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export interface EntryLocation {
  latitude: number;
  longitude: number;
  placeName?: string;
  city?: string;
  country?: string;
}

export interface EntryWeather {
  condition: WeatherCondition;
  temperature?: number;
  weatherCode?: number;
  description: string;
  isDay?: boolean;
}

export interface JournalMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: string;
  modelUsed?: string;
}

export interface JournalEntry {
  id: string;
  userId: string;
  title: string;
  initialPrompt?: string;
  mode: ReflectionMode;
  messages: JournalMessage[];
  summary?: string;
  tags?: string[];
  isPinned?: boolean;
  location?: EntryLocation | null;
  weather?: EntryWeather | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export interface SaveStatus {
  state: 'idle' | 'saving' | 'saved' | 'error';
  lastSavedAt?: string;
  errorMessage?: string;
}

export interface UserSettings {
  themePreference: ThemePreference;
  locationCaptureEnabled: boolean;
  ambientSoundEnabled: boolean;
  ambientVolume: number;
}
