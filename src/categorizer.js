/**
 * Category assignment.
 * Each article is assigned to one of five categories based on title keywords
 * and the source's country of origin.
 */

const CATEGORIES = {
  ISRAEL_SECURITY: 'Israel Security',
  ISRAEL_POLITICS: 'Israel Politics',
  ISRAEL_ECONOMY: 'Israel Economy',
  GLOBAL_SECURITY: 'Global Security / World Affairs',
  GLOBAL_ECONOMY: 'Global Economy',
};

// These keywords strongly suggest Israel-specific security content
const IL_SECURITY_KW = [
  'idf', 'hamas', 'hezbollah', 'hizbollah', 'gaza', 'rafah', 'khan yunis',
  'west bank', 'jenin', 'ramallah', 'iron dome', 'david\'s sling',
  'islamic jihad', 'october 7', 'kibbutz', 'nova festival', 'hostage',
  'hostages', 'ceasefire deal', 'captive', 'captured soldier',
  // Hebrew
  'חמאס', 'חיזבאללה', 'עזה', 'רפח', 'ג\'יהאד', 'ח\'אן יונס',
  'כיפת ברזל', 'שומר חומה', 'גדה', 'ג\'נין', 'חטופ', 'שבוי',
];

// Israel political keywords
const IL_POLITICS_KW = [
  'netanyahu', 'gallant', 'yoav', 'knesset', 'israeli government',
  'israeli coalition', 'israeli court', 'israeli supreme court',
  'likud', 'yesh atid', 'lapid', 'gantz', 'bennett', 'herzog', 'smotrich',
  'ben gvir', 'haredi', 'judicial reform', 'state comptroller',
  // Hebrew
  'נתניהו', 'גלנט', 'כנסת', 'ממשלה ישראלית', 'קואליציה',
  'ליכוד', 'יש עתיד', 'לפיד', 'גנץ', 'בנט', 'הרצוג', 'סמוטריץ',
  'בן גביר', 'חרדים', 'רפורמה משפטית',
];

// Israel economy keywords
const IL_ECONOMY_KW = [
  'israeli economy', 'tel aviv stock', 'shekel', 'bank of israel',
  'israeli gdp', 'israeli startup', 'hi-tech', 'hitech', 'israel tech',
  'tase', 'israeli bond', 'israeli budget', 'israeli deficit',
  // Hebrew
  'שקל', 'בנק ישראל', 'כלכלה ישראלית', 'הייטק', 'בורסה',
  'תל אביב בורסה', 'תקציב ישראל', 'תל"ג ישראל', 'גרעון',
];

// Global economy keywords (international)
const GLOBAL_ECONOMY_KW = [
  'federal reserve', 'fed rate', 'ecb rate', 'imf', 'world bank',
  'global gdp', 'global inflation', 'trade war', 'tariff',
  'g7 summit', 'g20 summit', 'oil price', 'brent crude', 'opec',
  'wall street', 'nasdaq', 'dow jones', 's&p 500', 'global recession',
  'china economy', 'eu economy', 'euro zone', 'crypto', 'bitcoin',
];

function categorize(articles) {
  return articles.map(a => ({ ...a, category: assignCategory(a) }));
}

function assignCategory(article) {
  const t = article.title.toLowerCase();
  const titleRaw = article.title;
  const isIsraeli = article.country === 'IL';

  const matches = (keywords) => keywords.some(kw => t.includes(kw) || titleRaw.includes(kw));

  // Israel Security: explicit keywords OR Israeli source + security context
  if (matches(IL_SECURITY_KW)) {
    return CATEGORIES.ISRAEL_SECURITY;
  }

  // Israel Economy (Israeli source or explicit Israel economy mention)
  if (isIsraeli && matches(IL_ECONOMY_KW)) {
    return CATEGORIES.ISRAEL_ECONOMY;
  }

  // Israel Politics: explicit keywords
  if (matches(IL_POLITICS_KW)) {
    return CATEGORIES.ISRAEL_POLITICS;
  }

  // Global Economy
  if (matches(GLOBAL_ECONOMY_KW)) {
    return CATEGORIES.GLOBAL_ECONOMY;
  }

  // Default fallback: Israeli source → Israel Politics; international → Global Security
  return isIsraeli ? CATEGORIES.ISRAEL_POLITICS : CATEGORIES.GLOBAL_SECURITY;
}

module.exports = { categorize, CATEGORIES };
