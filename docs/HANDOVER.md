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

## Ronde 7: chat, meldingen, assistent, TV, tracking
- **Inbox = WhatsApp-Web-chat** (`/inbox`): per chat Handmatig/Concept/Automatisch (overschrijft de globale instelling in Beheer → "AI-antwoorden in de inbox"). Automatisch versturen alleen naar bekende, niet-demo klanten bij hoge zekerheid; anders concept + "Mens nodig". Wijzigingsvoorstellen (CHANGE) verschijnen als kaart; toepassen kan alleen vóór het picken.
- **WhatsApp-privacy**: standaard alleen bekende klanten + testnummers; groepen, status, eigen berichten genegeerd. Catch-up via Evolution `/chat/findMessages` bij opstart en elke 2 min.
- **Nieuwe-order-melding**: SSE (`/api/notify/stream`) met 5 s-poll als terugval, nav-badge, web-push (VAPID-sleutel wordt automatisch aangemaakt en versleuteld bewaard).
- **AI-assistent** (`/assistent` + zwevende knop): streamt via Hermes (`NUXT_AI_*`); alleen-lezen tools per rol; schrijfacties altijd als bevestigingskaart. Orb-loader is eigen CSS (zie THIRD_PARTY.md).
- **TV-kiosk** (`/tv?token=…&rotate=20`): token genereren/intrekken in Beheer → TV-scherm; alleen hash opgeslagen, geen prijzen/contactgegevens in de data.
- **Tracking**: `NUXT_MAP_TILE_URL`-achtige instellingen (`mapTileUrl`), optioneel `NUXT_OSRM_URL` voor route+rijtijd; klantlocatie via knop "Locatie bepalen" (Nominatim, plaatsniveau, `NUXT_GEOCODE_URL`). Zonder OSRM-URL werkt tracking zoals voorheen. Let op: de openbare OSM-tegelserver is niet bedoeld voor zwaar productiegebruik.
- **Seed bij eerste start**: `prisma/seed.ts --if-empty` is gerepareerd (ontbrekende import crashte op een lege database). Verificatie: verse SQLite → "Demo-data geladen: 66 orders, 20 producten, 25 klanten".
- **Niet geverifieerd**: geluid/Notification-permissie in echte browsers, echte web-push op een toestel, echte Evolution-payloads buiten de opgenomen vorm, Hermes tool-calls met echte modellen (tests gebruiken een mock; echte Hermes streamt wel SSE).
