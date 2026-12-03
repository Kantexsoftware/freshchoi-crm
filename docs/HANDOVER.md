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
