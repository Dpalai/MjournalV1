# Mjournal

A secure, user-authenticated personal journaling and reflection web application powered by **Firebase Authentication**, **Cloud Firestore**, and the **Gemini 3.6 Flash API**. Features weather-reactive audio atmospheres, real-time speech transcription, ambient dynamic backgrounds, mood analytics, and cross-device Light/Dark/System theme preferences.

---

## Custom Features & Integrations

Beyond the baseline "Personal Gemini Journal" spec, Mjournal adds several original features:

- **Weather-Reactive Atmosphere**: Live weather is fetched (via Open-Meteo, no API key required) based on the user's current location and reflected in the UI — a distinct animated background and ambient sound loop for rain, thunderstorms, snow, clear skies, and cloudy conditions, each with independently controllable mute/volume.
- **Night Mode with Real Moon Phase**: When it's night at the user's location, the app renders a starry night sky with an astronomically accurate moon phase calculated from the current calendar date, plus drifting night clouds and a soft night ambience track — layered on top of the same weather system.
- **Location-Tagged Entries**: With explicit user consent, each entry can be tagged with a reverse-geocoded place name (via the Google Maps Geocoding API) and a static map thumbnail (via the Google Maps Static API), so users can see where past reflections were written from. Coordinates are stored inside the user's own isolated Firestore document — never a separate collection — so they inherit the same per-user access rule as the rest of the entry with no additional security rule required.
- **Mood & Sentiment Dashboard**: Entries are analyzed for tone/sentiment and visualized as trends over time.
- **Journaling Streaks & Milestones**: Tracks consecutive-day journaling streaks with milestone celebrations, calculated with timezone-aware calendar-day logic (not raw timestamps).
- **Voice Journaling**: Users can dictate reflections via browser-based speech-to-text instead of typing.
- **Cross-Device Theme Sync**: Light/Dark/System theme preference is stored per-user in Firestore and applied consistently across the entire UI, with the weather/night visual layer adapting its palette on top.

Each of these was implemented following the same Production Directives (threat modeling, Secret Manager, Firestore isolation) as the base application — see the architecture and security sections below for how.

---
## Screenshots

### logon / Landing Page
<img width="1917" height="907" alt="login page with guest mode" src="https://github.com/user-attachments/assets/aa115711-eb66-4ec8-a13a-6e053b2fb43e" />



### Journal Dashboard
<img width="1917" height="921" alt="screen with 100%(HOME SCREEN)1" src="https://github.com/user-attachments/assets/3642bbd9-c0bc-42e7-82ef-b0ee307080ef" />

### Night-moon phase UI
<img width="1917" height="932" alt="night theame with moon phase1" src="https://github.com/user-attachments/assets/e01f20cc-acf5-4fa7-8f7f-5bce8dbbe1c4" />

### Weather-Reactive UI
### Rainny
<img width="1917" height="922" alt="rainy theme 1" src="https://github.com/user-attachments/assets/b9e91f1f-0b60-4c86-a454-1b79a538ddef" />

### Sunny
<img width="1917" height="922" alt="sunny theme1" src="https://github.com/user-attachments/assets/af86afcb-4bf4-405a-b109-7ae70445acae" />

### Cloudy
<img width="1917" height="920" alt="cloudy theme 1" src="https://github.com/user-attachments/assets/8352c9b7-c72f-46d4-8b6e-68eefde91733" />

### AI Reflection Mode
<img width="402" height="111" alt="3type of reply" src="https://github.com/user-attachments/assets/34ea9559-db44-4741-b52c-ab342e92e573" />


### Mood & Sentiment Insights
<img width="1142" height="790" alt="mood trand 1" src="https://github.com/user-attachments/assets/ba14a61f-4321-4d3b-8b55-1484d6d2caec" />



### Journal Streaks
<img width="1917" height="897" alt="strik card added1" src="https://github.com/user-attachments/assets/510694f4-795b-42f4-baee-8580dcb63f25" />


## Architecture & Security Overview

- **Authentication**: Federated Identity via Google Sign-In with Firebase Auth. No plaintext passwords or credentials stored.
- **Data Isolation**: Firestore Security Rules enforce strict ownership checks (`request.auth.uid == userId`) for all reflections, journal entries, user preferences, and interaction logs.
- **Backend AI Proxy**: Express server with defensive request sanitization, ensuring `GEMINI_API_KEY` remains strictly server-side.
- **Model Fallback Ladder**: Automated fallback protocol (`gemini-3.6-flash` &rarr; `gemini-3.1-flash-lite` &rarr; `gemini-flash-latest` &rarr; `gemini-3.7-flash`) with error status code recovery.
- **Theme Engine**: Tri-state theme preference (`Light`, `Dark`, `System`) with real-time OS media query tracking (`prefers-color-scheme`) and cross-device cloud persistence in Firestore.

---

## 1. Prerequisites & GCP API Setup

Ensure the following Google Cloud APIs are enabled for your GCP project:

```bash
gcloud services enable \
  run.googleapis.com \
  secretmanager.googleapis.com \
  firestore.googleapis.com \
  identitytoolkit.googleapis.com \
  geocoding-backend.googleapis.com \
  maps-backend.googleapis.com
```

---

## 2. Secret Management Configuration

Store your `GEMINI_API_KEY` and optional `GOOGLE_MAPS_API_KEY` in Google Cloud Secret Manager and grant Cloud Run access:

```bash
# 1. Create the Gemini API Key Secret in Secret Manager
gcloud secrets create GEMINI_API_KEY --replication-policy="automatic"
echo -n "YOUR_GEMINI_API_KEY" | gcloud secrets versions add GEMINI_API_KEY --data-file=-

# 2. Create the Google Maps API Key Secret in Secret Manager
gcloud secrets create GOOGLE_MAPS_API_KEY --replication-policy="automatic"
echo -n "YOUR_GOOGLE_MAPS_API_KEY" | gcloud secrets versions add GOOGLE_MAPS_API_KEY --data-file=-

# 3. Grant Secret Accessor IAM Role to the Cloud Run Default Service Account
export PROJECT_NUMBER=$(gcloud projects describe $(gcloud config get-value project) --format="value(projectNumber)")

gcloud secrets add-iam-policy-binding GEMINI_API_KEY \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"

gcloud secrets add-iam-policy-binding GOOGLE_MAPS_API_KEY \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

### Google Maps API Key Restrictions (Security Requirement)
In the [Google Cloud Console > Credentials](https://console.cloud.google.com/google/maps-apis/credentials):
- **Application Restrictions**: Set to **IP addresses** (for backend Cloud Run outbound IPs or server VPC egress) or **None / Restricted by API** for server-side proxying.
- **API Restrictions**: Under "Restrict key", select only **Geocoding API** and **Maps Static API** to limit the attack surface.
- **Client Key Protection**: The Google Maps API key is accessed strictly on the server-side Express layer via `/api/maps/geocode` and `/api/maps/static-thumbnail` and is **never** bundled into or exposed to client JavaScript.

---

## 3. Firestore Security Rules Deployment

Ensure `firestore.rules` is deployed to guarantee strict user-level isolation:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Disallow root collection access
    match /{document=**} {
      allow read, write: if false;
    }

    // Strict user-isolated document storage
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;

      match /interactions/{interactionId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }

      match /entries/{entryId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }

      match /settings/{settingId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }
  }
}
```

Deploy using Firebase CLI:
```bash
firebase deploy --only firestore:rules
```

---

## 4. Cloud Run Deployment

Build and deploy the application container to Google Cloud Run:

```bash
# Build & Deploy to Cloud Run
gcloud run deploy mjournal \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest,GOOGLE_MAPS_API_KEY=GOOGLE_MAPS_API_KEY:latest \
  --port 3000
```

---

## 5. Campaign Labeling & Verification Binding

Apply the mandatory challenge verification label to your Cloud Run service:

```bash
gcloud run services update mjournal \
  --update-labels=dev-tutorial=cloud-run-ai-challenge \
  --region=us-central1
```

---

## Local Development

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Build for production
npm run build

# Start production server
npm start
```
