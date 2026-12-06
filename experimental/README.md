# Moonlit Lantern (月下灯) — experimental modern Tarot reading app

A clean, self-contained rebuild of the three-card reading flow, kept separate from the gate previews so it can be iterated on freely.

```bash
npm run assets:sync      # once, downloads the 78 Rider–Waite–Smith cards
npm run experimental     # http://127.0.0.1:4190
```

Set `OPENAI_API_KEY` in your shell (optionally `OPENAI_MODEL`, default `gpt-4.1-mini`) to turn on AI readings and follow-ups. Without it, or if the provider fails or the rate limit is reached, the server answers with the on-device engine and the UI says so.

## Flow

Ask (question, spread, perspective) → shuffle → draw three from a 78-card fan (horizontal ribbon on phones) → staggered card flip → reading (summary, per-card interpretation with a reflection question, closing reflection, two next steps) → follow-up chat. English and Simplified Chinese throughout; the choice is remembered.

## Layout

| File | Role |
| --- | --- |
| `server.mjs` | Dependency-free Node server: static allowlist, strict CSP, same-origin check, body limit, per-IP rate limits, `/api/health`, `/api/reading`, `/api/followup`. The API key stays server-side and card meanings are re-derived from card IDs. |
| `reading-engine.mjs` | Local reading and follow-up engine; output matches `validateAiReading()` so AI and local readings render identically. |
| `public/app.mjs` | Single-page client (no framework). CSS variables are set through the CSSOM because the CSP forbids inline styles. |
| `public/app.css` | Visual design: night-sky backdrop, gold-on-indigo palette, glass panels, reduced-motion support. |
| `public/i18n.mjs` | All UI strings, EN and ZH. |

Tests live in `test/experimental.test.mjs` and run with `npm test`.

## Known gaps

- Local Chinese readings quote the deck's English card meanings; AI readings are fully translated.
- The rate limiter is in-memory, so it resets on restart and is per-process.
