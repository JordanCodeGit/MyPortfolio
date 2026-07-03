# Jordan Angkawijaya — Portfolio

A single-page personal portfolio for a Computer Science student and junior Project Manager who ships AI products. Built to reward a 30-second recruiter scan first, and a slower read second.

**Live → [jordanaw.vercel.app](https://jordanaw.vercel.app)**

![Portfolio hero — a value-proposition headline beside a portrait standing in a painted park scene](.github/preview.png)

## About

Junior Project Manager · AI / NLP / Computer Vision / Web — Computer Science at Telkom University. Leads small cross-functional teams from idea to shipped product: **UEMKASolve** (a vision-language digital ledger for MSMEs) and **LogiCheck** (an LLM-based reasoning trainer).

## Stack

- **Next.js 15** (App Router) + **TypeScript**
- **Tailwind CSS v4** — a token-driven theme system
- **Motion** (`motion/react`) for the signature scroll moment
- Deployed on **Vercel**

## Craft notes

- **One signature moment.** A pinned Hero → Projects zoom-out driven by a single `useScroll` value, transform/opacity only — no full-page scroll-jacking, and everything else stays composed so the one bold gesture lands.
- **Day / night park.** A full-bleed inline-SVG scene that re-skins entirely through CSS tokens: a sun ↔ moon cross-fade on theme toggle, a glowing lamp, drifting fireflies and falling leaves. Ambient motion idles once it scrolls off-screen.
- **Accessible by default.** WCAG AA (AAA-level contrast in both themes), visible keyboard focus everywhere, semantic HTML with real `alt` text, and complete `prefers-reduced-motion` fallbacks (final state rendered instantly, no flash).
- **Measured.** Lighthouse (mobile): **Performance 97 · Accessibility 100 · CLS 0**.

## Structure

- `app/` — App Router entry, root layout, global tokens (day/night themes)
- `components/` — hero + park scene, sections, sticky nav, theme toggle
- `lib/content.ts` — all copy and data in one place
- `public/` — images and the CV

## Run locally

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
```
