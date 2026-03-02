/**
 * Importance filtering.
 * Articles are scored based on keyword presence.
 * Negative scores indicate tabloid/lifestyle content.
 */

// High-value signals (English)
const IMPORTANT_EN = [
  // Military / Security
  'war', 'attack', 'killed', 'dead', 'airstrike', 'air strike', 'missile', 'bomb',
  'explosion', 'ceasefire', 'cease-fire', 'hostage', 'terror', 'terrorist',
  'military', 'troops', 'forces', 'invasion', 'offensive', 'strike', 'drone',
  'rocket', 'assassination', 'nuclear', 'chemical weapon', 'army', 'navy',
  'siege', 'shelling', 'ground forces', 'rafah', 'hamas', 'hezbollah', 'idf',
  'iran', 'islamic jihad', 'west bank', 'gaza', 'lebanese', 'ukraine', 'russia',

  // Political — key figures & institutions
  'president', 'prime minister', 'parliament', 'government', 'minister',
  'election', 'vote', 'coalition', 'opposition', 'legislation', 'bill passed',
  'summit', 'treaty', 'agreement', 'deal', 'sanctions', 'negotiations',
  'coup', 'protest', 'riot', 'impeachment', 'resign', 'appointed', 'fired',
  'supreme court', 'ruling', 'verdict', 'indicted', 'arrested',
  // Named leaders (commonly appear without explicit title)
  'netanyahu', 'biden', 'trump', 'putin', 'zelensky', 'xi jinping',
  'macron', 'sunak', 'erdogan', 'khamenei', 'white house', 'kremlin',
  'pentagon', 'state department', 'congress', 'senate',

  // Economic
  'gdp', 'inflation', 'recession', 'interest rate', 'budget', 'economic',
  'federal reserve', 'fed rate', 'central bank', 'unemployment', 'trade war',
  'tariff', 'deficit', 'national debt', 'bankruptcy', 'bailout', 'oil price',
  'sanctions', 'embargo', 'g7', 'g20', 'imf', 'world bank',

  // Geopolitical
  'nato', 'un security council', 'resolution', 'veto', 'diplomatic',
  'crisis', 'conflict', 'geopolitical', 'sovereignty', 'annexed',
  'blockade', 'humanitarian', 'refugees', 'war crime',
];

// High-value signals (Hebrew)
const IMPORTANT_HE = [
  // ביטחון
  'מלחמה', 'פיגוע', 'הרוג', 'נפגע', 'טיל', 'פצצה', 'פיצוץ', 'הפסקת אש',
  'חטוף', 'חטופים', 'טרור', 'מחבל', 'כוחות', 'פלישה', 'תקיפה', 'ירי',
  'רקטה', 'כטב"ם', 'מבצע', 'מנהרה', 'חמאס', 'חיזבאללה', 'צה"ל',
  'איראן', 'ג\'יהאד', 'גדה', 'עזה', 'לבנון', 'אוקראינה', 'רוסיה',

  // פוליטיקה
  'ראש ממשלה', 'ממשלה', 'כנסת', 'שר', 'בחירות', 'קואליציה', 'אופוזיציה',
  'חוק', 'הצבעה', 'הסכם', 'משא ומתן', 'מחאה', 'הפגנה', 'בית משפט',
  'עצור', 'כתב אישום', 'הדחה', 'התפטרות', 'נשיא', 'ממונה',

  // כלכלה
  'תקציב', 'כלכלה', 'אינפלציה', 'ריבית', 'גרעון', 'חוב לאומי',
  'בנק ישראל', 'מדד', 'תל"ג', 'אבטלה', 'נפט', 'גז', 'סנקציות',
  'פשיטת רגל', 'חרם', 'שקל', 'שוק ההון', 'בורסה',
];

// Exclusion: tabloid / lifestyle content (English)
const EXCLUDE_EN = [
  'celebrity', 'gossip', 'lifestyle', 'entertainment', 'fashion', 'beauty',
  'sports', 'football', 'soccer', 'basketball', 'nba', 'nfl', 'nhl', 'mlb',
  'tennis', 'golf', 'olympics', 'world cup', 'champions league',
  'movie', 'film', 'music', 'album', 'concert', 'tv show', 'streaming',
  'recipe', 'cooking', 'travel', 'vacation', 'horoscope', 'zodiac',
  'dating', 'relationship', 'wedding', 'divorce', 'pregnancy', 'baby',
  'meme', 'viral', 'tiktok', 'influencer', 'social media trend',
  'real estate listing', 'top 10', 'ranked:', 'best restaurants',
];

// Exclusion (Hebrew)
const EXCLUDE_HE = [
  'כוכב', 'ידוענים', 'בידור', 'פנאי', 'ספורט', 'כדורגל', 'כדורסל',
  'טניס', 'גולף', 'אולימפיאדה', 'ליגת האלופות', 'סרט', 'מוזיקה',
  'אלבום', 'הופעה', 'תוכנית', 'מתכון', 'אוכל', 'נסיעות', 'חופשה',
  'הורוסקופ', 'מזל', 'אופנה', 'יופי',
];

const MIN_IMPORTANCE_SCORE = 2;

function scoreArticle(title) {
  const lower = title.toLowerCase();
  let score = 0;

  for (const kw of IMPORTANT_EN) {
    if (lower.includes(kw)) score += 2;
  }
  for (const kw of IMPORTANT_HE) {
    if (title.includes(kw)) score += 2;
  }
  for (const kw of EXCLUDE_EN) {
    if (lower.includes(kw)) score -= 10;
  }
  for (const kw of EXCLUDE_HE) {
    if (title.includes(kw)) score -= 10;
  }

  return score;
}

function filterByImportance(articles) {
  return articles
    .map(a => ({ ...a, importanceScore: scoreArticle(a.title) }))
    .filter(a => a.importanceScore >= MIN_IMPORTANCE_SCORE);
}

module.exports = { filterByImportance, scoreArticle };
