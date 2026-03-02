const express = require('express');
const path = require('path');
const { fetchAllFeeds } = require('./src/fetcher');
const { filterByImportance } = require('./src/filter');
const { categorize } = require('./src/categorizer');
const { deduplicateArticles } = require('./src/deduplicator');
const { rankArticles } = require('./src/ranker');
const { translateArticles } = require('./src/translator');
const { enrichArticles }   = require('./src/enricher');
const { summarizeArticles } = require('./src/summarizer'); // optional: used only if ANTHROPIC_API_KEY is set

const app = express();
const PORT = process.env.PORT || 3000;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ARTICLES = 30; // returned to client; client limits display to 20

// ─── In-memory cache ──────────────────────────────────────────────────────────
let cache = { articles: [], timestamp: 0 };

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Simple request logger
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * GET /api/news
 * Query params:
 *   force=1  — bypass cache and fetch fresh data
 *
 * Returns:
 *   { articles: Article[], fromCache: boolean, fetchedAt: string }
 */
app.get('/api/news', async (req, res) => {
  const forceRefresh = req.query.force === '1';
  const now = Date.now();
  const cacheValid = now - cache.timestamp < CACHE_TTL_MS && cache.articles.length > 0;

  if (!forceRefresh && cacheValid) {
    console.log('[api] Serving from cache');
    return res.json({
      articles: cache.articles,
      fromCache: true,
      fetchedAt: new Date(cache.timestamp).toISOString(),
    });
  }

  try {
    console.log('[api] Fetching fresh news...');
    const raw = await fetchAllFeeds();
    const filtered = filterByImportance(raw);
    const categorized = categorize(filtered);
    const deduplicated = deduplicateArticles(categorized);
    const ranked = rankArticles(deduplicated);
    const top = ranked.slice(0, MAX_ARTICLES);

    console.log(
      `[api] Pipeline: ${raw.length} raw → ${filtered.length} filtered → ` +
      `${deduplicated.length} deduped → ${top.length} selected`
    );

    // Step 1: translate headlines to Hebrew (free, no key)
    const translated = await translateArticles(top);

    // Step 2: enrich with real descriptions — RSS field or og:description scrape (free, no key)
    const enriched = await enrichArticles(translated);

    // Step 3 (optional): if ANTHROPIC_API_KEY is set, upgrade any missing summaries with Claude
    const final = process.env.ANTHROPIC_API_KEY
      ? await summarizeArticles(enriched)
      : enriched;

    cache = { articles: final, timestamp: now };

    return res.json({
      articles: final,
      fromCache: false,
      fetchedAt: new Date(now).toISOString(),
    });
  } catch (err) {
    console.error('[api] Error fetching news:', err);
    res.status(500).json({
      error: 'Failed to fetch news',
      message: err.message,
    });
  }
});

/**
 * GET /api/health
 * Returns server status and cache info.
 */
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    cachedArticles: cache.articles.length,
    cacheAge: cache.timestamp ? Math.round((Date.now() - cache.timestamp) / 1000) + 's' : 'empty',
    lastFetch: cache.timestamp ? new Date(cache.timestamp).toISOString() : null,
  });
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`[server] Personal News App running at http://localhost:${PORT}`);
  console.log(`[server] Press Ctrl+C to stop`);
});
