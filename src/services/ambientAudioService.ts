import { WeatherCondition } from '../types';

let audioCtx: AudioContext | null = null;
let currentCondition: WeatherCondition | null = null;
let currentIsNight: boolean = false;
let masterGain: GainNode | null = null;
let activeNodes: { stop?: (when?: number) => void; disconnect: () => void }[] = [];
let currentAudioElement: HTMLAudioElement | null = null;
let isMuted: boolean = false;
let userVolume: number = 0.55;
let activePlayId: number = 0;

// Audio buffer cache for sample-accurate gapless looping
const audioBufferCache = new Map<string, AudioBuffer>();
const pendingFetches = new Map<string, Promise<AudioBuffer | null>>();

// Audio file map for specific weather conditions
const WEATHER_AUDIO_FILES: Partial<Record<WeatherCondition, string>> = {
  rain: '/Rain.mp3',
  storm: '/Thunderstorm.mp3',
  snow: '/Snow.mp3',
  clear: '/Sunny.mp3',
};

// Exact path & filename for user uploaded night ambience (supporting case variations)
const NIGHT_AUDIO_FILES = ['/Night.mp3', '/NIght.mp3', '/night.mp3'];

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(isMuted ? 0 : userVolume, audioCtx.currentTime);
      masterGain.connect(audioCtx.destination);

      // Unlock AudioContext on first user gesture if browser initialized it suspended
      const unlockAudio = () => {
        if (audioCtx && audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        if (currentAudioElement && !isMuted && currentAudioElement.paused) {
          currentAudioElement.play().catch(() => {});
        }
      };
      window.addEventListener('click', unlockAudio, { once: true, passive: true });
      window.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
      window.addEventListener('keydown', unlockAudio, { once: true, passive: true });
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function clearCurrentSound() {
  // Stop & disconnect all active Web Audio synthesizer and buffer nodes immediately
  activeNodes.forEach((node) => {
    try {
      if (node.stop) node.stop(0);
      node.disconnect();
    } catch {}
  });
  activeNodes = [];

  // Explicitly stop, pause, reset position and unload HTMLAudioElement
  if (currentAudioElement) {
    try {
      currentAudioElement.pause();
      currentAudioElement.currentTime = 0;
      currentAudioElement.removeAttribute('src');
      currentAudioElement.load();
    } catch {}
    currentAudioElement = null;
  }
}

/**
 * Fetch and decode audio buffer for 100% gapless, click-free looping
 */
async function loadAudioBuffer(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
  if (audioBufferCache.has(url)) {
    return audioBufferCache.get(url)!;
  }

  if (pendingFetches.has(url)) {
    return pendingFetches.get(url)!;
  }

  const fetchPromise = (async () => {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to load audio file ${url}: ${response.statusText}`);
      }
      const arrayBuffer = await response.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuffer);
      audioBufferCache.set(url, decoded);
      return decoded;
    } catch (err) {
      console.warn(`[AmbientAudio] Failed to load/decode audio file ${url}:`, err);
      return null;
    } finally {
      pendingFetches.delete(url);
    }
  })();

  pendingFetches.set(url, fetchPromise);
  return fetchPromise;
}

/**
 * Plays an audio file with seamless sample-accurate looping (zero click/gap)
 */
async function playAudioFileWithLoop(
  ctx: AudioContext, 
  destination: AudioNode, 
  urlOrUrls: string | string[], 
  fallbackSynth: () => void,
  conditionKey: WeatherCondition,
  playId: number,
  gainMultiplier: number = 1.0
) {
  const urls = Array.isArray(urlOrUrls) ? urlOrUrls : [urlOrUrls];
  let loadedBuffer: AudioBuffer | null = null;
  let successfulUrl: string = urls[0];

  for (const candidateUrl of urls) {
    try {
      const buffer = await loadAudioBuffer(ctx, candidateUrl);
      if (buffer) {
        loadedBuffer = buffer;
        successfulUrl = candidateUrl;
        break;
      }
    } catch {
      // Continue to next candidate
    }
  }

  // If condition changed, stopped, or superseded during async fetch, discard immediately
  if (playId !== activePlayId || currentCondition !== conditionKey) return;

  try {
    if (loadedBuffer) {
      const source = ctx.createBufferSource();
      source.buffer = loadedBuffer;
      source.loop = true; // Sample-accurate zero-gap loop

      const gain = ctx.createGain();
      const targetGain = Math.max(0.001, gainMultiplier);
      gain.gain.setValueAtTime(0.01, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(targetGain, ctx.currentTime + 0.1);

      source.connect(gain);
      gain.connect(destination);

      source.start(0);
      activeNodes.push(source, gain);
    } else {
      // Fallback to HTMLAudioElement or synthesis
      playAudioElementFallback(destination, successfulUrl, fallbackSynth, conditionKey, playId, gainMultiplier);
    }
  } catch (err) {
    console.warn(`[AmbientAudio] AudioBuffer playback failed for ${successfulUrl}, using fallback:`, err);
    if (playId === activePlayId && currentCondition === conditionKey) {
      fallbackSynth();
    }
  }
}

/**
 * Fallback via HTMLAudioElement if Web Audio decoding fails
 */
function playAudioElementFallback(
  destination: AudioNode, 
  url: string, 
  fallbackSynth: () => void,
  conditionKey: WeatherCondition,
  playId: number,
  gainMultiplier: number = 1.0
) {
  if (playId !== activePlayId || currentCondition !== conditionKey) return;

  try {
    const audio = new Audio();
    audio.src = url;
    audio.loop = true;
    audio.crossOrigin = 'anonymous';
    audio.volume = (isMuted ? 0 : userVolume) * gainMultiplier;

    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch((err) => {
        console.warn(`[AmbientAudio] HTMLAudioElement autoplay/play error for ${url}:`, err);
        if (playId === activePlayId && currentCondition === conditionKey) {
          fallbackSynth();
        }
      });
    }

    currentAudioElement = audio;
  } catch {
    if (playId === activePlayId && currentCondition === conditionKey) {
      fallbackSynth();
    }
  }
}

/**
 * Procedural Rain Ambient (Synthesizer fallback for rain)
 */
function createRainAtmosphere(ctx: AudioContext, destination: AudioNode) {
  const bufferSize = 2 * ctx.sampleRate;
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);

  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
    b6 = white * 0.115926;
  }

  const whiteNoise = ctx.createBufferSource();
  whiteNoise.buffer = noiseBuffer;
  whiteNoise.loop = true;

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.setValueAtTime(800, ctx.currentTime);
  bandpass.Q.setValueAtTime(1.1, ctx.currentTime);

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(1200, ctx.currentTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.65, ctx.currentTime);

  whiteNoise.connect(bandpass);
  bandpass.connect(lowpass);
  lowpass.connect(gain);
  gain.connect(destination);

  whiteNoise.start(0);
  activeNodes.push(whiteNoise, bandpass, lowpass, gain);
}

/**
 * Procedural Overcast/Cloudy Wind Ambient (Kept unchanged for clouds/fog)
 */
function createCloudyWindAtmosphere(ctx: AudioContext, destination: AudioNode) {
  const bufferSize = 2 * ctx.sampleRate;
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    output[i] = (Math.random() * 2 - 1) * 0.035;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(280, ctx.currentTime);
  filter.Q.setValueAtTime(2.8, ctx.currentTime);

  const lfo = ctx.createOscillator();
  lfo.frequency.setValueAtTime(0.08, ctx.currentTime);
  const lfoGain = ctx.createGain();
  lfoGain.gain.setValueAtTime(140, ctx.currentTime);
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.5, ctx.currentTime);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(destination);

  noise.start(0);
  lfo.start(0);
  activeNodes.push(noise, filter, lfo, lfoGain, gain);
}

/**
 * Procedural Calm Clear/Sunny Ambient (Synthesizer fallback for sunny/clear)
 */
function createClearAtmosphere(ctx: AudioContext, destination: AudioNode) {
  const osc1 = ctx.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(110, ctx.currentTime);

  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(164.81, ctx.currentTime);

  const gain1 = ctx.createGain();
  gain1.gain.setValueAtTime(0.04, ctx.currentTime);

  const gain2 = ctx.createGain();
  gain2.gain.setValueAtTime(0.025, ctx.currentTime);

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(260, ctx.currentTime);

  osc1.connect(gain1);
  osc2.connect(gain2);
  gain1.connect(lowpass);
  gain2.connect(lowpass);
  lowpass.connect(destination);

  osc1.start(0);
  osc2.start(0);
  activeNodes.push(osc1, osc2, gain1, gain2, lowpass);
}

/**
 * Procedural Snow Ambient (Synthesizer fallback for snow)
 */
function createSnowAtmosphere(ctx: AudioContext, destination: AudioNode) {
  const bufferSize = 2 * ctx.sampleRate;
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    output[i] = (Math.random() * 2 - 1) * 0.025;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(180, ctx.currentTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.4, ctx.currentTime);

  noise.connect(lowpass);
  lowpass.connect(gain);
  gain.connect(destination);

  noise.start(0);
  activeNodes.push(noise, lowpass, gain);
}

/**
 * Procedural Thunderstorm Ambient (Synthesizer fallback for thunderstorm)
 */
function createThunderstormAtmosphere(ctx: AudioContext, destination: AudioNode) {
  createRainAtmosphere(ctx, destination);

  const rumbleNoise = ctx.createBufferSource();
  const bufferSize = 2 * ctx.sampleRate;
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    output[i] = (Math.random() * 2 - 1) * 0.06;
  }
  rumbleNoise.buffer = noiseBuffer;
  rumbleNoise.loop = true;

  const rumbleFilter = ctx.createBiquadFilter();
  rumbleFilter.type = 'lowpass';
  rumbleFilter.frequency.setValueAtTime(80, ctx.currentTime);

  const rumbleLfo = ctx.createOscillator();
  rumbleLfo.frequency.setValueAtTime(0.05, ctx.currentTime);
  const rumbleLfoGain = ctx.createGain();
  rumbleLfoGain.gain.setValueAtTime(50, ctx.currentTime);
  rumbleLfo.connect(rumbleLfoGain);
  rumbleLfoGain.connect(rumbleFilter.frequency);

  const rumbleGain = ctx.createGain();
  rumbleGain.gain.setValueAtTime(0.45, ctx.currentTime);

  rumbleNoise.connect(rumbleFilter);
  rumbleFilter.connect(rumbleGain);
  rumbleGain.connect(destination);

  rumbleNoise.start(0);
  rumbleLfo.start(0);
  activeNodes.push(rumbleNoise, rumbleFilter, rumbleLfo, rumbleLfoGain, rumbleGain);
}

/**
 * Procedural Night Ambient (Gentle crickets + quiet nocturnal breeze)
 */
function createNightAtmosphere(ctx: AudioContext, destination: AudioNode, isSubLayer: boolean = false) {
  // 1. Soft nocturnal breeze (gentle lowpass pink air hush)
  const bufferSize = 2 * ctx.sampleRate;
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    output[i] = (Math.random() * 2 - 1) * 0.02;
  }

  const breeze = ctx.createBufferSource();
  breeze.buffer = noiseBuffer;
  breeze.loop = true;

  const breezeFilter = ctx.createBiquadFilter();
  breezeFilter.type = 'lowpass';
  breezeFilter.frequency.setValueAtTime(200, ctx.currentTime);

  const breezeGain = ctx.createGain();
  breezeGain.gain.setValueAtTime(isSubLayer ? 0.12 : 0.28, ctx.currentTime);

  breeze.connect(breezeFilter);
  breezeFilter.connect(breezeGain);
  breezeGain.connect(destination);
  breeze.start(0);
  activeNodes.push(breeze, breezeFilter, breezeGain);

  // 2. Realistic subtle crickets synthesizer
  // Dual resonant sine oscillators (~4500Hz & ~4850Hz) with gentle pulsing rhythm
  const osc1 = ctx.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(4550, ctx.currentTime);

  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(4880, ctx.currentTime);

  const chirpGain = ctx.createGain();
  chirpGain.gain.setValueAtTime(0.0001, ctx.currentTime);

  // Periodic subtle pulse modulator for rhythmic cricket chirping
  const pulseOsc = ctx.createOscillator();
  pulseOsc.type = 'sawtooth';
  pulseOsc.frequency.setValueAtTime(0.85, ctx.currentTime); // ~0.85 Hz rhythmic cadence

  const pulseFilter = ctx.createBiquadFilter();
  pulseFilter.type = 'lowpass';
  pulseFilter.frequency.setValueAtTime(10, ctx.currentTime);

  const pulseGain = ctx.createGain();
  pulseGain.gain.setValueAtTime(isSubLayer ? 0.018 : 0.045, ctx.currentTime);

  pulseOsc.connect(pulseFilter);
  pulseFilter.connect(pulseGain);
  pulseGain.connect(chirpGain.gain);

  osc1.connect(chirpGain);
  osc2.connect(chirpGain);
  chirpGain.connect(destination);

  osc1.start(0);
  osc2.start(0);
  pulseOsc.start(0);
  activeNodes.push(osc1, osc2, chirpGain, pulseOsc, pulseFilter, pulseGain);
}

export const AmbientSound = {
  play(condition: WeatherCondition, volume: number = 0.55, muted: boolean = true, isNight: boolean = false) {
    userVolume = volume;
    isMuted = muted;

    const ctx = getAudioContext();
    if (!ctx || !masterGain) return;

    if (ctx.state === 'suspended' && !isMuted) {
      ctx.resume().catch(() => {});
    }

    if (isMuted) {
      masterGain.gain.setValueAtTime(0, ctx.currentTime);
      if (currentAudioElement) currentAudioElement.volume = 0;
    } else {
      masterGain.gain.setValueAtTime(userVolume, ctx.currentTime);
      if (currentAudioElement) currentAudioElement.volume = userVolume;
    }

    if (currentCondition === condition && currentIsNight === isNight && (activeNodes.length > 0 || currentAudioElement)) {
      return;
    }

    clearCurrentSound();
    currentCondition = condition;
    currentIsNight = isNight;
    const playId = ++activePlayId;

    // Ensure master gain is definitely set for incoming sound nodes
    masterGain.gain.setValueAtTime(isMuted ? 0 : userVolume, ctx.currentTime);

    // If it's night time and clear/default weather, play Night.mp3 (or procedural crickets fallback)
    if (isNight && (condition === 'clear' || condition === 'default')) {
      playAudioFileWithLoop(
        ctx,
        masterGain,
        NIGHT_AUDIO_FILES,
        () => createNightAtmosphere(ctx, masterGain!, false),
        condition,
        playId,
        1.0
      );
      return;
    }

    // If it's night time with active weather (rain/storm/snow/clouds), play Night.mp3 as subtle underlay + weather audio
    if (isNight) {
      playAudioFileWithLoop(
        ctx,
        masterGain,
        NIGHT_AUDIO_FILES,
        () => createNightAtmosphere(ctx, masterGain!, true),
        condition,
        playId,
        0.35
      );
    }

    switch (condition) {
      case 'rain':
        // Map to uploaded Rain.mp3 with procedural fallback
        playAudioFileWithLoop(
          ctx, 
          masterGain, 
          WEATHER_AUDIO_FILES.rain!, 
          () => createRainAtmosphere(ctx, masterGain!), 
          'rain',
          playId
        );
        break;

      case 'storm':
        // Map to uploaded Thunderstorm.mp3 with procedural fallback
        playAudioFileWithLoop(
          ctx, 
          masterGain, 
          WEATHER_AUDIO_FILES.storm!, 
          () => createThunderstormAtmosphere(ctx, masterGain!), 
          'storm',
          playId
        );
        break;

      case 'snow':
        // Map to uploaded Snow.mp3 with procedural fallback
        playAudioFileWithLoop(
          ctx, 
          masterGain, 
          WEATHER_AUDIO_FILES.snow!, 
          () => createSnowAtmosphere(ctx, masterGain!), 
          'snow',
          playId
        );
        break;

      case 'clear':
        // Map to uploaded Sunny.mp3 with procedural fallback
        playAudioFileWithLoop(
          ctx, 
          masterGain, 
          WEATHER_AUDIO_FILES.clear!, 
          () => createClearAtmosphere(ctx, masterGain!), 
          'clear',
          playId
        );
        break;

      case 'clouds':
      case 'fog':
        // Overcast/cloudy conditions: keep existing previous ambient sound unchanged
        createCloudyWindAtmosphere(ctx, masterGain);
        break;

      default:
        // Any other weather condition: fall back gracefully to previous default sound
        createClearAtmosphere(ctx, masterGain);
        break;
    }
  },

  setMuted(muted: boolean) {
    isMuted = muted;
    const ctx = getAudioContext();
    if (!isMuted && ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (ctx && masterGain) {
      masterGain.gain.setTargetAtTime(isMuted ? 0 : userVolume, ctx.currentTime, 0.05);
    }
    if (currentAudioElement) {
      currentAudioElement.volume = isMuted ? 0 : userVolume;
      if (!isMuted && currentAudioElement.paused) {
        currentAudioElement.play().catch(() => {});
      }
    }
  },

  setVolume(volume: number) {
    userVolume = Math.max(0, Math.min(1, volume));
    const ctx = getAudioContext();
    if (ctx && masterGain && !isMuted) {
      masterGain.gain.setTargetAtTime(userVolume, ctx.currentTime, 0.05);
    }
    if (currentAudioElement && !isMuted) {
      currentAudioElement.volume = userVolume;
    }
  },

  stop() {
    activePlayId++;
    clearCurrentSound();
    currentCondition = null;
    if (audioCtx && audioCtx.state === 'running') {
      try {
        audioCtx.suspend().catch(() => {});
      } catch {}
    }
  },

  resume() {
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    if (currentAudioElement && !isMuted && currentAudioElement.paused) {
      currentAudioElement.play().catch(() => {});
    }
  },
};
