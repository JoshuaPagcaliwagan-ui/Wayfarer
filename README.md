# Wayfarer — Collaborative Travel Planning Application

## Group Details
- **App Name:** Wayfarer
- **Course / Project:** Mobile Travel Planning Application
- **Group Members:** *(Fill in your 3–4 group members & student IDs before final submission)*
  1. Member 1 — Role / GitHub Handle
  2. Member 2 — Role / GitHub Handle
  3. Member 3 — Role / GitHub Handle
  4. Member 4 — Role / GitHub Handle

---

## Program Description
**Wayfarer** is a mobile-first Progressive Web App (PWA) and Android-packageable travel planning application powered by **Firebase Authentication** and **Firebase Cloud Firestore**. It helps travelers organize trips with date ranges, interactive map location selection, day-by-day time-slotted itineraries, packing checklists, QR-code and username itinerary sharing, traveler discovery by shared interests and travel styles, friend management, and customizable departure reminder notifications.

---

## Implemented Features & Optional Bonuses
- **Authentication (Firebase Auth)**
  - Sign in via **Username + Password** (backed by encrypted zero-PII username claim lookup + Firebase Email/Password) or **Google Account** (optional feature).
  - Sign up with First Name, Last Name, Email address, unique Username, Password, plus **skippable** Interests and Preferred Travel Styles.
- **Travel Plans & Daily Time-Slotted Itineraries**
  - View all travel plans created by and shared with you (`All`, `My Trips`, `Shared`).
  - Create trips with Name, Date Range, and Location using **Photon/OpenStreetMap autocomplete** or an interactive **Leaflet Map Picker** (optional feature).
  - Add **skippable** Flight details, Accommodation, Notes, and interactive Packing Checklists.
  - Build **daily plans with a detailed time schedule** (`Day 1..N` with time, activity title, location/route, category, and notes).
  - Edit or delete your own trips; shared collaborators receive view access and can be removed by the trip owner at any time.
- **QR Code & Username Sharing**
  - Generate a QR code for any owned trip and **save the QR image directly to device storage** as a PNG pass.
  - Scan a friend's QR code using the **live camera**, upload a QR image from the gallery, or enter a share code.
  - Invite friends directly by their **username**.
- **Find Similar People & Friends**
  - Discover other travelers who share at least one interest or travel style, ranked by match count.
  - Inspect a traveler's public profile (Full Name, Username, Interests, Travel Styles, Home City, Bio) and add them as a friend.
  - Dedicated **Friends** screen (optional feature) with username search and one-tap trip sharing.
  - Privacy toggle in **Profile** to hide your profile from other users.
- **Profile & Base64 Photos**
  - Displays an initial avatar or a profile photo taken via **camera** or uploaded from **gallery**, automatically compressed and converted to **Base64** before saving to Firestore.
  - All user details are editable except **Username** and **Email**.
- **Trip Reminders**
  - Configurable reminder lead time (days before departure) triggering browser/device push notifications and in-app alerts.
  - Optional **SMS reminder** quick-compose link (`sms:`) using the user's saved phone number.
- **Custom Splash Screen, App Icon & Exceptional UI/UX** (optional features)

---

## Scope & Limitations
1. **Itinerary Scope:** Itineraries are structured as day-by-day time-slotted schedules derived from the trip's `startDate` and `endDate` (capped at 60 days and 120 itinerary items per trip to keep Firestore document writes fast and well below the 1 MB limit).
2. **Collaboration Scope:** Only the trip owner can edit trip metadata, itineraries, checklists, and collaborator access; shared users have read-only itinerary access.
3. **Profile Photos:** Images are resized client-side to max `360x360` JPEG and stored as Base64 data URIs (`<= 200 KB`) inside Firestore documents.
4. **Notifications & SMS:** Push reminders use the Web Notifications API / Service Worker when the app is opened or installed as a PWA; SMS reminders launch the device's native SMS composer via `sms:` URI (no paid carrier gateway required).
5. **Firebase Auth Provider Requirement:** Google Sign-In works immediately. To enable **Username/Email + Password** sign-up and sign-in, ensure the **Email/Password** sign-in provider is enabled in your Firebase Console under **Authentication → Sign-in method**.

---

## Installation & Development Guide
1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Firebase Configuration:**
   - Ensure `firebase-applet-config.json` is present in the project root.
   - In the **Firebase Console** (`Authentication → Sign-in method`), enable **Email/Password** and **Google**.
   - Deploy `firestore.rules` to your Firestore database.
3. **Run locally:**
   ```bash
   npm run dev
   ```
4. **Run unit tests & production build:**
   ```bash
   npx --yes tsx --test src/utils/travelLogic.test.ts
   npm run build
   ```

---

## How to Build the Android APK Version
Wayfarer is ready to install immediately as a **PWA** on Android Chrome (*Install App* / *Add to Home Screen*) **and** includes `capacitor.config.json` to package a standalone `.apk` for installing on multiple test devices:

### Option A: Build a Native `.apk` with Capacitor (Recommended)
1. Build the production web bundle:
   ```bash
   npm run build
   ```
2. Install Capacitor and add the Android platform:
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android
   npx cap add android
   npx cap sync android
   ```
3. Grant camera permission in `android/app/src/main/AndroidManifest.xml` (for QR scanning & profile camera):
   ```xml
   <uses-permission android:name="android.permission.CAMERA" />
   ```
4. Build the debug APK (using Android Studio or Gradle):
   ```bash
   cd android
   ./gradlew assembleDebug
   ```
   Your installable APK will be generated at:
   `android/app/build/outputs/apk/debug/app-debug.apk`
5. Transfer `app-debug.apk` to at least **two Android devices** (or install via `adb install android/app/build/outputs/apk/debug/app-debug.apk`) and allow "Install from Unknown Sources" when prompted.

### Option B: Package via PWABuilder (No Android Studio Required)
1. Deploy your built app to a public HTTPS URL (e.g. your AI Studio Shared App URL or Firebase Hosting).
2. Open [https://www.pwabuilder.com](https://www.pwabuilder.com), enter your live HTTPS URL, and select **Package for Stores → Android**.
3. Download the generated `.apk` package and install it onto your Android test devices.
