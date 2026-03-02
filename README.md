# Personal News App

A minimal, mobile-first web application that shows only the most important headlines since your last visit. Dark mode, no clutter.

---

## Folder Structure

```
news-app/
├── server.js              # Express API server (entry point)
├── src/
│   ├── feeds.js           # Whitelist of RSS feed URLs per source
│   ├── fetcher.js         # Fetches & parses RSS feeds (rss-parser)
│   ├── filter.js          # Keyword-based importance scoring & exclusion
│   ├── categorizer.js     # Assigns each article to one of 5 categories
│   ├── deduplicator.js    # Merges same-story articles across sources (Jaccard)
│   └── ranker.js          # Sorts by multi-source coverage, recency, category
├── public/
│   ├── index.html         # App shell (served statically)
│   ├── style.css          # Dark mode, mobile-first CSS
│   └── app.js             # Frontend: state (localStorage), fetch, render
├── package.json
├── .gitignore
└── README.md
```

---

## Setup

### Prerequisites
- Node.js 18+
- npm

### Install

```bash
cd news-app
npm install
```

### Run locally

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

For development with auto-reload:

```bash
npm run dev
```

---

## How It Works

| Step | Where | What happens |
|------|-------|--------------|
| Fetch | `fetcher.js` | Pulls RSS from all 11 sources in parallel; caches for 5 min |
| Filter | `filter.js` | Scores titles by keyword importance; drops score < 2 |
| Categorize | `categorizer.js` | Assigns one of 5 categories per article |
| Deduplicate | `deduplicator.js` | Merges same-story articles (Jaccard ≥ 0.42); keeps best source |
| Rank | `ranker.js` | Multi-source boost · cross-regional boost · recency · category priority |
| State | `public/app.js` | `localStorage` stores last-visit timestamp + read article IDs |
| Display | Browser | Filters to articles published since last visit; hides read items |

### Last-visit logic

- On every page load, the app records the current time as `sessionStart`.
- Articles shown are those published **after** your **previous** session start.
- First visit: shows the last 24 hours.
- Max lookback: 72 hours (prevents showing very old news after a long absence).

---

## Categories

| Category | Sources lean |
|----------|-------------|
| Israel Security | All (esp. Israeli sources + Gaza/Hamas/IDF keywords) |
| Israel Politics | Israeli sources + Knesset/Netanyahu/coalition keywords |
| Israel Economy | Israeli sources + shekel/Bank of Israel/hi-tech keywords |
| Global Security / World Affairs | International sources, security keywords |
| Global Economy | International sources, Fed/IMF/trade war keywords |

---

## Updating Feed URLs

All feed URLs are in `src/feeds.js`. RSS feeds occasionally move. If a source stops working:

1. Open `src/feeds.js`
2. Find the source by `id`
3. Update the `urls` array with the new RSS URL
4. Save and restart the server

The app logs failed fetches to the console:
```
[fetcher] ✗ Reuters (https://...): ...error message...
```

---

## Adding a New Source

In `src/feeds.js`, add an entry to the `FEEDS` array:

```js
{
  id: 'mysource',           // unique slug
  name: 'My Source',        // display name
  country: 'INTL',          // 'IL' for Israeli, 'INTL' for international
  priority: 2,              // 1 = top-tier, 2 = secondary
  urls: [
    'https://example.com/rss.xml',
  ],
},
```

Then update `src/categorizer.js` if the source needs custom category logic.

---

## Deployment

### Option 1 — Local only (recommended for personal use)

```bash
npm start
# Visit http://localhost:3000
```

### Option 2 — Render (free tier)

1. Push this folder to a GitHub repository.
2. Create a new **Web Service** on [render.com](https://render.com).
3. Set:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Port**: `3000`
4. Deploy. Render provides a public URL.

### Option 3 — Railway

```bash
npm install -g @railway/cli
railway login
railway init
railway up
```

### Option 4 — Fly.io

```bash
npm install -g flyctl
flyctl launch
flyctl deploy
```

---

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | HTTP port |

Set via environment variable or a `.env` file (not committed).

---

## Troubleshooting

**No articles appear**
- Check the server console for `[fetcher] ✗` lines — some feeds may be down.
- Try clicking Refresh.
- Verify you have internet access from the server.

**Old articles keep appearing**
- Clear localStorage in your browser DevTools (`Application → Local Storage → Clear`).

**A source is consistently failing**
- Update its URL in `src/feeds.js` (see "Updating Feed URLs" above).

**Hebrew articles aren't categorized correctly**
- Add more Hebrew keywords to `src/categorizer.js` or `src/filter.js`.
