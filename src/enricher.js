/**
 * Article enricher — no API key required.
 *
 * Strategy (in priority order):
 *   1. RSS feed already included a description (contentSnippet ≥ 80 chars) → use it
 *   2. Fetch the article URL and extract <meta og:description> or <meta name="description">
 *   3. Fall back to the translated headline if both fail
 *
 * All scraped descriptions are persisted to data/descriptions.json so each
 * URL is only ever fetched once — subsequent server restarts are instant.
 *
 * Descriptions are then translated to Hebrew via the existing translator module.
 */

const fs   = require('fs');
const path = require('path');
const { translateToHebrew, isAlreadyHebrew } = require('./translator');

const CACHE_FILE     = path.join(__dirname, '../data/descriptions.json');
const FETCH_TIMEOUT  = 10_000; // ms per article fetch
const CONCURRENCY    = 6;      // parallel article fetches
const MIN_DESC_CHARS = 80;     // shorter than this = not useful

// ── Persistent cache ──────────────────────────────────────────────────────────

let descCache = null; // url → { text, lang }

function loadCache() {
  if (descCache) return;
  try {
    if (fs.existsSync(CACHE_FILE)) {
      descCache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      console.log(`[enricher] Loaded ${Object.keys(descCache).length} cached descriptions`);
    } else {
      descCache = {};
    }
  } catch {
    descCache = {};
  }
}

function saveCache() {
  try {
    const dir = path.dirname(CACHE_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(CACHE_FILE, JSON.stringify(descCache, null, 2));
  } catch (err) {
    console.warn('[enricher] Could not save cache:', err.message);
  }
}

// ── og:description scraper ─────────────────────────────────────────────────

const OG_DESC_RE   = /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']{10,})["']/i;
const OG_DESC_RE2  = /<meta[^>]+content=["']([^"']{10,})["'][^>]+property=["']og:description["']/i;
const META_DESC_RE = /<meta[^>]+name=["']description["'][^>]+content=["']([^"']{10,})["']/i;
const META_DESC_RE2= /<meta[^>]+content=["']([^"']{10,})["'][^>]+name=["']description["']/i;

function extractDescription(html) {
  const decode = s => s
    .replace(/&amp;/g,  '&')
    .replace(/&lt;/g,   '<')
    .replace(/&gt;/g,   '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g,  "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim();

  for (const re of [OG_DESC_RE, OG_DESC_RE2, META_DESC_RE, META_DESC_RE2]) {
    const m = html.match(re);
    if (m?.[1]) return decode(m[1]);
  }
  return null;
}

async function scrapeDescription(url) {
  loadCache();
  if (descCache[url]) return descCache[url].text;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9,he;q=0.8',
      },
    });
    clearTimeout(timer);

    if (!res.ok) return null;

    // Read only first 20 KB — meta tags are always in the <head>
    const reader = res.body.getReader();
    let html = '';
    while (html.length < 20_000) {
      const { done, value } = await reader.read();
      if (done) break;
      html += new TextDecoder().decode(value);
      if (html.includes('</head>')) break;
    }
    reader.cancel().catch(() => {});

    const desc = extractDescription(html);
    if (desc && desc.length >= MIN_DESC_CHARS) {
      descCache[url] = { text: desc };
      saveCache();
      return desc;
    }
    return null;
  } catch {
    return null;
  }
}

// ── Description quality check ─────────────────────────────────────────────

function isGoodDescription(text) {
  if (!text || text.length < MIN_DESC_CHARS) return false;
  // Reject descriptions that are just a domain name, ad copy, etc.
  const lower = text.toLowerCase();
  const junkPhrases = ['subscribe', 'sign up', 'breaking news alerts', 'cookies', 'javascript'];
  return !junkPhrases.some(p => lower.startsWith(p));
}

// ── Per-article enrichment ─────────────────────────────────────────────────

async function enrichArticle(article) {
  // 1. Check if RSS already gave us a good description
  if (isGoodDescription(article.rssDescription)) {
    const text = article.rssDescription;
    const needsTranslation = !isAlreadyHebrew(text);
    const translated = needsTranslation ? await translateToHebrew(text) : text;
    return { ...article, summary: translated, summarySource: 'rss' };
  }

  // 2. Try scraping og:description from the article URL
  if (article.link) {
    const desc = await scrapeDescription(article.link);
    if (isGoodDescription(desc)) {
      const needsTranslation = !isAlreadyHebrew(desc);
      const translated = needsTranslation ? await translateToHebrew(desc) : desc;
      return { ...article, summary: translated, summarySource: 'og' };
    }
  }

  // 3. Fall back — show the translated headline (already in article.title)
  return article;
}

// ── Batch enrichment with concurrency limit ────────────────────────────────

async function enrichArticles(articles) {
  loadCache();
  const startMs = Date.now();
  const results = new Array(articles.length);

  // Process in chunks of CONCURRENCY
  for (let i = 0; i < articles.length; i += CONCURRENCY) {
    const chunk = articles.slice(i, i + CONCURRENCY);
    const settled = await Promise.allSettled(chunk.map(enrichArticle));
    settled.forEach((r, j) => {
      results[i + j] = r.status === 'fulfilled' ? r.value : articles[i + j];
    });
  }

  const withDesc = results.filter(a => a.summary).length;
  const sources  = results.reduce((acc, a) => {
    if (a.summarySource) acc[a.summarySource] = (acc[a.summarySource] || 0) + 1;
    return acc;
  }, {});

  console.log(
    `[enricher] ${withDesc}/${articles.length} enriched in ${Date.now() - startMs}ms` +
    (Object.keys(sources).length ? ` (${JSON.stringify(sources)})` : '')
  );

  return results;
}

module.exports = { enrichArticles };
