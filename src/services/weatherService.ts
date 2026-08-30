import { EntryWeather, WeatherCondition } from '../types';
import { calculateMoonPhase } from './moonPhaseService';

/**
 * Maps WMO weather code to our simplified WeatherCondition type and human label
 */
export function mapWeatherCodeToCondition(code: number, isDay: boolean = true): {
  condition: WeatherCondition;
  description: string;
  emoji: string;
} {
  switch (code) {
    case 0:
      return {
        condition: 'clear',
        description: isDay ? 'Clear Sky' : 'Clear Night',
        emoji: isDay ? '☀️' : '🌙',
      };
    case 1:
    case 2:
      return {
        condition: 'clear',
        description: isDay ? 'Mainly Sunny' : 'Partly Clear',
        emoji: isDay ? '🌤️' : '✨',
      };
    case 3:
      return {
        condition: 'clouds',
        description: 'Overcast & Cloudy',
        emoji: '☁️',
      };
    case 45:
    case 48:
      return {
        condition: 'fog',
        description: 'Misty & Foggy',
        emoji: '🌫️',
      };
    case 51:
    case 53:
    case 55:
    case 56:
    case 57:
      return {
        condition: 'rain',
        description: 'Gentle Drizzle',
        emoji: '🌦️',
      };
    case 61:
    case 63:
    case 65:
    case 66:
    case 67:
    case 80:
    case 81:
    case 82:
      return {
        condition: 'rain',
        description: 'Raining',
        emoji: '🌧️',
      };
    case 71:
    case 73:
    case 75:
    case 77:
    case 85:
    case 86:
      return {
        condition: 'snow',
        description: 'Snowing',
        emoji: '❄️',
      };
    case 95:
    case 96:
    case 99:
      return {
        condition: 'storm',
        description: 'Thunderstorm',
        emoji: '⛈️',
      };
    default:
      return {
        condition: 'default',
        description: 'Pleasant Weather',
        emoji: '🌤️',
      };
  }
}

/**
 * Fetch real-time weather from Open-Meteo API (No API key required)
 */
export async function fetchCurrentWeather(lat: number, lng: number): Promise<EntryWeather | null> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&current=temperature_2m,weather_code,is_day`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Open-Meteo API error: ${response.status}`);
    }

    const data = await response.json();
    const current = data.current;
    if (!current) return null;

    const weatherCode = current.weather_code ?? 0;
    const isDay = current.is_day === 1;
    const temperature = Math.round(current.temperature_2m);
    const { condition, description } = mapWeatherCodeToCondition(weatherCode, isDay);
    const moon = calculateMoonPhase(new Date());

    return {
      condition,
      temperature,
      weatherCode,
      description,
      isDay,
      moonPhaseName: moon.name,
      moonEmoji: moon.emoji,
      moonIllumination: moon.illumination,
    };
  } catch (error) {
    console.warn('Unable to fetch weather from Open-Meteo:', error);
    return null;
  }
}
