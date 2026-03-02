/**
 * AI-powered event summarizer using Claude (claude-haiku-3-5).
 *
 * For each story, sends all available headlines (from all sources that covered it)
 * to Claude and asks for a concise Hebrew description of what actually happened —
 * not a paraphrase of the headline, but a concrete factual account of the event.
 *
 * Requires: ANTHROPIC_API_KEY environment variable.
 * Falls back gracefully to the translated headline when the API is unavailable.
 */

const Anthropic = require('@anthropic-ai/sdk');

const BATCH_SIZE = 20;   // articles per Claude call (keeps prompt manageable)
const MAX_RETRIES = 2;

// In-memory cache: headline fingerprint → Hebrew summary
const summaryCache = new Map();

let client = null;

function getClient() {
  if (!client) {
    if (!process.env.ANTHROPIC_API_KEY) return null;
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return client;
}

/** Build a stable cache key from a story's titles */
function cacheKey(article) {
  return (article.allTitles || [article.title]).sort().join('|').toLowerCase();
}

/**
 * Build the input block for a single story.
 * If multiple sources covered it, list all their headlines for better context.
 */
function buildStoryInput(article, index) {
  const titles = article.allTitles || [article.title];
  const unique = [...new Set(titles)];

  if (unique.length === 1) {
    return `${index + 1}. "${unique[0]}"`;
  }

  // Multiple sources — list them all, they often add complementary details
  const lines = unique.map((t, i) => `   ${i === 0 ? '→' : '·'} "${t}"`).join('\n');
  return `${index + 1}. [${article.allSources?.join(', ')}]\n${lines}`;
}

/**
 * Call Claude once for a batch of articles.
 * Returns an array of Hebrew summaries (same order as input).
 */
async function callClaude(articles, attempt = 0) {
  const anthropic = getClient();
  if (!anthropic) throw new Error('No API key');

  const storiesBlock = articles.map(buildStoryInput).join('\n\n');

  const prompt = `אתה עוזר לי להבין מה קרה בעולם. קיבלת ${articles.length} כותרות חדשותיות.

עבור כל כותרת כתוב משפט אחד בעברית (עד 35 מילים) שמתאר את האירוע הממשי — מה קרה, מי עשה מה, מה הוחלט. אל תחזור על הכותרת ואל תפרפרז אותה. כתוב עובדות בלבד, ללא דעות, ללא "על פי דיווחים".

ענה כ-JSON בלבד בפורמט הבא (ללא שום טקסט נוסף):
{"summaries": ["סיכום 1", "סיכום 2", ...]}

כותרות:

${storiesBlock}`;

  const message = await anthropic.messages.create({
    model: 'claude-haiku-4-5',
    max_tokens: 1200,
    messages: [{ role: 'user', content: prompt }],
  });

  const raw = message.content[0]?.text?.trim() || '';

  // Extract JSON — sometimes the model wraps it in a code block
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error(`No JSON in response: ${raw.slice(0, 100)}`);

  const parsed = JSON.parse(jsonMatch[0]);
  if (!Array.isArray(parsed.summaries)) throw new Error('summaries is not an array');

  return parsed.summaries;
}

/**
 * Summarize an array of articles.
 * Adds a `summary` field (Hebrew event description) to each article.
 * Falls back to the translated title on any failure.
 */
async function summarizeArticles(articles) {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.log('[summarizer] ANTHROPIC_API_KEY not set — skipping summaries (showing translated headlines)');
    return articles;
  }

  // Separate cached from uncached
  const uncached = articles.filter(a => !summaryCache.has(cacheKey(a)));
  const cached   = articles.filter(a =>  summaryCache.has(cacheKey(a)));

  console.log(
    `[summarizer] ${cached.length} cached, ${uncached.length} need summarizing`
  );

  // Process uncached in batches
  for (let i = 0; i < uncached.length; i += BATCH_SIZE) {
    const batch = uncached.slice(i, i + BATCH_SIZE);

    let summaries = [];
    let lastErr = null;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        summaries = await callClaude(batch, attempt);
        break;
      } catch (err) {
        lastErr = err;
        console.warn(`[summarizer] Attempt ${attempt + 1} failed: ${err.message}`);
        if (attempt < MAX_RETRIES) await new Promise(r => setTimeout(r, 800));
      }
    }

    if (summaries.length === 0) {
      console.error(`[summarizer] All attempts failed for batch: ${lastErr?.message}`);
      // Fall back: leave these articles without summaries
      continue;
    }

    // Store in cache
    batch.forEach((article, idx) => {
      const s = summaries[idx];
      if (s && s.trim()) {
        summaryCache.set(cacheKey(article), s.trim());
      }
    });
  }

  // Attach summaries to all articles
  const result = articles.map(article => {
    const s = summaryCache.get(cacheKey(article));
    return s
      ? { ...article, summary: s }
      : article; // no summary → frontend falls back to translated title
  });

  const withSummary = result.filter(a => a.summary).length;
  console.log(`[summarizer] ${withSummary}/${articles.length} articles have summaries`);

  return result;
}

module.exports = { summarizeArticles };
