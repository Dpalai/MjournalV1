import React, { useEffect, useRef } from 'react';
import { Volume2, VolumeX, MapPin, Sparkles, CloudRain, Sun, Cloud, Snowflake, CloudFog, Zap } from 'lucide-react';
import { EntryLocation, EntryWeather, WeatherCondition } from '../types';
import { AmbientSound } from '../services/ambientAudioService';
import { formatDisplayPlaceName } from '../services/locationService';
import { useTheme } from '../context/ThemeContext';

interface WeatherAtmosphereProps {
  weather: EntryWeather | null;
  location: EntryLocation | null;
  isSoundMuted: boolean;
  soundVolume: number;
  onToggleMute: () => void;
  onRequestLocation: () => void;
  isLocationLoading: boolean;
}

/**
 * Robust normalizer for weather condition strings
 */
export function normalizeWeatherCondition(raw?: string | null): WeatherCondition {
  if (!raw) return 'default';
  const val = String(raw).toLowerCase().trim();

  if (val.includes('storm') || val.includes('thunder') || val.includes('lightning') || val.includes('squall')) {
    return 'storm';
  }
  if (val.includes('snow') || val.includes('blizzard') || val.includes('flurry') || val.includes('sleet') || val.includes('ice') || val.includes('hail')) {
    return 'snow';
  }
  if (val.includes('rain') || val.includes('drizzle') || val.includes('shower') || val.includes('precipitation')) {
    return 'rain';
  }
  if (val.includes('fog') || val.includes('mist') || val.includes('haze') || val.includes('smoke')) {
    return 'fog';
  }
  if (val.includes('cloud') || val.includes('overcast') || val.includes('gloomy') || val.includes('partly')) {
    return 'clouds';
  }
  if (val.includes('clear') || val.includes('sun') || val.includes('fair') || val.includes('bright')) {
    return 'clear';
  }

  if (['clear', 'clouds', 'rain', 'snow', 'storm', 'fog', 'default'].includes(val)) {
    return val as WeatherCondition;
  }

  return 'default';
}

export const WeatherAtmosphere: React.FC<WeatherAtmosphereProps> = ({
  weather,
  location,
  isSoundMuted,
  soundVolume,
  onToggleMute,
  onRequestLocation,
  isLocationLoading,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const condition: WeatherCondition = normalizeWeatherCondition(weather?.condition);
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === 'light';

  // 1. Handle condition-based ambient soundscape loading
  useEffect(() => {
    try {
      AmbientSound.play(condition, soundVolume, isSoundMuted);
    } catch (err) {
      console.warn('[WeatherAtmosphere] Audio initialization warning:', err);
    }
  }, [condition]);

  // 2. Dynamically sync volume changes without restarting audio playback
  useEffect(() => {
    AmbientSound.setVolume(soundVolume);
  }, [soundVolume]);

  // 3. Dynamically sync mute toggle without restarting audio playback
  useEffect(() => {
    AmbientSound.setMuted(isSoundMuted);
  }, [isSoundMuted]);

  // 4. Teardown audio only when the component truly unmounts (e.g., user logs out)
  useEffect(() => {
    return () => {
      AmbientSound.stop();
    };
  }, []);

  // Full-canvas animated weather atmosphere engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = 0;
    let height = 0;

    const updateDimensions = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth || document.documentElement.clientWidth || 1200;
      height = canvas.height = window.innerHeight || document.documentElement.clientHeight || 800;
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);

    // --- Particle and Entity Structures ---
    interface RainDrop {
      x: number;
      y: number;
      vy: number;
      vx: number;
      length: number;
      thickness: number;
      alpha: number;
    }

    interface Splash {
      x: number;
      y: number;
      radius: number;
      maxRadius: number;
      alpha: number;
    }

    interface CloudPuff {
      x: number;
      y: number;
      radiusX: number;
      radiusY: number;
      speed: number;
      alpha: number;
    }

    interface SunMote {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      alpha: number;
      pulse: number;
    }

    interface SnowFlake {
      x: number;
      y: number;
      radius: number;
      vy: number;
      swayOffset: number;
      swaySpeed: number;
      alpha: number;
    }

    interface DefaultMote {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      alpha: number;
      pulse: number;
      color: string;
    }

    interface LightningStrike {
      branches: { x1: number; y1: number; x2: number; y2: number }[];
      alpha: number;
      flashAlpha: number;
    }

    // Initialize systems
    const raindrops: RainDrop[] = [];
    const splashes: Splash[] = [];
    const clouds: CloudPuff[] = [];
    const sunMotes: SunMote[] = [];
    const snowflakes: SnowFlake[] = [];
    const defaultMotes: DefaultMote[] = [];
    let activeLightning: LightningStrike | null = null;
    let nextLightningTime = Date.now() + 3000 + Math.random() * 4000;
    let rayAngle = 0;

    // 1. Populate Rain (110 high-visibility drops)
    for (let i = 0; i < 110; i++) {
      raindrops.push({
        x: Math.random() * (width || 1200),
        y: Math.random() * (height || 800),
        vx: -1.2 + Math.random() * 0.4,
        vy: 14 + Math.random() * 12,
        length: 18 + Math.random() * 26,
        thickness: 1.5 + Math.random() * 1.5,
        alpha: 0.35 + Math.random() * 0.45,
      });
    }

    // 2. Populate Clouds (10 soft drifting billowing layers)
    for (let i = 0; i < 10; i++) {
      clouds.push({
        x: Math.random() * ((width || 1200) + 400) - 200,
        y: Math.random() * ((height || 800) * 0.65),
        radiusX: 200 + Math.random() * 260,
        radiusY: 90 + Math.random() * 140,
        speed: 0.2 + Math.random() * 0.3,
        alpha: 0.12 + Math.random() * 0.16,
      });
    }

    // 3. Populate Sun Motes (45 golden floating motes)
    for (let i = 0; i < 45; i++) {
      sunMotes.push({
        x: Math.random() * (width || 1200),
        y: Math.random() * (height || 800),
        vx: -0.25 + Math.random() * 0.5,
        vy: -0.35 - Math.random() * 0.5,
        size: 1.5 + Math.random() * 3.2,
        alpha: 0.25 + Math.random() * 0.45,
        pulse: Math.random() * Math.PI * 2,
      });
    }

    // 4. Populate Snowflakes (95 crisp swaying flakes)
    for (let i = 0; i < 95; i++) {
      snowflakes.push({
        x: Math.random() * (width || 1200),
        y: Math.random() * (height || 800),
        radius: 1.5 + Math.random() * 3.5,
        vy: 0.9 + Math.random() * 1.8,
        swayOffset: Math.random() * Math.PI * 2,
        swaySpeed: 0.015 + Math.random() * 0.025,
        alpha: 0.35 + Math.random() * 0.5,
      });
    }

    // 5. Populate Default / Ambient Motes (35 serene glowing motes)
    for (let i = 0; i < 35; i++) {
      defaultMotes.push({
        x: Math.random() * (width || 1200),
        y: Math.random() * (height || 800),
        vx: -0.2 + Math.random() * 0.4,
        vy: -0.25 - Math.random() * 0.35,
        size: 1.2 + Math.random() * 2.6,
        alpha: 0.15 + Math.random() * 0.35,
        pulse: Math.random() * Math.PI * 2,
        color: isLight 
          ? (i % 2 === 0 ? '180, 83, 9' : '217, 119, 6') 
          : (i % 2 === 0 ? '245, 158, 11' : '217, 119, 6'),
      });
    }

    // Helper: Create fractal lightning branches
    const generateLightning = (startX: number, startY: number): LightningStrike => {
      const branches: { x1: number; y1: number; x2: number; y2: number }[] = [];
      let curX = startX;
      let curY = startY;

      while (curY < height * 0.8) {
        const nextX = curX + (Math.random() * 80 - 40);
        const nextY = curY + Math.random() * 35 + 15;
        branches.push({ x1: curX, y1: curY, x2: nextX, y2: nextY });

        // Branching fork
        if (Math.random() > 0.6) {
          const forkX = nextX + (Math.random() * 70 - 35);
          const forkY = nextY + Math.random() * 30 + 10;
          branches.push({ x1: curX, y1: curY, x2: forkX, y2: forkY });
        }

        curX = nextX;
        curY = nextY;
      }

      return {
        branches,
        alpha: 1.0,
        flashAlpha: 0.8,
      };
    };

    // ==============================================
    // MAIN CANVAS RENDER ANIMATION LOOP
    // ==============================================
    const render = () => {
      try {
        ctx.clearRect(0, 0, width, height);

        // ==========================================
        // 1. RAIN SCENE
        // ==========================================
        if (condition === 'rain') {
          // Render rain drops
          for (let i = 0; i < raindrops.length; i++) {
            const drop = raindrops[i];
            drop.x += drop.vx;
            drop.y += drop.vy;

            // When hitting bottom or ground area, spawn subtle ripples
            if (drop.y > height - 30) {
              if (Math.random() > 0.7) {
                splashes.push({
                  x: drop.x,
                  y: height - Math.random() * 20,
                  radius: 1,
                  maxRadius: 4 + Math.random() * 6,
                  alpha: isLight ? 0.35 : 0.45,
                });
              }
              drop.y = -drop.length - 10;
              drop.x = Math.random() * (width + 100);
            }

            ctx.beginPath();
            ctx.moveTo(drop.x, drop.y);
            ctx.lineTo(drop.x + drop.vx * 2, drop.y + drop.length);
            ctx.strokeStyle = isLight 
              ? `rgba(28, 78, 138, ${drop.alpha * 0.75})` 
              : `rgba(186, 230, 253, ${drop.alpha})`;
            ctx.lineWidth = drop.thickness;
            ctx.lineCap = 'round';
            ctx.stroke();
          }

          // Render ripples/splashes
          for (let i = splashes.length - 1; i >= 0; i--) {
            const s = splashes[i];
            s.radius += 0.4;
            s.alpha -= 0.02;

            if (s.alpha <= 0 || s.radius >= s.maxRadius) {
              splashes.splice(i, 1);
              continue;
            }

            ctx.beginPath();
            ctx.ellipse(s.x, s.y, s.radius * 2, s.radius * 0.7, 0, 0, Math.PI * 2);
            ctx.strokeStyle = isLight 
              ? `rgba(37, 99, 235, ${s.alpha * 0.6})` 
              : `rgba(147, 197, 253, ${s.alpha})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }

        // ==========================================
        // 2. CLOUDY / OVERCAST / FOG SCENE
        // ==========================================
        else if (condition === 'clouds' || condition === 'fog') {
          for (let i = 0; i < clouds.length; i++) {
            const c = clouds[i];
            c.x += c.speed;
            if (c.x - c.radiusX > width) {
              c.x = -c.radiusX - 100;
              c.y = Math.random() * (height * 0.6);
            }

            const cloudGrad = ctx.createRadialGradient(
              c.x, c.y, c.radiusX * 0.1,
              c.x, c.y, c.radiusX
            );
            const cloudColor = isLight 
              ? (condition === 'fog' ? '148, 163, 184' : '160, 174, 192')
              : (condition === 'fog' ? '148, 163, 184' : '100, 116, 139');

            cloudGrad.addColorStop(0, `rgba(${cloudColor}, ${c.alpha * (isLight ? 1.4 : 1)})`);
            cloudGrad.addColorStop(0.6, `rgba(${cloudColor}, ${c.alpha * 0.5})`);
            cloudGrad.addColorStop(1, `rgba(${cloudColor}, 0)`);

            ctx.fillStyle = cloudGrad;
            ctx.beginPath();
            ctx.ellipse(c.x, c.y, c.radiusX, c.radiusY, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // ==========================================
        // 3. SUNNY / CLEAR SCENE
        // ==========================================
        else if (condition === 'clear') {
          rayAngle += 0.0015;

          // Ambient warm sunlight rays from top right
          const sunCenterX = width * 0.85;
          const sunCenterY = -50;
          const rayGrad = ctx.createRadialGradient(
            sunCenterX, sunCenterY, 50,
            sunCenterX, sunCenterY, width * 0.9
          );
          
          if (isLight) {
            rayGrad.addColorStop(0, 'rgba(245, 158, 11, 0.15)');
            rayGrad.addColorStop(0.4, 'rgba(251, 191, 36, 0.08)');
            rayGrad.addColorStop(1, 'rgba(254, 243, 199, 0)');
          } else {
            rayGrad.addColorStop(0, 'rgba(245, 158, 11, 0.12)');
            rayGrad.addColorStop(0.5, 'rgba(217, 119, 6, 0.04)');
            rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          }

          ctx.fillStyle = rayGrad;
          ctx.fillRect(0, 0, width, height);

          // Render floating sunlit golden particles
          for (let i = 0; i < sunMotes.length; i++) {
            const m = sunMotes[i];
            m.x += m.vx;
            m.y += m.vy;
            m.pulse += 0.02;

            if (m.y < -10) {
              m.y = height + 10;
              m.x = Math.random() * width;
            }
            if (m.x < -10) m.x = width + 10;
            if (m.x > width + 10) m.x = -10;

            const currentAlpha = m.alpha * (0.6 + 0.4 * Math.sin(m.pulse));
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
            ctx.fillStyle = isLight 
              ? `rgba(180, 83, 9, ${currentAlpha * 0.8})` 
              : `rgba(251, 191, 36, ${currentAlpha})`;
            ctx.shadowColor = isLight ? '#b45309' : '#f59e0b';
            ctx.shadowBlur = isLight ? 4 : 8;
            ctx.fill();
            ctx.shadowBlur = 0;
          }
        }

        // ==========================================
        // 4. SNOW SCENE
        // ==========================================
        else if (condition === 'snow') {
          for (let i = 0; i < snowflakes.length; i++) {
            const flake = snowflakes[i];
            flake.swayOffset += flake.swaySpeed;
            flake.x += Math.sin(flake.swayOffset) * 0.8;
            flake.y += flake.vy;

            if (flake.y > height + 10) {
              flake.y = -10;
              flake.x = Math.random() * width;
            }

            ctx.beginPath();
            ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
            
            if (isLight) {
              // Soft frosty halo + crisp core for great visibility on light background
              ctx.fillStyle = `rgba(71, 85, 105, ${flake.alpha * 0.35})`;
              ctx.shadowColor = '#64748b';
              ctx.shadowBlur = 3;
              ctx.fill();
              
              ctx.beginPath();
              ctx.arc(flake.x, flake.y, flake.radius * 0.7, 0, Math.PI * 2);
              ctx.fillStyle = `rgba(255, 255, 255, ${flake.alpha * 0.95})`;
              ctx.fill();
            } else {
              ctx.fillStyle = `rgba(240, 246, 255, ${flake.alpha})`;
              ctx.shadowColor = '#93c5fd';
              ctx.shadowBlur = 6;
              ctx.fill();
            }
            ctx.shadowBlur = 0;
          }
        }

        // ==========================================
        // 5. THUNDERSTORM SCENE
        // ==========================================
        else if (condition === 'storm') {
          // Heavy rain streaks
          for (let i = 0; i < raindrops.length; i++) {
            const drop = raindrops[i];
            drop.x += drop.vx * 1.8;
            drop.y += drop.vy * 1.3;

            if (drop.y > height) {
              drop.y = -drop.length - 10;
              drop.x = Math.random() * (width + 200);
            }

            ctx.beginPath();
            ctx.moveTo(drop.x, drop.y);
            ctx.lineTo(drop.x + drop.vx * 3, drop.y + drop.length);
            ctx.strokeStyle = isLight 
              ? `rgba(30, 41, 59, ${drop.alpha * 0.85})` 
              : `rgba(199, 210, 254, ${drop.alpha})`;
            ctx.lineWidth = drop.thickness * 1.2;
            ctx.stroke();
          }

          // Trigger lightning flash
          const now = Date.now();
          if (!activeLightning && now > nextLightningTime) {
            const startX = width * 0.2 + Math.random() * (width * 0.6);
            activeLightning = generateLightning(startX, 0);
            nextLightningTime = now + 4000 + Math.random() * 6000;
          }

          if (activeLightning) {
            // Sky flash wash
            ctx.fillStyle = isLight 
              ? `rgba(165, 180, 252, ${activeLightning.flashAlpha * 0.45})` 
              : `rgba(255, 255, 255, ${activeLightning.flashAlpha * 0.35})`;
            ctx.fillRect(0, 0, width, height);
            activeLightning.flashAlpha -= 0.05;

            // Draw lightning bolt
            ctx.beginPath();
            for (const seg of activeLightning.branches) {
              ctx.moveTo(seg.x1, seg.y1);
              ctx.lineTo(seg.x2, seg.y2);
            }
            ctx.strokeStyle = isLight 
              ? `rgba(67, 56, 202, ${activeLightning.alpha})` 
              : `rgba(255, 255, 255, ${activeLightning.alpha})`;
            ctx.lineWidth = 2.5;
            ctx.shadowColor = isLight ? '#4f46e5' : '#818cf8';
            ctx.shadowBlur = 12;
            ctx.stroke();
            ctx.shadowBlur = 0;

            activeLightning.alpha -= 0.07;
            if (activeLightning.alpha <= 0) {
              activeLightning = null;
            }
          }
        }

        // ==========================================
        // 6. DEFAULT / SERENE AMBIENT THEME
        // ==========================================
        else {
          for (let i = 0; i < defaultMotes.length; i++) {
            const m = defaultMotes[i];
            m.x += m.vx;
            m.y += m.vy;
            m.pulse += 0.03;

            if (m.y < -10) {
              m.y = height + 10;
              m.x = Math.random() * width;
            }
            if (m.x < -10) m.x = width + 10;
            if (m.x > width + 10) m.x = -10;

            const currentAlpha = m.alpha * (0.6 + 0.4 * Math.sin(m.pulse));
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
            ctx.fillStyle = isLight 
              ? `rgba(${m.color}, ${currentAlpha * 0.75})` 
              : `rgba(${m.color}, ${currentAlpha})`;
            ctx.shadowColor = isLight ? '#b45309' : '#d97706';
            ctx.shadowBlur = isLight ? 3 : 6;
            ctx.fill();
            ctx.shadowBlur = 0;
          }
        }

        animationFrameId = requestAnimationFrame(render);
      } catch (loopError) {
        console.error('[WeatherAtmosphere] Render frame error:', loopError);
      }
    };

    render();

    return () => {
      window.removeEventListener('resize', updateDimensions);
      cancelAnimationFrame(animationFrameId);
      if (canvas && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
  }, [condition, isLight]);

  // Full-app background gradient mapping based on real weather & theme
  const getThemeBackgroundStyles = () => {
    if (isLight) {
      switch (condition) {
        case 'rain':
          return 'bg-gradient-to-b from-[#edf2f7] via-[#e2ebf3] to-[#d4e1ed]';
        case 'storm':
          return 'bg-gradient-to-b from-[#e8e6f0] via-[#dcd8ea] to-[#cec9e2]';
        case 'snow':
          return 'bg-gradient-to-b from-[#f1f6fa] via-[#e4edf6] to-[#d5e3ef]';
        case 'clear':
          return 'bg-gradient-to-b from-[#fdfbf6] via-[#f9f2e4] to-[#f2e6d4]';
        case 'fog':
        case 'clouds':
          return 'bg-gradient-to-b from-[#f2f4f7] via-[#e6e9ee] to-[#d8dce3]';
        default:
          return 'bg-gradient-to-b from-[#faf8f5] via-[#f3eee7] to-[#e9e3d8]';
      }
    }

    switch (condition) {
      case 'rain':
        return 'bg-gradient-to-b from-[#080f19] via-[#050a12] to-[#03060a]';
      case 'storm':
        return 'bg-gradient-to-b from-[#090814] via-[#05040d] to-[#030208]';
      case 'snow':
        return 'bg-gradient-to-b from-[#0a121d] via-[#060b13] to-[#03060a]';
      case 'clear':
        return 'bg-gradient-to-b from-[#151008] via-[#0d0905] to-[#060402]';
      case 'fog':
      case 'clouds':
        return 'bg-gradient-to-b from-[#10141a] via-[#0c0f14] to-[#07090c]';
      default:
        return 'bg-gradient-to-b from-[#0e0c08] via-[#080808] to-[#040404]';
    }
  };

  const getWeatherIcon = () => {
    switch (condition) {
      case 'rain':
        return <CloudRain className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />;
      case 'storm':
        return <Zap className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />;
      case 'snow':
        return <Snowflake className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300" />;
      case 'clear':
        return <Sun className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />;
      case 'fog':
        return <CloudFog className="w-3.5 h-3.5 text-neutral-600 dark:text-neutral-400" />;
      case 'clouds':
        return <Cloud className="w-3.5 h-3.5 text-neutral-600 dark:text-neutral-300" />;
      default:
        return <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />;
    }
  };

  const displayPlaceName = formatDisplayPlaceName(location);

  return (
    <>
      {/* Full-App Background Atmospheric Layer */}
      <div 
        id="weather-atmosphere-container"
        className={`fixed inset-0 pointer-events-none transition-colors duration-1000 z-0 overflow-hidden ${getThemeBackgroundStyles()}`}
      >
        <canvas
          ref={canvasRef}
          id="weather-atmosphere-canvas"
          className="absolute inset-0 w-full h-full pointer-events-none block"
        />
        {/* Atmospheric Ambient Light Orb */}
        <div 
          className={`absolute top-0 right-1/4 w-[36rem] h-[36rem] rounded-full blur-3xl pointer-events-none transition-all duration-1000 ${
            isLight
              ? condition === 'rain'
                ? 'bg-sky-400/20'
                : condition === 'storm'
                ? 'bg-indigo-400/20'
                : condition === 'snow'
                ? 'bg-blue-300/25'
                : condition === 'clear'
                ? 'bg-amber-300/30'
                : condition === 'clouds' || condition === 'fog'
                ? 'bg-slate-300/25'
                : 'bg-amber-200/25'
              : condition === 'rain'
              ? 'bg-sky-600/40 opacity-30'
              : condition === 'storm'
              ? 'bg-indigo-600/40 opacity-30'
              : condition === 'snow'
              ? 'bg-blue-400/40 opacity-30'
              : condition === 'clear'
              ? 'bg-amber-500/35 opacity-30'
              : condition === 'clouds' || condition === 'fog'
              ? 'bg-slate-600/30 opacity-30'
              : 'bg-amber-600/20 opacity-30'
          }`}
        />
      </div>

      {/* Floating Status & Audio Controls Bar */}
      <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2">
        {/* Weather & Place Name Badge */}
        {location || weather ? (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/90 dark:bg-[#0a0a0a]/90 border border-neutral-200 dark:border-[#222222] shadow-md dark:shadow-[0_4px_20px_rgba(0,0,0,0.6)] backdrop-blur-md text-xs text-neutral-700 dark:text-neutral-300">
            <div className="flex items-center gap-1.5">
              {getWeatherIcon()}
              <span className="font-medium text-neutral-800 dark:text-neutral-200">
                {weather?.description || 'Atmosphere'}
                {typeof weather?.temperature === 'number' && ` • ${weather.temperature}°C`}
              </span>
            </div>

            {displayPlaceName && (
              <>
                <span className="text-neutral-300 dark:text-neutral-600">|</span>
                <div className="flex items-center gap-1 text-neutral-600 dark:text-neutral-400 max-w-[180px] truncate" title={displayPlaceName}>
                  <MapPin className="w-3 h-3 text-amber-600 dark:text-amber-500/80 flex-shrink-0" />
                  <span className="truncate">{displayPlaceName}</span>
                </div>
              </>
            )}
          </div>
        ) : (
          <button
            id="btn-detect-weather-location"
            onClick={onRequestLocation}
            disabled={isLocationLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 dark:bg-[#0c0c0c]/90 hover:bg-neutral-100 dark:hover:bg-[#141414] border border-neutral-200 dark:border-[#222222] hover:border-amber-500/40 text-neutral-600 dark:text-neutral-400 hover:text-amber-700 dark:hover:text-amber-300 text-xs transition-all shadow-md dark:shadow-[0_4px_20px_rgba(0,0,0,0.5)] backdrop-blur-md cursor-pointer"
            title="Enable location & weather-reactive atmospheric theming"
          >
            <MapPin className="w-3.5 h-3.5 text-amber-600 dark:text-amber-500/70" />
            <span>{isLocationLoading ? 'Detecting Atmosphere...' : 'Enable Weather Theme'}</span>
          </button>
        )}

        {/* Ambient Audio Mute/Unmute Toggle */}
        <button
          id="btn-ambient-audio-toggle"
          onClick={() => {
            AmbientSound.resume();
            onToggleMute();
          }}
          className={`p-2 rounded-full border shadow-md dark:shadow-[0_4px_20px_rgba(0,0,0,0.6)] backdrop-blur-md transition-all cursor-pointer ${
            !isSoundMuted
              ? 'bg-amber-100 dark:bg-amber-500/20 border-amber-400 dark:border-amber-500/50 text-amber-800 dark:text-amber-300 ring-1 ring-amber-300 dark:ring-amber-500/40 shadow-[0_0_15px_rgba(217,119,6,0.2)]'
              : 'bg-white/90 dark:bg-[#0c0c0c]/90 border-neutral-200 dark:border-[#222222] text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-300'
          }`}
          title={isSoundMuted ? 'Unmute Ambient Weather Soundscape' : 'Mute Ambient Weather Soundscape'}
        >
          {isSoundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 animate-pulse" />}
        </button>
      </div>
    </>
  );
};
