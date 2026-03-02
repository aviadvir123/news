/**
 * Multi-factor importance ranking.
 * Higher finalScore = shown first.
 */

const ISRAEL_SOURCE_NAMES = new Set(['Ynet', 'Haaretz', 'N12', 'Kan News', 'Globes', 'TheMarker']);
const INTL_SOURCE_NAMES = new Set(['Reuters', 'AP News', 'Washington Post', 'New York Times', 'BBC News']);

// Category display priority (lower = more important)
const CATEGORY_PRIORITY = {
  'Israel Security': 1,
  'Global Security / World Affairs': 2,
  'Israel Politics': 3,
  'Israel Economy': 4,
  'Global Economy': 5,
};

function rankArticles(articles) {
  const now = Date.now();

  return articles
    .map(article => {
      let score = article.importanceScore || 0;

      // Multi-source boost
      if (article.sourceCount > 1) {
        score += (article.sourceCount - 1) * 3;
      }

      // Cross-regional boost: if both Israeli AND international sources cover it
      const hasIsraeli = article.allSources?.some(s => ISRAEL_SOURCE_NAMES.has(s));
      const hasIntl = article.allSources?.some(s => INTL_SOURCE_NAMES.has(s));
      if (hasIsraeli && hasIntl) score += 6;

      // Recency boost
      const ageHours = (now - new Date(article.pubDate).getTime()) / 3_600_000;
      if (ageHours <= 1) score += 5;
      else if (ageHours <= 3) score += 3;
      else if (ageHours <= 6) score += 1;

      // Category priority boost
      const catPriority = CATEGORY_PRIORITY[article.category] || 5;
      score += (6 - catPriority);

      return { ...article, finalScore: score };
    })
    .sort((a, b) => b.finalScore - a.finalScore);
}

module.exports = { rankArticles };
