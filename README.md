# SoilCare – Smart Soil Testing Appointment & Digital Report Portal

**Tagline:** *"Healthy Soil, Better Crops, Brighter Future."*

SoilCare connects Indian farmers with soil-testing laboratories through verified laboratory discovery, slot-protected appointment booking, 7-stage sample tracking, QR-verified Digital Soil Health Cards, and a bilingual (English & ಕನ್ನಡ) AI Soil Assistant grounded in lab-verified test readings.

## Folder Structure

- `server.ts` — Express API server + Vite SSR/SPA dev middleware on port 3000
- `src/db/schema.ts` — Drizzle PostgreSQL schema (11 relational tables)
- `src/db/index.ts` — Cloud SQL PostgreSQL connection pool
- `src/db/seed.ts` — Idempotent demo data seeder (labeled demo labs, sample tracking, and demo report `RPT-2026-8801`)
- `src/middleware/auth.ts` — Firebase ID Token + HMAC session verification & role guards
- `src/lib/gemini.ts` — Bilingual English/Kannada AI Soil Assistant (`@google/genai`)
- `src/components/` — Modular pages for Farmer, Laboratory Admin, Super Admin, Google Maps laboratory locator & routing, QR Soil Health Cards, and AI Assistant

## Environment Variables

Configure via AI Studio Secrets or `.env`:

- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` (Cloud SQL PostgreSQL)
- `GEMINI_API_KEY` (Server-side Gemini API access)
- `VITE_GOOGLE_MAPS_API_KEY` (Client-side Google Maps JavaScript API, Advanced Markers, Routes API)
- `SESSION_SECRET` (Optional HMAC signing secret for local session tokens)

## Quick Start

```bash
npm install
npm run dev
```

Production build & run:

```bash
npm run build
npm start
```

## Demo Access

Use the **One-Click Demo Farmer**, **Demo Lab Admin**, or **Demo Super Admin** buttons on the Sign In page (`/auth`) to explore all three dashboards without entering passwords.
