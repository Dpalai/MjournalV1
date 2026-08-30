/**
 * Astronomical Moon Phase Calculation Service
 * Accurately computes current moon phase, illumination percentage, age, and cycle details
 * using standard trigonometric celestial mechanics based on synodic lunar periods.
 */

export type MoonPhaseName =
  | 'New Moon'
  | 'Waxing Crescent'
  | 'First Quarter'
  | 'Waxing Gibbous'
  | 'Full Moon'
  | 'Waning Gibbous'
  | 'Last Quarter'
  | 'Waning Crescent';

export interface MoonPhaseInfo {
  phase: number; // 0.0 (New) -> 0.5 (Full) -> 1.0 (New)
  name: MoonPhaseName;
  emoji: string;
  illumination: number; // 0 to 100 percentage
  ageDays: number; // 0 to ~29.53 days
  isWaxing: boolean;
  phaseAngle: number; // 0 to 360 degrees
}

// Synodic lunar month in days
const SYNODIC_MONTH_DAYS = 29.53058867;
const SYNODIC_MONTH_MS = SYNODIC_MONTH_DAYS * 24 * 60 * 60 * 1000;

// Known reference New Moon epoch: January 6, 2000, 18:14 UTC (JD 2451549.25972)
const REFERENCE_NEW_MOON_UTC = Date.UTC(2000, 0, 6, 18, 14, 0);

/**
 * Calculates current lunar phase properties for any given date.
 */
export function calculateMoonPhase(dateInput: Date | string | number = new Date()): MoonPhaseInfo {
  const d = typeof dateInput === 'string' || typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
  const time = isNaN(d.getTime()) ? Date.now() : d.getTime();

  // Elapsed time since reference new moon
  const diffMs = time - REFERENCE_NEW_MOON_UTC;
  
  // Phase normalized to [0.0, 1.0)
  let phase = (diffMs % SYNODIC_MONTH_MS) / SYNODIC_MONTH_MS;
  if (phase < 0) {
    phase += 1.0;
  }

  const ageDays = Math.round(phase * SYNODIC_MONTH_DAYS * 10) / 10;
  const phaseAngle = phase * 360;

  // Illumination percentage: 0% at New Moon, 100% at Full Moon
  const illumination = Math.round(((1 - Math.cos(phase * 2 * Math.PI)) / 2) * 100);
  const isWaxing = phase < 0.5;

  let name: MoonPhaseName;
  let emoji: string;

  // Phase classification boundaries
  if (phase < 0.03 || phase >= 0.97) {
    name = 'New Moon';
    emoji = '🌑';
  } else if (phase >= 0.03 && phase < 0.22) {
    name = 'Waxing Crescent';
    emoji = '🌒';
  } else if (phase >= 0.22 && phase < 0.28) {
    name = 'First Quarter';
    emoji = '🌓';
  } else if (phase >= 0.28 && phase < 0.47) {
    name = 'Waxing Gibbous';
    emoji = '🌔';
  } else if (phase >= 0.47 && phase < 0.53) {
    name = 'Full Moon';
    emoji = '🌕';
  } else if (phase >= 0.53 && phase < 0.72) {
    name = 'Waning Gibbous';
    emoji = '🌖';
  } else if (phase >= 0.72 && phase < 0.78) {
    name = 'Last Quarter';
    emoji = '🌗';
  } else {
    name = 'Waning Crescent';
    emoji = '🌘';
  }

  return {
    phase,
    name,
    emoji,
    illumination,
    ageDays,
    isWaxing,
    phaseAngle,
  };
}

/**
 * Calculates solar position & determines if it is night at given coordinates and time.
 * Falls back cleanly to local clock hours (before 6 AM or after 7:30 PM).
 */
export function isNightTime(
  isDayFromApi?: boolean | null,
  latitude?: number | null,
  longitude?: number | null,
  dateInput: Date = new Date()
): boolean {
  // 1. Direct API override if provided
  if (typeof isDayFromApi === 'boolean') {
    return !isDayFromApi;
  }

  const d = dateInput;

  // 2. Trigonometric Solar Declination & Zenith calculation if coordinates exist
  if (typeof latitude === 'number' && typeof longitude === 'number' && !isNaN(latitude) && !isNaN(longitude)) {
    try {
      const dayOfYear = getDayOfYear(d);
      // Fractional year in radians
      const gamma = (2 * Math.PI / 365) * (dayOfYear - 1 + (d.getUTCHours() - 12) / 24);
      
      // Equation of time in minutes
      const eqtime = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma)
        - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
      
      // Solar declination angle in radians
      const decl = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma)
        - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma)
        - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);

      // Solar time offset in minutes
      const timeOffset = eqtime + 4 * longitude;
      const trueSolarTime = d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 + timeOffset;
      const hourAngle = (trueSolarTime / 4) - 180; // in degrees
      const hourAngleRad = (hourAngle * Math.PI) / 180;

      const latRad = (latitude * Math.PI) / 180;

      // Solar zenith angle cosine
      const cosZenith = Math.sin(latRad) * Math.sin(decl) + Math.cos(latRad) * Math.cos(decl) * Math.cos(hourAngleRad);
      const zenith = Math.acos(Math.max(-1, Math.min(1, cosZenith))) * (180 / Math.PI);

      // Civil twilight threshold is 96° (official sunset is 90.833°)
      return zenith > 92.0;
    } catch {
      // Fallback on math exception
    }
  }

  // 3. Robust local time fallback: Night is between 19:30 (7:30 PM) and 06:00 (6:00 AM)
  const localHour = d.getHours() + d.getMinutes() / 60;
  return localHour < 6.0 || localHour >= 19.5;
}

function getDayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  const oneDay = 1000 * 60 * 60 * 24;
  return Math.floor(diff / oneDay);
}
