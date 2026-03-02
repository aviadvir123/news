/**
 * Headline translator — English → Hebrew
 *
 * Uses the unofficial Google Translate endpoint (no API key needed).
 * Articles already containing Hebrew characters are skipped.
 *
 * In-memory cache avoids re-translating the same headline across
 * cache refreshes within a single server session.
 */

const BATCH_SIZE = 5;    // concurrent translation requests
const BATCH_DELAY = 120; // ms between batches to avoid rate-limiting
const TIMEOUT_MS  = 8000;

// articleTitle → hebrewTitle  (survives across API cache refreshes)
const translationCache = new Map();

function isAlreadyHebrew(text) {
  // If >20% of word-chars are Hebrew, consider it Hebrew already
  const hebrewChars = (text.match(/[\u0590-\u05FF]/g) || []).length;
  const totalChars  = (text.match(/\S/g) || []).length;
  return totalChars > 0 && hebrewChars / totalChars > 0.2;
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

/**
 * Translate a single string from any language to Hebrew.
 * Returns original text on failure.
 */
async function translateToHebrew(text) {
  if (!text || isAlreadyHebrew(text)) return text;
  if (translationCache.has(text)) return translationCache.get(text);

  try {
    const url =
      'https://translate.googleapis.com/translate_a/single' +
      `?client=gtx&sl=auto&tl=he&dt=t&q=${encodeURIComponent(text)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      },
    });
    clearTimeout(timer);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    // Response: [ [ ["translatedChunk","original",...], ... ], ..., "detectedLang" ]
    const data = await res.json();
    const translated = data[0].map(chunk => chunk[0] || '').join('').trim();

    if (!translated) throw new Error('Empty translation result');

    translationCache.set(text, translated);
    return translated;
  } catch (err) {
    console.warn(`[translator] Failed "${text.slice(0, 40)}…": ${err.message}`);
    return text; // fall back to original
  }
}

/**
 * Translate an array of articles in batches.
 * Mutates nothing — returns new article objects with:
 *   title         → Hebrew (or original if already Hebrew / failed)
 *   titleOriginal → English original (only set when translation occurred)
 */
async function translateArticles(articles) {
  const results = [];

  for (let i = 0; i < articles.length; i += BATCH_SIZE) {
    const batch = articles.slice(i, i + BATCH_SIZE);

    const translated = await Promise.all(
      batch.map(async article => {
        if (isAlreadyHebrew(article.title)) {
          return article; // already Hebrew — pass through untouched
        }

        const titleHe = await translateToHebrew(article.title);
        const changed  = titleHe !== article.title;

        return {
          ...article,
          title:         titleHe,
          titleOriginal: changed ? article.title : undefined,
          translated:    changed,
        };
      })
    );

    results.push(...translated);

    // Small pause between batches so we don't hammer the translate endpoint
    if (i + BATCH_SIZE < articles.length) {
      await sleep(BATCH_DELAY);
    }
  }

  const translatedCount = results.filter(a => a.translated).length;
  console.log(
    `[translator] ${translatedCount}/${articles.length} headlines translated to Hebrew`
  );

  return results;
}

module.exports = { translateArticles, translateToHebrew, isAlreadyHebrew };
