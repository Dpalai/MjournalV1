import { EntryLocation } from '../types';

const SETTINGS_KEY_LOCATION = 'gemini_journal_location_enabled';
const SETTINGS_KEY_SOUND = 'gemini_journal_sound_enabled';
const SETTINGS_KEY_VOLUME = 'gemini_journal_ambient_volume';

export function isLocationCaptureEnabled(): boolean {
  try {
    const val = localStorage.getItem(SETTINGS_KEY_LOCATION);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setLocationCaptureEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SETTINGS_KEY_LOCATION, String(enabled));
  } catch (e) {
    console.error('Failed to write location setting:', e);
  }
}

export function isAmbientSoundEnabled(): boolean {
  try {
    const val = localStorage.getItem(SETTINGS_KEY_SOUND);
    // Explicit security/UX directive: Default to false (muted) on initial load
    return val === 'true';
  } catch {
    return false;
  }
}

export function setAmbientSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SETTINGS_KEY_SOUND, String(enabled));
  } catch (e) {
    console.error('Failed to write sound setting:', e);
  }
}

export function getAmbientVolume(): number {
  try {
    const val = localStorage.getItem(SETTINGS_KEY_VOLUME);
    return val ? parseFloat(val) : 0.55;
  } catch {
    return 0.55;
  }
}

export function setAmbientVolume(vol: number): void {
  try {
    localStorage.setItem(SETTINGS_KEY_VOLUME, String(vol));
  } catch (e) {
    console.error('Failed to write volume setting:', e);
  }
}

/**
 * Format human-readable place name for UI display.
 * Strictly prevents displaying raw coordinates in user interfaces.
 */
export function formatDisplayPlaceName(location?: EntryLocation | null): string {
  if (!location) return '';
  const raw = location.placeName || '';
  
  // If raw contains coordinates patterns like degree symbols or numbers separated by commas
  if (raw.includes('°') || /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(raw.trim())) {
    if (location.city && !location.city.includes('°')) {
      return location.country ? `${location.city}, ${location.country}` : location.city;
    }
    return 'Local Sanctuary';
  }

  return raw || location.city || 'Local Sanctuary';
}

/**
 * Acquire coordinates from browser with robust timeout and graceful rejection.
 */
export async function getBrowserCoordinates(): Promise<{ latitude: number; longitude: number } | null> {
  if (!isLocationCaptureEnabled()) {
    return null;
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    console.info('Geolocation is not supported by this browser/environment.');
    return null;
  }

  return new Promise((resolve) => {
    const timeoutId = setTimeout(() => {
      console.warn('Geolocation request timed out, continuing gracefully.');
      resolve(null);
    }, 6000);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        clearTimeout(timeoutId);
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        clearTimeout(timeoutId);
        // User denied or position unavailable - NEVER block journaling
        console.info('Geolocation permission not granted or unavailable:', error.message);
        resolve(null);
      },
      {
        enableHighAccuracy: false,
        timeout: 5000,
        maximumAge: 300000, // 5 minute cache
      }
    );
  });
}

/**
 * Reverse geocode latitude and longitude to a human-readable location tag
 * Calls the secure server endpoint proxying the Google Maps Geocoding API
 */
export async function reverseGeocode(lat: number, lng: number): Promise<EntryLocation> {
  try {
    const res = await fetch(`/api/maps/geocode?lat=${lat}&lng=${lng}`);
    if (!res.ok) throw new Error('Geocoding response failed');
    const data = await res.json();

    const resolvedPlaceName = data.placeName && !data.placeName.includes('°') 
      ? data.placeName 
      : data.city || 'Local Sanctuary';

    return {
      latitude: lat,
      longitude: lng,
      placeName: resolvedPlaceName,
      city: data.city || resolvedPlaceName,
      country: data.country || '',
    };
  } catch (err) {
    console.warn('Geocoding error, using friendly place fallback:', err);
    return {
      latitude: lat,
      longitude: lng,
      placeName: 'Local Sanctuary',
      city: 'Local Sanctuary',
    };
  }
}

/**
 * Generates the thumbnail URL for the Google Maps Static API via server proxy
 */
export function getStaticMapUrl(lat: number, lng: number): string {
  return `/api/maps/static-thumbnail?lat=${lat}&lng=${lng}`;
}
