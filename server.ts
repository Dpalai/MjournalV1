import express, { Request, Response } from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const app = express();
const PORT = 3000;

// 1. Top-Level Request Deserialization (Ordering Guarantee)
app.use(express.json({ limit: '2mb' }));

// Lazy initialization / singleton for Gemini SDK client
let genAIInstance: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!genAIInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is missing.');
    }
    genAIInstance = new GoogleGenAI({ apiKey });
  }
  return genAIInstance;
}

// Resilient Model Fallback Ladder
const MODEL_LADDER = [
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite',
  'gemini-flash-latest',
  'gemini-3.7-flash',
];

interface FallbackOptions {
  contents: any;
  systemInstruction?: string;
  temperature?: number;
}

async function generateContentWithFallback(options: FallbackOptions): Promise<{ text: string; modelUsed: string }> {
  const client = getGeminiClient();
  let lastError: any = null;

  for (const model of MODEL_LADDER) {
    try {
      const response = await client.models.generateContent({
        model,
        contents: options.contents,
        config: {
          systemInstruction: options.systemInstruction,
          temperature: options.temperature ?? 0.7,
        },
      });

      const responseText = response.text || '';
      if (responseText.trim().length > 0) {
        return { text: responseText, modelUsed: model };
      }
    } catch (err: any) {
      console.warn(`[Gemini Fallback] Model ${model} failed with error:`, err?.message || err);
      lastError = err;
      // Continue loop to next model in the fallback ladder
    }
  }

  throw new Error(`All Gemini models in fallback ladder failed. Last error: ${lastError?.message || 'Unknown failure'}`);
}

// API Health Check
app.get('/api/health', async (_req: Request, res: Response) => {
  const mapsKey = await getGoogleMapsApiKey();
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    hasMapsKey: Boolean(mapsKey),
  });
});

/**
 * Dynamically resolves the Google Maps API Key via runtime environment or Secret Manager
 * strictly following the Google Maps Integration Directive (Zero-Hardcoding).
 */
let cachedMapsKey: string | null = null;
async function getGoogleMapsApiKey(): Promise<string | null> {
  if (cachedMapsKey) return cachedMapsKey;
  
  const envKey = process.env.GOOGLE_MAPS_API_KEY || process.env.GEMINI_API_KEY;
  if (envKey) {
    cachedMapsKey = envKey.trim();
    return cachedMapsKey;
  }

  // Attempt dynamic Google Cloud Secret Manager resolution if available
  try {
    const { SecretManagerServiceClient } = await import('@google-cloud/secret-manager');
    const client = new SecretManagerServiceClient();
    const projectId = process.env.GOOGLE_CLOUD_PROJECT || process.env.GCP_PROJECT;
    if (projectId) {
      const [version] = await client.accessSecretVersion({
        name: `projects/${projectId}/secrets/GOOGLE_MAPS_API_KEY/versions/latest`,
      });
      const payload = version.payload?.data?.toString();
      if (payload) {
        cachedMapsKey = payload.trim();
        return cachedMapsKey;
      }
    }
  } catch {
    // Secret Manager package not available or credentials not present in local dev
  }

  return null;
}

// API: Google Maps Reverse Geocoding Proxy (Server-side key protection)
app.get('/api/maps/geocode', async (req: Request, res: Response): Promise<void> => {
  try {
    const lat = parseFloat(req.query.lat as string);
    const lng = parseFloat(req.query.lng as string);

    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Invalid latitude or longitude coordinates provided.' });
      return;
    }

    const mapsKey = await getGoogleMapsApiKey();
    let placeName = '';
    let city = '';
    let country = '';
    let formattedAddress = '';

    // 1. Attempt resolution via Google Maps Geocoding API with server-side key
    if (mapsKey) {
      try {
        const geocodeUrl = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${mapsKey}`;
        const response = await fetch(geocodeUrl);
        const data = await response.json() as any;

        if (data.status === 'OK' && Array.isArray(data.results) && data.results.length > 0) {
          const firstResult = data.results[0];
          let neighborhood = '';
          let locality = '';
          let sublocality = '';
          let adminArea = '';

          for (const comp of firstResult.address_components || []) {
            if (comp.types.includes('neighborhood')) neighborhood = comp.long_name;
            if (comp.types.includes('sublocality_level_1') || comp.types.includes('sublocality')) sublocality = comp.long_name;
            if (comp.types.includes('locality')) locality = comp.long_name;
            if (comp.types.includes('administrative_area_level_1')) adminArea = comp.long_name || comp.short_name;
            if (comp.types.includes('country')) country = comp.long_name;
          }

          const primary = sublocality || locality || neighborhood || adminArea;
          const secondary = (locality && locality !== primary) ? locality : (adminArea && adminArea !== primary) ? adminArea : country;
          if (primary && secondary) {
            placeName = `${primary}, ${secondary}`;
          } else {
            placeName = primary || secondary || firstResult.formatted_address || '';
          }
          city = locality || adminArea || primary || '';
          formattedAddress = firstResult.formatted_address || '';
        }
      } catch (err) {
        console.warn('Google Maps geocoding failed, trying secondary resolver:', err);
      }
    }

    // 2. Fallback to reverse geocoding API to ALWAYS resolve human-readable place name
    if (!placeName) {
      try {
        const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`;
        const bdcRes = await fetch(bdcUrl, { headers: { 'User-Agent': 'MjournalAtmosphericEngine/1.0' } });
        if (bdcRes.ok) {
          const bdcData = await bdcRes.json() as any;
          const loc = bdcData.locality || bdcData.city;
          const admin = bdcData.principalSubdivision;
          const cName = bdcData.countryName;

          if (loc && admin && loc !== admin) {
            placeName = `${loc}, ${admin}`;
          } else if (loc && cName) {
            placeName = `${loc}, ${cName}`;
          } else if (admin && cName) {
            placeName = `${admin}, ${cName}`;
          } else {
            placeName = loc || admin || cName || '';
          }
          city = loc || admin || '';
          country = cName || '';
        }
      } catch (e) {
        console.warn('BigDataCloud reverse geocode fallback failed:', e);
      }
    }

    // 3. Fallback to Nominatim if needed
    if (!placeName) {
      try {
        const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=10`;
        const nomRes = await fetch(nomUrl, { headers: { 'User-Agent': 'MjournalAtmosphericEngine/1.0' } });
        if (nomRes.ok) {
          const nomData = await nomRes.json() as any;
          const addr = nomData.address || {};
          const cityPart = addr.city || addr.town || addr.village || addr.suburb || addr.county;
          const statePart = addr.state || addr.country;
          if (cityPart && statePart && cityPart !== statePart) {
            placeName = `${cityPart}, ${statePart}`;
          } else {
            placeName = cityPart || statePart || '';
          }
          city = cityPart || '';
          country = addr.country || '';
        }
      } catch (e) {
        console.warn('Nominatim fallback failed:', e);
      }
    }

    // Strict privacy guarantee: NEVER return raw coordinates in placeName
    if (!placeName || placeName.includes('°')) {
      placeName = 'Local Sanctuary';
      city = 'Local Sanctuary';
    }

    res.json({
      placeName,
      city: city || placeName,
      country: country || '',
      formattedAddress: formattedAddress || placeName,
      isFallback: false,
    });
  } catch (error: any) {
    console.error('Error in /api/maps/geocode:', error?.message || 'Unknown error');
    res.json({
      placeName: 'Local Sanctuary',
      city: 'Local Sanctuary',
      country: '',
      isFallback: true,
    });
  }
});

// API: Google Maps Static Map Thumbnail Proxy (No interactive JS SDK; uses image-based Static Maps API)
app.get('/api/maps/static-thumbnail', async (req: Request, res: Response): Promise<void> => {
  try {
    const lat = parseFloat(req.query.lat as string);
    const lng = parseFloat(req.query.lng as string);

    if (isNaN(lat) || isNaN(lng)) {
      res.status(400).send('Invalid coordinates.');
      return;
    }

    const mapsKey = await getGoogleMapsApiKey();

    if (!mapsKey) {
      // Return a sleek dark vector SVG thumbnail as fallback without exposing raw coordinates in text
      const svg = `
        <svg width="320" height="160" viewBox="0 0 320 160" xmlns="http://www.w3.org/2000/svg">
          <rect width="320" height="160" fill="#0d0d0d"/>
          <circle cx="160" cy="80" r="45" fill="#181818" stroke="#252525" stroke-width="1.5"/>
          <circle cx="160" cy="80" r="70" fill="none" stroke="#222222" stroke-dasharray="4,4" stroke-width="1"/>
          <!-- Grid lines -->
          <line x1="0" y1="40" x2="320" y2="40" stroke="#161616" stroke-width="1"/>
          <line x1="0" y1="80" x2="320" y2="80" stroke="#161616" stroke-width="1"/>
          <line x1="0" y1="120" x2="320" y2="120" stroke="#161616" stroke-width="1"/>
          <line x1="80" y1="0" x2="80" y2="160" stroke="#161616" stroke-width="1"/>
          <line x1="160" y1="0" x2="160" y2="160" stroke="#161616" stroke-width="1"/>
          <line x1="240" y1="0" x2="240" y2="160" stroke="#161616" stroke-width="1"/>
          <!-- Amber Pin -->
          <circle cx="160" cy="74" r="8" fill="#d97706" />
          <path d="M160 82 L154 74 Q160 86 160 86 Q160 86 166 74 Z" fill="#d97706" />
          <circle cx="160" cy="74" r="3" fill="#ffffff" />
          <!-- Privacy-safe Label -->
          <text x="160" y="142" font-family="sans-serif" font-size="10" fill="#737373" text-anchor="middle">
            Sanctuary Atmosphere
          </text>
        </svg>
      `;
      res.setHeader('Content-Type', 'image/svg+xml');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(svg.trim());
      return;
    }

    // Google Maps Static API with Sophisticated Dark Styling
    const staticMapUrl = `https://maps.googleapis.com/maps/api/staticmap?center=${lat},${lng}&zoom=14&size=400x200&scale=2&maptype=roadmap&markers=color:0xd97706%7C${lat},${lng}&style=element:geometry%7Ccolor:0x121212&style=element:labels.text.stroke%7Ccolor:0x050505&style=element:labels.text.fill%7Ccolor:0x888888&style=feature:water%7Ccolor:0x0b111e&style=feature:road%7Ccolor:0x1f1f1f&key=${mapsKey}`;

    const mapResponse = await fetch(staticMapUrl);
    if (!mapResponse.ok) {
      throw new Error(`Google Maps Static API responded with status ${mapResponse.status}`);
    }

    const buffer = await mapResponse.arrayBuffer();
    res.setHeader('Content-Type', mapResponse.headers.get('content-type') || 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(Buffer.from(buffer));
  } catch (error: any) {
    console.warn('Google Maps static thumbnail failed, rendering fallback:', error?.message);
    const svg = `
      <svg width="320" height="160" viewBox="0 0 320 160" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="160" fill="#0d0d0d"/>
        <circle cx="160" cy="74" r="8" fill="#d97706" />
        <circle cx="160" cy="74" r="3" fill="#ffffff" />
        <text x="160" y="142" font-family="sans-serif" font-size="10" fill="#737373" text-anchor="middle">
          Sanctuary Atmosphere
        </text>
      </svg>
    `;
    res.setHeader('Content-Type', 'image/svg+xml');
    res.send(svg.trim());
  }
});

// API: Multi-turn Reflection & Brainstorming Chat
app.post('/api/gemini/reflect', async (req: Request, res: Response): Promise<void> => {
  try {
    const payload = req.body && typeof req.body === 'object' ? req.body : {};
    const messages = Array.isArray(payload.messages) ? payload.messages : [];
    const mode = typeof payload.mode === 'string' ? payload.mode : 'reflective';
    const entryTitle = typeof payload.entryTitle === 'string' ? payload.entryTitle : 'Untitled Reflection';

    if (messages.length === 0) {
      res.status(400).json({ error: 'Missing or empty messages array in request body.' });
      return;
    }

    // Sanitize & map turns to Gemini contents structure
    const contents = messages.map((m: any) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: typeof m.content === 'string' ? m.content.slice(0, 15000) : '' }],
    }));

    let systemInstruction = `You are a supportive, insightful, and empathetic AI Journal Companion and Thought Partner. 
The user is writing a personal journal/reflection titled "${entryTitle.slice(0, 100)}".
`;

    if (mode === 'brainstorm') {
      systemInstruction += `Mode: Creative Brainstorming. 
Provide thoughtful, high-leverage ideas, diverse perspectives, creative angles, and actionable experiments. Structure your responses clearly using bullet points and Markdown formatting.`;
    } else if (mode === 'socratic') {
      systemInstruction += `Mode: Socratic Inquiry. 
Ask 1-2 profound, gentle, and thought-provoking clarifying questions to help the user uncover deeper emotions, motivations, and assumptions.`;
    } else {
      systemInstruction += `Mode: Empathetic Reflection. 
Validate the user's feelings, highlight patterns and strengths in their thinking, provide fresh compassionate perspectives, and suggest gentle constructive takeaways.`;
    }

    const { text, modelUsed } = await generateContentWithFallback({
      contents,
      systemInstruction,
      temperature: mode === 'brainstorm' ? 0.8 : 0.6,
    });

    res.json({
      text,
      modelUsed,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Error in /api/gemini/reflect:', error);
    res.status(500).json({
      error: error?.message || 'Failed to generate AI reflection.',
    });
  }
});

// API: Generate Structured Reflection Summary
app.post('/api/gemini/summarize', async (req: Request, res: Response): Promise<void> => {
  try {
    const payload = req.body && typeof req.body === 'object' ? req.body : {};
    const content = typeof payload.content === 'string' ? payload.content : '';
    const title = typeof payload.title === 'string' ? payload.title : 'Journal Entry';

    if (!content.trim()) {
      res.status(400).json({ error: 'Entry content is required for summarization.' });
      return;
    }

    const prompt = `Analyze and summarize the following personal journal/reflection:
Title: "${title.slice(0, 100)}"
Content:
"""
${content.slice(0, 20000)}
"""

Please provide a well-structured summary including:
1. **Core Theme & Mood**: The primary topic and emotional tone.
2. **Key Insights**: 2-3 main realizations or thoughts expressed.
3. **Actionable Takeaways / Gentle Next Steps**: 1-3 practical intentions or micro-actions.`;

    const { text, modelUsed } = await generateContentWithFallback({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      systemInstruction: 'You are an insightful summarization assistant for personal reflection journals. Be concise, empathetic, and clear.',
      temperature: 0.4,
    });

    res.json({
      summary: text,
      modelUsed,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Error in /api/gemini/summarize:', error);
    res.status(500).json({
      error: error?.message || 'Failed to generate summary.',
    });
  }
});

// Production & Vite Development Handler
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
