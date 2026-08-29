# Mjournal — Personal Gemini Journal

An authenticated, security-first journaling web app built for the Google Cloud Gen AI Academy APAC 2026 (Cohort 3) Ideathon. Users sign in, reflect or brainstorm with Gemini across multiple conversation modes, and have every entry automatically summarized, saved, and strictly isolated to their own account.

Originally scaffolded from the ideathon's baseline "Personal Gemini Journal" spec, then extended with custom features described below.

---

## Core Features

- **Firebase Authentication (Google Sign-In)** — passwordless, federated auth; no credentials are ever handled or stored by the app itself.
- **Multi-turn Gemini conversations** across three modes: **Reflective**, **Brainstorm**, and **Socratic**.
- **Gemini-powered summarization** of journal entries and conversations.
- **Cloud Firestore storage** with strict per-user data isolation.
- **Weather-reactive UI theme** *(custom feature — see below)*.
- **Location-tagged entries** *(custom feature — see below)*.
- **Light / Dark / System theme mode**, persisted per user, with real-time OS theme change detection.

---

## Custom Features & Integrations

These go beyond the ideathon's base spec and are highlighted here per the challenge's documentation requirement.

### 1. Weather-Reactive Theme
The app fetches live weather conditions (via the [Open-Meteo](https://open-meteo.com/) API, which requires no API key) based on the user's current location, and reflects it in the UI:

- Distinct animated background + ambient sound per condition: rain, thunderstorm, snow, clear/sunny, and cloudy/overcast.
- Sound is **muted by default on load** and requires explicit user action to enable — no autoplaying audio, in line with good consent-based UX.
- The mute/unmute preference persists per user.
- The theme adapts correctly across Light, Dark, and System display modes.
- Ambient sound is explicitly stopped on logout and correctly re-initializes for a new session/user, preventing any audio or state leakage between user sessions.

### 2. Location-Tagged Entries
When a user starts a new entry, the app requests browser geolocation permission:

- If **granted**, coordinates are used to (a) drive the weather theme above, and (b) resolve a human-readable place name via the **Google Maps Geocoding API**, shown on the entry instead of raw coordinates.
- A **static map thumbnail** (via the **Google Maps Static API** — a simple image, not the full interactive JS SDK, to minimize client-side attack surface) is shown per entry so users can see where past entries were written from.
- If **denied or unavailable**, the app falls back gracefully — journaling still works fully, with no weather theme or location tag for that entry.
- Location data is stored **inside the same user-owned Firestore document** as the rest of the entry (not a separate collection), so it inherits the same per-user isolation rule automatically — no additional security rule was needed.

---

## Environment & Prerequisites

Enable the following Google Cloud APIs on your project:

- Cloud Run
- Cloud Firestore
- Secret Manager
- Maps Geocoding API
- Maps Static API

Install the required CLIs:

```bash
# Google Cloud CLI
curl https://sdk.cloud.google.com | bash
gcloud init

# Firebase CLI
npm install -g firebase-tools
firebase login
```

---

## Secret Management Setup

Both the Gemini API key and the Google Maps API key are retrieved at runtime via Secret Manager — **never hardcoded**.

```bash
# Gemini API key
gcloud secrets create GEMINI_API_KEY --replication-policy="automatic"
echo -n "YOUR_GEMINI_API_KEY" | gcloud secrets versions add GEMINI_API_KEY --data-file=-

# Google Maps API key
gcloud secrets create MAPS_API_KEY --replication-policy="automatic"
echo -n "YOUR_MAPS_API_KEY" | gcloud secrets versions add MAPS_API_KEY --data-file=-

# Grant the Cloud Run runtime service account access to both secrets
gcloud secrets add-iam-policy-binding GEMINI_API_KEY \
  --member="serviceAccount:YOUR_PROJECT_NUMBER-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"

gcloud secrets add-iam-policy-binding MAPS_API_KEY \
  --member="serviceAccount:YOUR_PROJECT_NUMBER-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

**Note:** The Maps API key should also be restricted by HTTP referrer (client-side use) or IP (server-side use) in the Google Cloud Console, in addition to being stored in Secret Manager.

---

## Firestore Security Rules

Every document is scoped to its owning user's UID. Location data lives inside the same document path as the rest of the entry, so it is covered by this same rule — no separate rule was required for it.

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/interactions/{interactionId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

---

## Deployment (Cloud Run via AI Studio)

1. In Google AI Studio, click **Publish** on your app dashboard.
2. Choose your preferences and create a unique App URL.
3. Click **Publish Your App**.
4. Open the new link and verify the live app works end-to-end (sign-in, journaling, weather/location, theme switching).

### Required Challenge Verification Label

To register this deployment for automated challenge verification:

```bash
gcloud run services update <SERVICE_NAME> \
  --update-labels=dev-tutorial=cloud-run-ai-challenge \
  --region=<REGION>
```

Apply this via: **Advanced settings → note your Cloud Run service name → Cloud Run Console → Services → select service → Labels → + Add label → Key: `dev-tutorial`, Value: `cloud-run-ai-challenge` → Save**.

---

## Security Notes

This project follows a set of custom "Production Directives" configured in Google AI Studio's System Instructions, covering:

- Agentic threat modeling before implementing any feature
- OWASP Top 10 (Web) and OWASP Top 10 for LLM Applications mitigations
- Zero insecure Firestore defaults, owner-bound access checks
- Zero-hardcoding secret management via Secret Manager
- A dedicated Google Maps Integration Directive covering key restriction, consent-based location capture, and graceful fallback behavior

---

## Judging Criteria Alignment

Submissions for this challenge are evaluated on **Authenticity, Usability, Stability, and Security**. This README, together with the deployed Cloud Run app and this repository's source code, documents how each custom integration (weather theming, location tagging) was implemented with those criteria — and the underlying security directives — in mind.
