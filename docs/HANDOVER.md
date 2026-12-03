# Freshchoi OS – overdracht (demo, fictieve data)

## Draaien
    npm install
    cp .env.example .env   # DATABASE_URL naar lokaal pad, bv. file:./dev.db (relatief aan prisma/)
    npm run seed           # reset + demo-data (25 klanten, 20 producten, ~66 orders)
    npm run dev            # of: npm run build && npm start
Rollen via /login (Kantoor, Magazijn, Beheer). Beheer → "Reset demo".

## Tests
    npm run build && { PORT=3000 npm start & }
    BASE=http://localhost:3000 node tests/e2e-flow.mjs      # bericht → order → pick (fout scan + tekort) → pallet → bon
    BASE=http://localhost:3000 node tests/screenshots.mjs   # screenshots + overflow-check

## Deploy (Coolify)
Dockerfile in repo root, poort 3000, volume op `/data` (SQLite). Bij lege DB draait de container `prisma db push` + seed. Env: `DATABASE_URL=file:/data/freshchoi.db`, `NUXT_PUBLIC_SITE_URL=https://freshchoi.kantex.nl`.

## Gesimuleerd
- WeFact: bon krijgt dummy-id `WF-DEMO-…`, status "gesimuleerd".
- WhatsApp/e-mail: seedberichten, "Simuleer nieuw bericht" en plakformulier; geen echte koppeling.
- AI-herkenning: deterministische regels in `server/utils/parser.ts` (synoniemen, fuzzy, leverdag, "zoals altijd"); later vervangbaar door LLM.
- Antwoorden aan klanten worden alleen getoond. Geen echte authenticatie (rolkeuze via cookie).
- Barcode-scan: typen of simulatieknoppen, geen camera.

## Update: auth, integraties (zie ook PR-beschrijving)
- Inloggen: e-mailcode (6 cijfers, 10 min, 5 pogingen). Gebruikers beheer je in Beheer. Seed-users (idempotent bij elke start): projecten@kantex.nl, tim@freshchoi.com (BEHEER).
- Env: `NUXT_SMTP_HOST/PORT/SECURE/REQUIRE_TLS/USER/PASS/FROM`, `NUXT_SECRET_KEY` (versleutelt instellingen), `NUXT_PUBLIC_SITE_URL`, `NUXT_AI_BASE_URL/API_KEY/MODEL` (OpenAI-compatibel, Hermes), `NUXT_EVOLUTION_URL/API_KEY/INSTANCE`, `DATABASE_URL=file:/data/freshchoi.db`. Uploads staan in `/data/uploads`.
- Start: `prisma db push` (niet-destructief) → seed alleen bij lege DB → server. Nooit `npm run seed` in productie (reset).
- Integraties: WeFact (API v2, simulatie zonder key), Evolution (instance/QR/webhook via Beheer), AI via Hermes (toggles in Beheer, regelparser als fallback).
- Test: `python3 tests/serve.py` + `node tests/auth-flow.mjs` / `tests/live-integrations.mjs` (lokale credentials, niet in repo).

## Inloggen met PIN (primair)
- Login: e-mail + PIN van 6 cijfers (cijferblok). Secundair: "PIN vergeten? Stuur code per mail" (e-mailcode blijft werken).
- PIN: scrypt-hash per gebruiker; 5 foute pogingen → 15 min geblokkeerd; IP-limiet 20 pogingen/15 min; zelfde sessiecookie `fc_session`.
- Beheer → Gebruikers: "PIN instellen/resetten" toont de nieuwe PIN eenmalig (BEHEER only; sessies van die gebruiker worden beëindigd).
- Bootstrap: env `NUXT_BOOTSTRAP_PINS='email:pin,email:pin'` zet bij boot alleen PIN's voor gebruikers zónder PIN (nooit overschrijven). Verwijder de env daarna.
- Tests: `tests/pin-flow.mjs`, `tests/pin-bootstrap.py`, `tests/auth-flow.mjs`, `tests/e2e-flow.mjs`, `tests/pick-browser.mjs`, `tests/audit.mjs` (draaien tegen een lokale prod-server met `NUXT_DEV_SHOW_CODE=1`, zie `tests/serve.py`).

## Agenda (ICS-abonnement)
- Pagina `/agenda` (dag/week/maand, filter alles/mijn/leverdagen, events aanmaken/bewerken/verwijderen, download .ics per event, "Koppel agenda").
- Feed: `GET /api/calendar/<token>.ics` (publiek; token per gebruiker = autorisatie, te regenereren). Query: `?scope=all|mine|leverdagen`. ETag/Last-Modified + 304, RFC 5545 (VTIMEZONE Europe/Amsterdam, stabiele UID, SEQUENCE, LAST-MODIFIED, STATUS:CANCELLED, REFRESH-INTERVAL PT15M).
- Systeemevents (afgeleid uit orders): leverdag, cut-off, pick-sessie, route, service-opvolging. Eenrichtingsverkeer (systeem → agenda); Google ververst elke paar uur, Outlook ca. 1–3 uur.
- Test: `node tests/agenda-flow.mjs` (valideert met node-ical).
- NIET gebouwd: tweerichtings-sync via Google/Microsoft API (OAuth), bezorgmomenten/tracking/chauffeursweergave.
