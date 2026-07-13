# Wix Retro Greeting Cards ★

An internal @wix.com showcase — a drag-and-drop greeting card creator with early-2000s Flash-era Wix editor vibes, powered by **Wix Managed Headless** (Astro + React).

## Features

- **Drag & drop editor** — text, images, stickers, backgrounds with retro glossy UI
- **Wix Members auth** — login via `/api/auth/login?returnToUrl=/create`
- **@wix.com only** — creators and recipients must use @wix.com emails
- **Wix CMS** — `GreetingCards` and `CardAssets` collections
- **Shareable send** — `/api/send-card` saves the card, triggers a Wix Automation webhook, and returns a public link
- **Public card view** — `/card/[slug]` for recipients

## Quick Start

```bash
cd greetingcards
npm install --legacy-peer-deps
npm run dev
```

Open the local dev URL and log in with your @wix.com Wix account.

## Wix Setup

### CMS Collections (already created)

- **GreetingCards** — card designs, metadata, send status (`sent`, `previewUrl`, etc.)
- **CardAssets** — seeded retro stickers & backgrounds

### Send Automation (Webhook Received)

1. Create an Active automation with trigger **Webhook received**
2. Set payload structure to include `email`, `cardUrl`, `firstName`, `personalMessage`
3. Add your email action using those dynamic fields
4. Put the webhook URL in `.env.local`:

```
AUTOMATION_WEBHOOK_URL=https://…manage.wix.com/_api/webhook-trigger/report/…/…
```

5. For email links that work outside local dev, set your public site origin:

```
PUBLIC_SITE_URL=https://your-published-site-host
```

Without `PUBLIC_SITE_URL`, card links use the request origin (e.g. `http://localhost:4321` during `npm run dev`).

## Project Structure

```
greetingcards/
├── src/
│   ├── pages/           # Astro routes + API endpoints
│   ├── components/      # React editor + Astro card display
│   ├── lib/             # Wix SDK helpers
│   ├── stores/          # Zustand editor state
│   ├── styles/retro.css # Flash-era design system
│   └── middleware.ts    # Auth + @wix.com gating
├── public/design/       # Retro reference assets
└── wix.config.json      # Site & app IDs
```

## Deploy

```bash
npm run release
```

This runs `wix build` then `wix release`. Running `wix release` alone re-uploads the existing `dist/` and will republish a stale build if you haven’t rebuilt.

## Site IDs

- Site ID: `5d931612-4243-439b-a465-b930f12c865d`
- App ID: `29b18849-06d9-42e8-8671-db6e2c5e94fa`
