# Third-party notices

Runtime dependencies are listed in `package.json` with their own licences (MIT/Apache-2.0/ISC/BSD; checked via `npm ls`). Notable ones:
Nuxt, Vue, Prisma, Tailwind CSS, @vite-pwa/nuxt, exceljs, pdfkit, qrcode, html5-qrcode, leaflet, nodemailer, web-push, node-ical, playwright (dev).

## AI-orb loader (`app/components/AiOrb.vue`)

Own implementation (CSS only: stacked radial gradients that rotate inside a circle). No third-party orb code or assets are bundled, so no extra licence applies.
It respects `prefers-reduced-motion` (animation off) and uses the brand colours orange `#F57B20` / green `#386B3A`.

## Fonts

Poppins and Inter — SIL Open Font License 1.1.
