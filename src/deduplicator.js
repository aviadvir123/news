/**
 * Cross-source story deduplication using Jaccard similarity on title tokens.
 * Articles covering the same story from different outlets are merged into one entry,
 * retaining the highest-priority source and tracking all sources for ranking.
 */

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
  'of', 'with', 'by', 'from', 'is', 'are', 'was', 'were', 'be', 'been',
  'has', 'have', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
  'should', 'may', 'might', 'shall', 'can', 'as', 'it', 'its', 'this',
  'that', 'these', 'those', 'after', 'before', 'during', 'over', 'under',
  'than', 'more', 'most', 'also', 'just', 'now', 'into', 'about', 'says',
  'said', 'amid', 'amid', 'new', 'two', 'three', 'first', 'last',
]);

const SIMILARITY_THRESHOLD = 0.42;

function tokenize(title) {
  return title
    .toLowerCase()
    .replace(/[^\w\s\u0590-\u05FF]/g, ' ') // keep Hebrew chars
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOP_WORDS.has(w));
}

function jaccardSimilarity(a, b) {
  if (!a.length || !b.length) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  const intersection = [...setA].filter(t => setB.has(t)).length;
  const union = new Set([...setA, ...setB]).size;
  return intersection / union;
}

function deduplicateArticles(articles) {
  const groups = [];

  for (const article of articles) {
    const tokens = tokenize(article.title);
    let placed = false;

    for (const group of groups) {
      const repTokens = tokenize(group[0].title);
      if (jaccardSimilarity(tokens, repTokens) >= SIMILARITY_THRESHOLD) {
        group.push(article);
        placed = true;
        break;
      }
    }

    if (!placed) groups.push([article]);
  }

  // From each group, pick the best representative
  return groups.map(group => {
    // Sort: lower priority number = better; then by more recent pubDate
    group.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return new Date(b.pubDate) - new Date(a.pubDate);
    });

    const primary = { ...group[0] };
    primary.sourceCount = group.length;
    primary.allSources = [...new Set(group.map(a => a.source))];
    primary.allSourceIds = [...new Set(group.map(a => a.sourceId))];
    // Store all unique raw titles — gives the summarizer richer cross-source context
    primary.allTitles = [...new Set(group.map(a => a.title))];
    return primary;
  });
}

module.exports = { deduplicateArticles };
