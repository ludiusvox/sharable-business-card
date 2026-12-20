# Sovereign ID — Digital Business Card & Quick Share

![Sovereign ID Card Icon](./public/card-icon.svg)

**Sovereign ID** is a single-credential digital business identity application built with React 19, TypeScript, Vite, Tailwind CSS v4, and **Capacitor 8**. It lets professionals create, customize, and share a digital business card across web and Android via scannable offline vCard QR codes, Quick Share / Nearby Share `.vcf` attachments, shareable card links, and Web NFC.

---

## Key Features

### 1. 3D Interactive Credential Card
- **Physics & Motion**: Real-time 3D tilt responsiveness to cursor movement and touch drag (respects `prefers-reduced-motion`).
- **Card Flip Action**: 180° flip revealing an offline-scannable vCard 3.0 QR code.
- **Visual Credential Details**: Metallic specular highlights, custom company logo or monogram fallback, corporate ID, and pass serial.

### 2. Business Card & Company Setup
- **Personal Details**: Full name, job title, direct phone number, work email, LinkedIn URL.
- **Organization Matrix**: Company name, department/division, corporate office address, company website, and optional registration/tax ID.
- **Custom Logo Branding**: Drag-and-drop or file picker logo upload with client-side canvas scaling (`256px` max PNG) for safe `localStorage` persistence.

### 3. Android Quick Share, Web NFC & Recipient View
- **Native `.vcf` File Sharing**: Writes RFC 2426-escaped vCard 3.0 files via `@capacitor/filesystem` and dispatches through Android Quick Share / system share sheets (`@capacitor/share`) with scoped `FileProvider` URIs.
- **Shareable Digital Card URLs**: Encodes non-redacted card fields into compact URL payloads (`?card=...`) that render a read-only recipient card view with one-tap `.vcf` save.
- **Selective Field Redaction**: Toggle visibility of sensitive fields (Direct Phone, Work Email, Office Address, Tax ID) prior to sharing or QR scanning.
- **Web NFC Support**: Writes shareable URLs via `NDEFReader` on supported mobile browsers, automatically falling back to Quick Share when Web NFC hardware APIs aren't exposed.

---

## Tech Stack

- **Framework**: React 19 + Vite 8 + TypeScript (strict mode)
- **Styling**: Tailwind CSS v4 + Google Material Symbols
- **Mobile Native Bridge**: Capacitor 8 (`@capacitor/core`, `@capacitor/android`, `@capacitor/ios`, `@capacitor/filesystem`, `@capacitor/share`)
- **QR Code Engine**: `qrcode.react`
- **Testing**: Vitest

---

## Quick Start

### Prerequisites
- Node.js v20+ or v22+
- npm 10+

### Local Development

```bash
npm install
npm run dev
```

The application runs locally at `http://localhost:3000`.

### Scripts

- `npm run dev` — Start local Vite dev server on port 3000
- `npm run build` — Production web bundle into `dist/`
- `npm run lint` — TypeScript strict typecheck (`tsc --noEmit`)
- `npm test` — Run unit tests with Vitest

---

## Capacitor & Android Build

1. **Build the production web bundle**:
   ```bash
   npm run build
   ```

2. **Sync web assets to Capacitor Android**:
   ```bash
   npx cap sync android
   ```

3. **Release Signing (Optional)**:
   Create an untracked `android/keystore.properties` file (or export `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`):
   ```properties
   storeFile=release-key.jks
   storePassword=your-store-password
   keyAlias=your-key-alias
   keyPassword=your-key-password
   ```

4. **Open or run in Android Studio**:
   ```bash
   npx cap open android
   ```

---

## Directory Structure

```
sharable-business-card/
├── android/                   # Capacitor Native Android Project
├── public/                    # SVG & 512x512 PNG launcher/card icons
├── scripts/
│   └── generate-png-icons.js  # Sharp icon generator for web & Android mipmaps
├── src/
│   ├── components/
│   │   ├── BootSetupScreen.tsx         # Initial business card setup onboarding
│   │   ├── BottomNav.tsx               # Mobile navigation bar
│   │   ├── CardDetailsTab.tsx          # Card & company configuration tab
│   │   ├── CompanyLogoUploader.tsx     # Logo upload & canvas resizer
│   │   ├── InteractiveCard3D.tsx       # 3D tilt card & scannable vCard QR flip
│   │   ├── NfcBroadcastView.tsx        # Quick Share, Web NFC & field redaction view
│   │   ├── SharedCardRecipientView.tsx # Read-only card view for shared URL recipients
│   │   ├── ShareSheetModal.tsx         # Web fallback share sheet modal
│   │   ├── ShareTab.tsx                # Main identity & share workspace
│   │   └── TopBar.tsx                  # Header bar with tab navigation & actions
│   ├── data/
│   │   └── defaults.ts        # Default card profile factory & monogram helper
│   ├── types/
│   │   └── card.ts            # TypeScript interfaces
│   ├── utils/
│   │   ├── image.ts           # Canvas logo image processor
│   │   ├── vcard.ts           # RFC 2426 vCard 3.0 builder, share link codec & native share
│   │   └── vcard.test.ts      # Unit tests for vCard escaping, redaction & share URLs
│   ├── App.tsx                # Main app state manager
│   ├── index.css              # Theme tokens & Tailwind imports
│   └── main.tsx               # App entry point
├── capacitor.config.ts        # Capacitor configuration
├── index.html                 # HTML shell
├── package.json               # Project manifest & scripts
├── tsconfig.json              # TypeScript strict configuration
└── vite.config.ts             # Vite build configuration
```

---

## License

MIT License.
