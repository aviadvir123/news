/**
 * Feed definitions.
 * Each source may list multiple feed URLs as fallbacks or category splits.
 * priority: 1 = top-tier, 2 = secondary (used in ranking/dedup tie-breaking)
 */
const FEEDS = [
  // ─── Israeli Sources ──────────────────────────────────────────────────────
  {
    id: 'ynet',
    name: 'Ynet',
    country: 'IL',
    priority: 1,
    urls: [
      'https://www.ynet.co.il/Integration/StoryRss2.xml',       // Hebrew main feed
      'https://www.ynetnews.com/Integration/StoryRss2.xml',     // English edition
    ],
  },
  {
    id: 'haaretz',
    name: 'Haaretz',
    country: 'IL',
    priority: 1,
    urls: [
      'https://www.haaretz.com/cmlink/1.628765',                // English main
      'https://www.haaretz.co.il/cmlink/1.534',                 // Hebrew main
    ],
  },
  {
    id: 'n12',
    name: 'N12',
    country: 'IL',
    priority: 2,
    urls: [
      'https://www.mako.co.il/rss/31750a2610f26110VgnVCM1000005201000aRCRD.xml',
      'https://www.n12.co.il/rss',
    ],
  },
  {
    id: 'kan',
    name: 'Kan News',
    country: 'IL',
    priority: 2,
    urls: [
      'https://www.kan.org.il/rss/',
    ],
  },
  {
    id: 'globes',
    name: 'Globes',
    country: 'IL',
    priority: 2,
    urls: [
      'https://www.globes.co.il/webservice/rss/rssfeeds.aspx?type=1',
    ],
  },
  {
    id: 'themarker',
    name: 'TheMarker',
    country: 'IL',
    priority: 2,
    urls: [
      'https://www.themarker.com/srv/themarker-rss',
      'https://www.themarker.com/cmlink/1.536',
    ],
  },

  // ─── International Sources ────────────────────────────────────────────────
  {
    id: 'reuters',
    name: 'Reuters',
    country: 'INTL',
    priority: 1,
    urls: [
      'https://feeds.reuters.com/reuters/topNews',
      'https://feeds.reuters.com/reuters/worldNews',
    ],
  },
  {
    id: 'ap',
    name: 'AP News',
    country: 'INTL',
    priority: 1,
    urls: [
      'https://feeds.apnews.com/rss/apf-topnews',
      'https://feeds.apnews.com/rss/apf-WorldNews',
    ],
  },
  {
    id: 'washpost',
    name: 'Washington Post',
    country: 'INTL',
    priority: 2,
    urls: [
      'https://feeds.washingtonpost.com/rss/world',
      'https://feeds.washingtonpost.com/rss/politics',
    ],
  },
  {
    id: 'nyt',
    name: 'New York Times',
    country: 'INTL',
    priority: 2,
    urls: [
      'https://rss.nytimes.com/services/xml/rss/nyt/World.xml',
      'https://rss.nytimes.com/services/xml/rss/nyt/Politics.xml',
    ],
  },
  {
    id: 'bbc',
    name: 'BBC News',
    country: 'INTL',
    priority: 1,
    urls: [
      'https://feeds.bbci.co.uk/news/world/rss.xml',
      'https://feeds.bbci.co.uk/news/rss.xml',
    ],
  },
];

module.exports = { FEEDS };
