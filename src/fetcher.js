const Parser = require('rss-parser');
const { FEEDS } = require('./feeds');

const FETCH_TIMEOUT_MS = 12000;
const MAX_ITEMS_PER_FEED = 30;
const MAX_AGE_HOURS = 48;

const parser = new Parser({
  timeout: FETCH_TIMEOUT_MS,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
    'Accept-Language': 'en-US,en;q=0.9,he;q=0.8',
  },
  customFields: {
    item: [
      ['media:content', 'mediaContent'],
      ['dc:creator', 'creator'],
      ['content:encoded', 'contentEncoded'],
    ],
  },
});

/** Generate a stable, unique ID for an article */
function generateId(item, sourceId) {
  const guid = item.guid?.trim();
  const link = item.link?.trim();

  if (guid && guid.length > 5) {
    return `${sourceId}::${guid}`;
  }
  if (link && link.length > 5) {
    try {
      const url = new URL(link);
      return `${sourceId}::${url.origin}${url.pathname}`;
    } catch {
      return `${sourceId}::${link}`;
    }
  }
  // Fallback hash
  const raw = `${sourceId}::${item.title || ''}::${item.pubDate || ''}`;
  let h = 0;
  for (let i = 0; i < raw.length; i++) {
    h = Math.imul(31, h) + raw.charCodeAt(i) | 0;
  }
  return `hash::${Math.abs(h).toString(36)}`;
}

/** Fetch a single RSS URL for a source, returns [] on failure */
async function fetchUrl(source, url) {
  try {
    const feed = await parser.parseURL(url);
    const cutoff = Date.now() - MAX_AGE_HOURS * 60 * 60 * 1000;

    return feed.items
      .slice(0, MAX_ITEMS_PER_FEED)
      .map(item => {
        const pubDate = new Date(item.pubDate || item.isoDate || Date.now());
        // Prefer content:encoded snippet, then contentSnippet, then summary
        const rawDesc = item.contentSnippet || item.summary || '';
        const description = rawDesc.trim().replace(/\s+/g, ' ').slice(0, 600);

        return {
          id: generateId(item, source.id),
          title: (item.title || '').trim().replace(/\s+/g, ' '),
          link: item.link || item.guid || '',
          source: source.name,
          sourceId: source.id,
          country: source.country,
          priority: source.priority,
          pubDate: pubDate.toISOString(),
          rssDescription: description, // may be empty — enricher will fill it
        };
      })
      .filter(a => a.title && new Date(a.pubDate).getTime() >= cutoff);
  } catch (err) {
    console.warn(`[fetcher] ✗ ${source.name} (${url}): ${err.message}`);
    return [];
  }
}

/** Fetch all feeds, deduplicating within each source by article ID */
async function fetchAllFeeds() {
  const startMs = Date.now();
  const promises = FEEDS.flatMap(source =>
    source.urls.map(url => fetchUrl(source, url))
  );

  const results = await Promise.allSettled(promises);

  // Collect all articles, dedup within same source by ID
  const seenIds = new Set();
  const articles = [];

  results.forEach(r => {
    if (r.status !== 'fulfilled') return;
    r.value.forEach(article => {
      if (!seenIds.has(article.id)) {
        seenIds.add(article.id);
        articles.push(article);
      }
    });
  });

  const successfulSources = new Set(articles.map(a => a.source)).size;
  console.log(
    `[fetcher] Fetched ${articles.length} articles from ${successfulSources}/${FEEDS.length} sources in ${Date.now() - startMs}ms`
  );
  return articles;
}

module.exports = { fetchAllFeeds };
