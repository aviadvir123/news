/**
 * Personal News App — Frontend
 *
 * State (localStorage):
 *   lastVisit  — ISO timestamp of previous session start
 *   readIds    — array of article IDs marked as read
 *
 * Flow:
 *   1. Read previousLastVisit from storage, immediately write currentSessionStart
 *   2. Fetch articles from /api/news
 *   3. Filter: pubDate >= previousLastVisit (or 24h window on first visit)
 *   4. Remove articles whose ID is in readIds
 *   5. Render grouped by category, ranked by server score
 */

// ── Constants ─────────────────────────────────────────────────────────────────
const STATE_KEY = 'newsapp_v2';
const MAX_DISPLAY = 20;
const DEFAULT_LOOKBACK_MS = 24 * 60 * 60 * 1000; // 24 h on first visit
const MAX_LOOKBACK_MS = 72 * 60 * 60 * 1000;      // never look back more than 72 h

const CATEGORY_ORDER = [
  'Israel Security',
  'Global Security / World Affairs',
  'Israel Politics',
  'Israel Economy',
  'Global Economy',
];

const CATEGORY_CSS_CLASS = {
  'Israel Security':                'cat-israel-security',
  'Israel Politics':                'cat-israel-politics',
  'Israel Economy':                 'cat-israel-economy',
  'Global Security / World Affairs':'cat-global-security',
  'Global Economy':                 'cat-global-economy',
};

// ── State ─────────────────────────────────────────────────────────────────────
function loadState() {
  try {
    return JSON.parse(localStorage.getItem(STATE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveState(s) {
  localStorage.setItem(STATE_KEY, JSON.stringify(s));
}

// Capture previous lastVisit before overwriting it
const storedState = loadState();
const previousLastVisit = storedState.lastVisit || null;
const readIds = new Set(storedState.readIds || []);

// Record this session's start immediately
const sessionStart = new Date().toISOString();
saveState({ lastVisit: sessionStart, readIds: [...readIds] });

// ── Helpers ───────────────────────────────────────────────────────────────────
function markRead(id) {
  readIds.add(id);
  saveState({ lastVisit: sessionStart, readIds: [...readIds] });
}

function escHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function relativeTime(dateStr) {
  const ms = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(ms / 60_000);
  const hours = Math.floor(ms / 3_600_000);
  const days = Math.floor(ms / 86_400_000);
  if (mins < 1)  return 'just now';
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

function formatLastVisit(dateStr) {
  if (!dateStr) return 'First visit';
  const d = new Date(dateStr);
  const date = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `Since ${date} ${time}`;
}

function $(id) { return document.getElementById(id); }

// ── UI state helpers ──────────────────────────────────────────────────────────
function setLoading(on) {
  $('loading').classList.toggle('hidden', !on);
  $('refresh-btn').disabled = on;
  $('refresh-btn').classList.toggle('spinning', on);
}

function showError(msg) {
  const el = $('error-msg');
  el.textContent = msg;
  el.classList.remove('hidden');
}

function hideError() {
  $('error-msg').classList.add('hidden');
}

// ── Filtering ─────────────────────────────────────────────────────────────────
function getVisitCutoff() {
  if (!previousLastVisit) {
    return new Date(Date.now() - DEFAULT_LOOKBACK_MS);
  }
  const lastVisitDate = new Date(previousLastVisit);
  const maxLookback = new Date(Date.now() - MAX_LOOKBACK_MS);
  return lastVisitDate > maxLookback ? lastVisitDate : maxLookback;
}

function filterArticles(articles) {
  const cutoff = getVisitCutoff();
  return articles.filter(a => {
    if (readIds.has(a.id)) return false;           // already read
    if (new Date(a.pubDate) < cutoff) return false; // too old
    return true;
  });
}

// ── Rendering ─────────────────────────────────────────────────────────────────
function buildArticleEl(article) {
  const div = document.createElement('div');
  div.className = 'article';
  div.dataset.id = article.id;

  // Primary display text: AI summary if available, else translated headline
  const displayText = article.summary || article.title;

  // Tooltip: always show the original English headline (before translation/summarization)
  const originalEnglish = article.titleOriginal || (article.translated ? null : article.title);
  const tooltip = originalEnglish ? `title="${escHtml(originalEnglish)}"` : '';

  // Source badge: "Reuters + 2" when multiple sources covered the story
  const extraSources = (article.allSources?.length || 1) - 1;
  const sourcesLabel = extraSources > 0
    ? `${escHtml(article.source)} <span class="meta-extra-sources">+${extraSources}</span>`
    : escHtml(article.source);

  // All source names as tooltip on the source link
  const allSourcesTip = article.allSources?.length > 1
    ? `title="${escHtml(article.allSources.join(', '))}"`
    : '';

  div.innerHTML = `
    <p class="article-summary" dir="auto" ${tooltip}>${escHtml(displayText)}</p>
    <button class="mark-read-btn" data-id="${escHtml(article.id)}" aria-label="Mark as read">קרוא</button>
    <div class="article-meta">
      <a class="meta-source-link" href="${escHtml(article.link)}"
         target="_blank" rel="noopener noreferrer" ${allSourcesTip}>${sourcesLabel}</a>
      <span class="meta-sep">·</span>
      <span>${relativeTime(article.pubDate)}</span>
      ${article.summary ? `<span class="meta-sep">·</span><span class="meta-ai-badge" title="סיכום נוצר ע״י AI">AI ✦</span>` : ''}
    </div>
  `;

  div.querySelector('.mark-read-btn').addEventListener('click', e => {
    e.preventDefault();
    const id = e.currentTarget.dataset.id;
    markRead(id);
    const el = document.querySelector(`.article[data-id="${CSS.escape(id)}"]`);
    if (el) {
      el.classList.add('read');
      el.querySelector('.mark-read-btn').textContent = '✓';
    }
  });

  return div;
}

function renderNews(allArticles) {
  const container = $('news-container');
  container.innerHTML = '';

  const articles = filterArticles(allArticles).slice(0, MAX_DISPLAY);

  if (articles.length === 0) {
    const since = previousLastVisit
      ? `מאז ${formatLastVisit(previousLastVisit).replace('Since ', '')}`
      : 'ב-24 השעות האחרונות';
    container.innerHTML = `
      <div class="empty-state">
        אין כותרות חדשות משמעותיות ${since}.<br>
        בדוק שוב מאוחר יותר או לחץ רענן.
      </div>`;
    return;
  }

  // Stats bar
  const statsBar = document.createElement('div');
  statsBar.className = 'stats-bar';
  statsBar.innerHTML = `
    <span>${articles.length} כותרות</span>
    <button class="mark-all-btn">סמן הכל כנקרא</button>
  `;
  statsBar.querySelector('.mark-all-btn').addEventListener('click', () => {
    articles.forEach(a => markRead(a.id));
    document.querySelectorAll('.article').forEach(el => {
      el.classList.add('read');
      const btn = el.querySelector('.mark-read-btn');
      if (btn) btn.textContent = '✓';
    });
    statsBar.querySelector('.mark-all-btn').textContent = '✓ סומן';
  });
  container.appendChild(statsBar);

  // Group by category
  const grouped = Object.fromEntries(CATEGORY_ORDER.map(c => [c, []]));
  articles.forEach(a => {
    const cat = a.category || 'Global Security / World Affairs';
    (grouped[cat] || grouped['Global Security / World Affairs']).push(a);
  });

  // Render each non-empty category
  CATEGORY_ORDER.forEach(cat => {
    const items = grouped[cat];
    if (!items.length) return;

    const section = document.createElement('section');
    section.className = `category-section ${CATEGORY_CSS_CLASS[cat] || ''}`;

    const header = document.createElement('div');
    header.className = 'category-header';
    header.innerHTML = `
      <div class="category-dot" aria-hidden="true"></div>
      <span class="category-label">${escHtml(cat)}</span>
    `;
    section.appendChild(header);

    items.forEach(a => section.appendChild(buildArticleEl(a)));
    container.appendChild(section);
  });
}

// ── Fetch ─────────────────────────────────────────────────────────────────────
async function fetchNews(force = false) {
  setLoading(true);
  hideError();

  try {
    const url = force ? '/api/news?force=1' : '/api/news';
    const res = await fetch(url);

    if (!res.ok) throw new Error(`Server returned ${res.status}`);

    const data = await res.json();
    renderNews(data.articles || []);

    console.log(
      `[app] Received ${data.articles?.length ?? 0} articles. ` +
      `fromCache=${data.fromCache}, fetchedAt=${data.fetchedAt}`
    );
  } catch (err) {
    console.error('[app] Fetch error:', err);
    showError(`Could not load headlines: ${err.message}`);
  } finally {
    setLoading(false);
  }
}

// ── Init ──────────────────────────────────────────────────────────────────────
function init() {
  $('last-visit-label').textContent = formatLastVisit(previousLastVisit);
  $('refresh-btn').addEventListener('click', () => fetchNews(true));
  fetchNews();
}

document.addEventListener('DOMContentLoaded', init);
