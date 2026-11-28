import {
  getSkyBlockDate,
  getSkyBlockEvents,
  getYearCalendarGrid,
  formatCountdown,
  REAL_SB_YEAR_MS
} from './calendar.js';
import { getIcon } from './icons.js';
import { getLocalizedMayorsCatalog } from './mayorsData.js';
import {
  getLang,
  setLang,
  getLocale,
  t,
  translatePerk,
  applyDomTranslations
} from './i18n.js';

const state = {
  activeTab: 'overview',
  overviewStatus: 'hud.connecting',
  refreshMayorModal: null,
  reportError: null,
  eventFilter: 'all',
  dwarvenZone: 'all',
  dwarvenEvent: 'all',
  dwarvenSearch: '',
  election: null,
  fireSales: null,
  bazaar: null,
  flips: null,
  lobbies: [],
  dwarvenCatalog: {},
  notificationsEnabled: false,
  notifiedKeys: new Set()
};

const ZONE_EVENTS = {
  dwarven_mines: [
    ['2x_powder', '2x Powder'],
    ['gone_with_the_wind', 'Gone With The Wind'],
    ['better_together', 'Better Together'],
    ['raffle', 'Raffle'],
    ['goblin_raid', 'Goblin Raid'],
    ['mithril_gourmand', 'Mithril Gourmand']
  ],
  crystal_hollows: [
    ['2x_powder', '2x Powder'],
    ['gone_with_the_wind', 'Gone With The Wind'],
    ['better_together', 'Better Together']
  ]
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatNumber(n) {
  if (n == null || Number.isNaN(Number(n))) return '--';
  return new Intl.NumberFormat(getLocale()).format(Math.round(Number(n)));
}

function formatDecimal(number, maximumFractionDigits, minimumFractionDigits = 0) {
  return new Intl.NumberFormat(getLocale(), { maximumFractionDigits, minimumFractionDigits }).format(number);
}

function formatCoins(n) {
  if (n == null || Number.isNaN(Number(n))) return '--';
  const num = Number(n);
  if (num >= 1_000_000) return `${formatDecimal(num / 1_000_000, 2, 2)}M`;
  if (num >= 1_000) return `${formatDecimal(num / 1_000, 1, 1)}k`;
  return formatDecimal(num, 1, 1);
}

function formatLocalTime(ms) {
  return new Intl.DateTimeFormat(getLocale(), {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(ms));
}

function showToast(message) {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function switchTab(tabId) {
  state.activeTab = tabId;
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${tabId}`);
  });
  if (tabId === 'economy') {
    if (!state.bazaar) loadBazaar();
    if (!state.flips) loadBazaarFlips();
  }
}

async function fetchJson(url, options) {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) {
    throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { code: data.code });
  }
  return data;
}

async function loadOverview() {
  try {
    const data = await fetchJson('/api/skyblock/overview');
    state.election = data.election;
    state.fireSales = data.fireSales;
    state.lobbies = data.lobbies || [];
    state.dwarvenCatalog = data.dwarvenCatalog || {};
    state.overviewStatus = data.election?.unavailable
      ? 'api.offline'
      : data.election?.stale ? 'api.cache' : 'api.live';
  } catch {
    state.overviewStatus = 'api.error';
  }
  renderAll();
}

function renderApiStatus() {
  const status = state.overviewStatus;
  const unavailable = status === 'api.offline' || status === 'api.error';
  const dot = document.getElementById('api-status-dot');
  const warning = document.getElementById('api-warning-banner');
  dot.classList.toggle('offline', unavailable);
  dot.classList.toggle('online', !unavailable && status !== 'hud.connecting');
  document.getElementById('api-status-text').textContent = t(status);
  warning.classList.toggle('hidden', !unavailable);
  if (unavailable) {
    warning.textContent = t(status === 'api.offline' ? 'api.hypixelUnavailable' : 'api.overviewError');
  }
}

async function loadBazaar() {
  state.bazaar = { loading: true };
  renderBazaar();
  try {
    state.bazaar = await fetchJson('/api/skyblock/bazaar');
  } catch {
    state.bazaar = { unavailable: true };
  }
  renderBazaar();
}

async function loadBazaarFlips() {
  state.flips = { loading: true };
  renderBazaarFlips();

  try {
    const budget = document.getElementById('flip-budget')?.value || '10000000';
    const tax = document.getElementById('flip-tax')?.value || '0.0125';
    const minVolume = document.getElementById('flip-volume')?.value || '5000';
    const sort = document.getElementById('flip-sort')?.value || 'profit';
    const search = document.getElementById('flip-search')?.value || '';

    const params = new URLSearchParams({ budget, tax, minVolume, sort, search, limit: '50' });
    state.flips = await fetchJson(`/api/skyblock/bazaar/flips?${params.toString()}`);
  } catch {
    state.flips = { unavailable: true };
  }
  renderBazaarFlips();
}

function connectLobbyStream() {
  if (typeof EventSource === 'undefined') return;
  const es = new EventSource('/api/lobbies/stream');
  es.onmessage = (evt) => {
    try {
      const payload = JSON.parse(evt.data);
      if (Array.isArray(payload.lobbies)) {
        const prevPowderIds = new Set(
          state.lobbies.filter((l) => l.eventId === '2x_powder' && !l.isDemo).map((l) => l.serverId)
        );
        state.lobbies = payload.lobbies;
        for (const lobby of state.lobbies) {
          if (lobby.eventId === '2x_powder' && !lobby.isDemo && !prevPowderIds.has(lobby.serverId)) {
            triggerNotification(
              t('dwarven.powderNotification', { server: lobby.serverId }),
              t('dwarven.notificationTime', { zone: lobby.zoneName, time: formatCountdown(lobby.remainingMs) })
            );
          }
        }
        renderDwarvenSection();
        renderOverviewDwarven();
      }
    } catch {
      // ignore malformed frame
    }
  };
}

function triggerNotification(title, body) {
  if (!state.notificationsEnabled || typeof Notification === 'undefined') return;
  if (Notification.permission === 'granted') {
    new Notification(title, { body });
  }
}

function renderClockAndTick() {
  const now = Date.now();
  const sb = getSkyBlockDate(now);

  const date = t('clock.year', { year: sb.year, month: getLang() === 'es' ? sb.monthEs : sb.monthName });
  const clock = { date, day: sb.day, time: sb.formattedTime };
  document.getElementById('sb-clock-text').textContent = t('clock.hud', clock);
  document.getElementById('overview-real-time').textContent = new Date(now).toLocaleTimeString(getLocale());
  document.getElementById('overview-sb-date').textContent = date;
  document.getElementById('overview-sb-sub').textContent = t('clock.inGame', clock);

  const yearPct = Math.min(100, Math.max(0, ((now - sb.yearStartMs) / REAL_SB_YEAR_MS) * 100));
  document.getElementById('overview-year-pct').textContent = `${formatDecimal(yearPct, 1)}%`;
  document.getElementById('overview-year-bar').style.width = `${yearPct}%`;

  // Live events and countdowns
  const events = getSkyBlockEvents(now, state.election?.unavailable ? null : state.election);
  renderEventsGrid('overview-events-grid', events.slice(0, 6), now);

  let filtered = events;
  if (state.eventFilter === 'active') {
    filtered = events.filter((e) => e.isActive);
  } else if (state.eventFilter !== 'all') {
    filtered = events.filter((e) => e.category === state.eventFilter);
  }
  renderEventsGrid('all-events-grid', filtered, now);

  // Dark Auction reminder
  const da = events.find((e) => e.id === 'dark_auction');
  if (da && !da.isActive) {
    const diff = da.startMs - now;
    if (diff > 0 && diff <= 120_000) {
      const key = `da-${da.startMs}`;
      if (!state.notifiedKeys.has(key)) {
        state.notifiedKeys.add(key);
        triggerNotification(t('hud.auctionAlert'), t('hud.auctionLocation'));
      }
    }
  }

  // Update the lobby countdowns once per second
  renderDwarvenCountdownsOnly(now);
}

function renderEventsGrid(containerId, list, now) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const lang = getLang();

  if (!list.length) {
    el.innerHTML = `<div class="empty-state"><p class="muted">${escapeHtml(t('events.empty'))}</p></div>`;
    return;
  }

  el.innerHTML = list
    .map((ev) => {
      const evName = lang === 'en' && ev.nameEn ? ev.nameEn : ev.name;
      const evCat = lang === 'en' && ev.categoryEn ? ev.categoryEn : ev.category;
      const evDesc = lang === 'en' && ev.descriptionEn ? ev.descriptionEn : ev.description;
      const evSched = lang === 'en' && ev.sbScheduleEn ? ev.sbScheduleEn : ev.sbSchedule;
      const remaining = ev.isActive ? ev.endMs - now : ev.startMs - now;
      const badge = ev.isActive
        ? `<span class="tag tag-live">${escapeHtml(t('events.activeBadge'))}</span>`
        : `<span class="tag">${escapeHtml(evSched)}</span>`;
      const footerLabel = ev.isActive ? t('events.endsIn') : t('events.startsIn');
      const targetTime = ev.isActive ? ev.endMs : ev.startMs;
      const countdown = formatCountdown(remaining);
      const deadline = t(ev.isActive ? 'events.endsAt' : 'events.startsAt', { time: formatLocalTime(targetTime) });

      return `
        <article class="event-card ${ev.isActive ? 'is-active' : ''}" style="--event-color:${ev.color};">
          <div class="event-title-wrap">
            <div class="event-icon" aria-hidden="true">
              ${getIcon(ev.icon)}
            </div>
            <div>
              <h3 class="event-name">${escapeHtml(evName)}</h3>
              <div class="event-meta">
                <span class="event-cat">${escapeHtml(evCat)}${ev.mayorSource ? ` · ${escapeHtml(t('events.byMayor'))}` : ''}</span>
                ${badge}
              </div>
            </div>
          </div>
          <p class="event-desc">${escapeHtml(evDesc)}</p>
          <div class="event-footer">
            <span class="countdown event-accent" aria-label="${escapeHtml(footerLabel)} ${countdown}">
              ${countdown}
            </span>
            <time class="event-time" datetime="${new Date(targetTime).toISOString()}">${escapeHtml(deadline)}</time>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderCalendarGrid() {
  const sb = getSkyBlockDate(Date.now());
  document.getElementById('calendar-year-num').textContent = sb.year;
  const grid = getYearCalendarGrid(sb.year);
  const isSpanish = getLang() === 'es';

  document.getElementById('year-calendar-grid').innerHTML = grid
    .map((m) => {
      const isCurrent = m.id === sb.month;
      return `
        <article class="month-card ${isCurrent ? 'current-month' : ''}">
          <div class="month-title">
            <span class="event-accent" style="--event-color:${m.color};">${escapeHtml(isSpanish ? m.es : m.name)}</span>
            ${isCurrent
              ? `<span class="tag tag-mithril">${escapeHtml(t('events.currentMonth'))}</span>`
              : `<span class="muted mono" style="font-size:0.75rem;">${escapeHtml(t('events.monthNumber', { month: m.id }))}</span>`}
          </div>
          <div class="muted mono" style="font-size:0.72rem;margin-top:2px;">${formatLocalTime(m.startMs)}</div>
          <ul class="month-events">
            ${m.events
              .map(
                (ev) => `
                  <li class="month-event-item">
                    <span class="event-accent" style="--event-color:${ev.color};">${escapeHtml(isSpanish ? ev.name : ev.nameEn ?? ev.name)}</span>
                    <span class="mono muted">${escapeHtml(t('events.calendarDays', { days: ev.days }))}</span>
                  </li>
                `
              )
              .join('')}
          </ul>
        </article>
      `;
    })
    .join('');
}

function renderMayorSection() {
  const mini = document.getElementById('overview-mayor-body');
  const detail = document.getElementById('mayor-detail-body');
  const candidatesBody = document.getElementById('election-candidates-body');
  const electionYearBadge = document.getElementById('election-year-badge');
  const electionVotes = document.getElementById('election-total-votes');
  const electionUpdated = document.getElementById('election-updated');

  const data = state.election;
  electionUpdated.textContent = '--';
  if (!data || data.unavailable || !data.mayor) {
    electionYearBadge.textContent = t('mayors.elections');
    electionVotes.textContent = '--';
    if (state.overviewStatus === 'hud.connecting') {
      mini.textContent = detail.textContent = t('mayors.loadingMayor');
      candidatesBody.textContent = t('mayors.loadingCandidates');
      return;
    }
    const msg = `<p class="muted">${escapeHtml(t('mayors.unavailable'))}</p>`;
    mini.innerHTML = msg;
    detail.innerHTML = msg;
    candidatesBody.innerHTML = msg;
    return;
  }

  const lang = getLang();
  const { mayor, current, lastUpdated } = data;
  if (lastUpdated) {
    electionUpdated.textContent = t('mayors.updated', { time: new Date(lastUpdated).toLocaleTimeString(getLocale()) });
  }

  const mayorPerks = (mayor.perks || []).map((p) => translatePerk(p, lang));
  const ministerPerkTranslated = mayor.minister?.perk ? translatePerk(mayor.minister.perk, lang) : null;

  // Overview card
  mini.innerHTML = `
    <div class="mayor-header">
      <div class="mayor-avatar">${escapeHtml(mayor.name.charAt(0))}</div>
      <div>
        <h3>${escapeHtml(mayor.name)}</h3>
        <span class="muted" style="font-size:0.8rem;">${escapeHtml(t('mayors.activePerksCount', { count: mayorPerks.length }))}${mayor.minister ? ` · ${escapeHtml(t('mayors.minister'))}: ${escapeHtml(mayor.minister.name)}` : ''}</span>
      </div>
    </div>
    <div class="perk-list">
      ${mayorPerks
        .slice(0, 2)
        .map((p) => `<div class="perk-item"><div class="perk-name">${escapeHtml(p.name)}</div></div>`)
        .join('')}
    </div>
  `;

  // Current administration details
  detail.innerHTML = `
    <div class="mayor-header">
      <div class="mayor-avatar">${escapeHtml(mayor.name.charAt(0))}</div>
      <div>
        <h3>${escapeHtml(mayor.name)}</h3>
        <span class="muted">${escapeHtml(t('mayors.inOffice'))}</span>
      </div>
    </div>
    <div class="perk-list">
      ${mayorPerks
        .map(
          (p) => `
            <div class="perk-item">
              <div class="perk-name">${escapeHtml(p.name)}</div>
              <div class="perk-desc">${escapeHtml(p.description)}</div>
            </div>
          `
        )
        .join('')}
    </div>
    ${
      mayor.minister
        ? `
          <div class="minister-box">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <strong>${escapeHtml(t('mayors.minister'))}: ${escapeHtml(mayor.minister.name)}</strong>
              <span class="tag tag-mithril">${escapeHtml(t('mayors.ministerPerk'))}</span>
            </div>
            ${
              ministerPerkTranslated
                ? `<div class="perk-name">${escapeHtml(ministerPerkTranslated.name)}</div><div class="perk-desc">${escapeHtml(ministerPerkTranslated.description)}</div>`
                : `<div class="muted">${escapeHtml(t('mayors.noActivePerk'))}</div>`
            }
          </div>
        `
        : ''
    }
  `;

  if (!current || !current.candidates?.length) {
    electionYearBadge.textContent = t('mayors.electionsClosed');
    electionVotes.textContent = t('mayors.electionsSoon');
    candidatesBody.innerHTML = `<p class="muted">${escapeHtml(t('mayors.electionsClosedDesc'))}</p>`;
  } else {
    electionYearBadge.textContent = t('mayors.electionYear', { year: current.year });
    electionVotes.textContent = t('mayors.votes', { count: formatNumber(current.totalVotes) });
    candidatesBody.innerHTML = `
      <p class="muted" style="margin:0 0 10px;font-size:0.8rem;">${t('mayors.clickCandidateHint')}</p>
      <div class="candidate-list">
        ${current.candidates
          .map((c, idx) => {
            const cPerks = (c.perks || []).map((p) => translatePerk(p, lang));
            return `
              <div class="candidate-card clickable-card ${idx === 0 ? 'leader' : ''}" data-candidate-key="${escapeHtml(c.key)}" role="button" tabindex="0">
                <div class="candidate-top">
                  <div>
                    <strong>#${idx + 1} ${escapeHtml(c.name)}</strong>
                    ${idx === 0 ? `<span class="tag tag-gold" style="margin-left:6px;">${escapeHtml(t('mayors.leader'))}</span>` : ''}
                    ${idx === 1 ? `<span class="tag tag-mithril" style="margin-left:6px;">${escapeHtml(t('mayors.possibleMinister'))}</span>` : ''}
                  </div>
                  <span class="mono">${formatNumber(c.votes)} (${formatDecimal(c.voteShare, 1)}%)</span>
                </div>
                <div class="progress-bar">
                  <div class="progress-fill ${idx === 0 ? 'fill-gold' : 'fill-purple'}" style="width:${c.voteShare}%"></div>
                </div>
                <div class="muted candidate-perks">
                  ${cPerks.map((p) => `• ${escapeHtml(p.name)}${p.minister ? ` <span class="text-mithril">(${escapeHtml(t('mayors.minister'))})</span>` : ''}`).join(' &nbsp; ')}
                </div>
                <div class="card-hint">${escapeHtml(t('mayors.cardHint'))}</div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;

    candidatesBody.querySelectorAll('[data-candidate-key]').forEach((card) => {
      const open = () => {
        const idx = current.candidates.findIndex((c) => c.key === card.dataset.candidateKey);
        if (idx >= 0) openCandidateModal(current.candidates[idx], idx + 1, current.year);
      };
      card.addEventListener('click', open);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });
  }
}

function renderMayorsEncyclopedia() {
  const catalog = getLocalizedMayorsCatalog();
  const encycEl = document.getElementById('mayors-encyclopedia');
  encycEl.innerHTML = catalog.map(
    (m) => `
      <article class="card clickable-card" style="--event-color:${m.color};" data-encyclopedia-key="${escapeHtml(m.key)}" role="button" tabindex="0">
        <div class="catalog-heading">
          <strong>${escapeHtml(m.name)}</strong>
          <span class="tag tag-accent">${escapeHtml(m.role)}</span>
        </div>
        <p class="muted catalog-summary">${escapeHtml(m.summary)}</p>
        <div class="card-hint">${escapeHtml(t('mayors.cardHint'))}</div>
      </article>
    `
  ).join('');

  encycEl.querySelectorAll('[data-encyclopedia-key]').forEach((card) => {
    const open = () => {
      const mayorSpec = catalog.find((m) => m.key === card.dataset.encyclopediaKey);
      if (mayorSpec) openEncyclopediaMayorModal(mayorSpec);
    };
    card.addEventListener('click', open);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
    });
  });
}

function renderOverviewDwarven() {
  const active = state.lobbies.filter((l) => Date.now() < l.expiresAt);
  const powderCount = active.filter((l) => l.eventId === '2x_powder').length;
  document.getElementById('nav-dwarven-count').textContent = active.length;

  const container = document.getElementById('overview-dwarven-body');
  if (!active.length) {
    container.innerHTML = `
      <h3>${escapeHtml(t('overview.noLobbiesTitle'))}</h3>
      <p class="muted" style="margin:0 0 12px;font-size:0.84rem;">
        ${escapeHtml(t('overview.noLobbiesDesc'))}
      </p>
      <button class="btn btn-ghost btn-sm" id="overview-go-report">${escapeHtml(t('overview.reportBtn'))}</button>
    `;
    document.getElementById('overview-go-report')?.addEventListener('click', openReportModal);
    return;
  }

  const top = active[0];
  container.innerHTML = `
    <h3>${escapeHtml(t(active.length === 1 ? 'overview.activeServer' : 'overview.activeServers', { count: active.length }))}</h3>
    <p class="muted" style="margin:0 0 10px;font-size:0.84rem;">
      ${powderCount > 0 ? `<strong class="text-mithril">${escapeHtml(t('overview.powderActive', { count: powderCount }))}</strong>` : escapeHtml(t('overview.communityEvents'))}
    </p>
    <div class="stat-row">
      <div>
        <div class="mono" style="font-weight:700;">${escapeHtml(top.serverId)}</div>
        <div class="muted" style="font-size:0.76rem;">${escapeHtml(top.eventName)} · ${escapeHtml(top.zoneName)}</div>
      </div>
      <span class="countdown event-accent" data-lobby-timer="${top.expiresAt}" style="--event-color:${top.eventColor};">
        ${formatCountdown(top.expiresAt - Date.now())}
      </span>
    </div>
  `;
}

function renderDwarvenSection() {
  const now = Date.now();
  const grid = document.getElementById('dwarven-lobbies-grid');
  const query = state.dwarvenSearch.trim().toLowerCase();

  const filtered = state.lobbies.filter((l) => {
    if (now >= l.expiresAt + 15_000) return false;
    if (state.dwarvenZone !== 'all' && l.zone !== state.dwarvenZone) return false;
    if (state.dwarvenEvent !== 'all' && l.eventId !== state.dwarvenEvent) return false;
    if (query && !l.serverId.toLowerCase().includes(query) && !l.eventName.toLowerCase().includes(query)) {
      return false;
    }
    return true;
  });

  const hasDemo = state.lobbies.some((l) => l.isDemo);
  const demoBtn = document.getElementById('btn-toggle-demo');
  demoBtn.textContent = t(hasDemo ? 'dwarven.clearDemo' : 'dwarven.loadDemo');

  if (!filtered.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <h3 style="margin:0 0 6px;">${escapeHtml(t('dwarven.emptyTitle'))}</h3>
        <p class="muted" style="margin:0 0 14px;">
          ${escapeHtml(t('dwarven.emptyDesc'))}
        </p>
        <button class="btn btn-primary btn-sm" id="empty-report-btn">${escapeHtml(t('dwarven.emptyBtn'))}</button>
      </div>
    `;
    document.getElementById('empty-report-btn')?.addEventListener('click', openReportModal);
    return;
  }

  grid.innerHTML = filtered
    .map((l) => {
      const rem = Math.max(0, l.expiresAt - now);
      const isExpired = rem <= 0;
      const isPowder = l.eventId === '2x_powder';
      const eventType = {
        Passive: t('dwarven.passive'), Pasivo: t('dwarven.passive'),
        Active: t('dwarven.active'), Activo: t('dwarven.active')
      }[l.eventType] ?? l.eventType;
      const reporter = ['Community', 'Comunidad'].includes(l.reporter) ? t('dwarven.community') : l.reporter;
      const note = l.isDemo && l.noteEs && getLang() === 'es' ? l.noteEs : l.note;
      return `
        <article class="lobby-card ${isPowder ? 'is-powder' : ''}" style="--event-color:${l.eventColor};">
          <div class="card-header" style="margin-bottom:4px;">
            <div>
              <span class="lobby-server-id">${escapeHtml(l.serverId)}</span>
              ${l.isDemo ? '<span class="tag tag-demo" style="margin-left:6px;">DEMO</span>' : ''}
            </div>
            <span class="tag tag-accent">
              ${escapeHtml(l.eventName)}
            </span>
          </div>
          <div class="muted stat-row">
            <span>${escapeHtml(l.zoneName)} · ${escapeHtml(eventType)}</span>
            <span>${escapeHtml(t('dwarven.reportedBy', { reporter, count: l.confirmations || 1 }))}</span>
          </div>
          ${note ? `<p class="muted" style="margin:0;font-size:0.82rem;">"${escapeHtml(note)}"</p>` : ''}
          <div class="stat-row">
            <span class="muted" style="font-size:0.8rem;">${escapeHtml(t(isExpired ? 'dwarven.finished' : 'dwarven.remaining'))}</span>
            <span class="countdown ${isExpired ? 'text-danger' : 'event-accent'}" data-lobby-timer="${l.expiresAt}">
              ${isExpired ? '00m 00s' : formatCountdown(rem)}
            </span>
          </div>
          <div class="lobby-actions">
            <button class="btn btn-ghost btn-sm" data-copy-id="${escapeHtml(l.serverId)}">${escapeHtml(t('dwarven.copyId'))}</button>
            <button class="btn btn-ghost btn-sm" data-confirm-id="${escapeHtml(l.serverId)}">${escapeHtml(t('dwarven.confirm'))}</button>
            <button class="btn btn-ghost btn-sm text-danger" data-delete-id="${escapeHtml(l.serverId)}" title="${escapeHtml(t('dwarven.delete'))}" aria-label="${escapeHtml(t('dwarven.delete'))}">✕</button>
          </div>
        </article>
      `;
    })
    .join('');

  grid.querySelectorAll('[data-copy-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.copyId;
      try {
        await navigator.clipboard.writeText(id);
        showToast(t('dwarven.copied', { id }));
      } catch {
        showToast(t('dwarven.copyFailed', { id }));
      }
    });
  });

  grid.querySelectorAll('[data-confirm-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const res = await fetchJson(`/api/lobbies/${encodeURIComponent(btn.dataset.confirmId)}/confirm`, {
          method: 'POST'
        });
        state.lobbies = res.lobbies;
        renderDwarvenSection();
        showToast(t('dwarven.confirmed', { id: btn.dataset.confirmId }));
      } catch {
        showToast(t('dwarven.confirmFailed'));
      }
    });
  });

  grid.querySelectorAll('[data-delete-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const res = await fetchJson(`/api/lobbies/${encodeURIComponent(btn.dataset.deleteId)}`, {
          method: 'DELETE'
        });
        state.lobbies = res.lobbies;
        renderDwarvenSection();
        renderOverviewDwarven();
      } catch {
        showToast(t('dwarven.deleteFailed'));
      }
    });
  });
}

function renderDwarvenCountdownsOnly(now) {
  document.querySelectorAll('[data-lobby-timer]').forEach((el) => {
    const expiresAt = Number(el.dataset.lobbyTimer);
    const rem = Math.max(0, expiresAt - now);
    el.textContent = rem <= 0 ? '00m 00s' : formatCountdown(rem);
  });
}

function renderEconomy() {
  const fsGrid = document.getElementById('firesales-grid');
  const fs = state.fireSales;
  const now = Date.now();

  if (!fs || fs.unavailable || !fs.sales?.length) {
    const message = !fs || fs.unavailable ? 'economy.fireSalesUnavailable' : 'economy.noFireSales';
    fsGrid.innerHTML = `<div class="empty-state"><p class="muted">${escapeHtml(t(message))}</p></div>`;
  } else {
    fsGrid.innerHTML = fs.sales
      .map((s) => {
        const target = s.isActive ? s.end : s.start;
        return `
          <article class="event-card ${s.isActive ? 'is-active' : ''}">
            <div class="event-top">
              <div>
                <h3 class="event-name">${escapeHtml(s.itemId.replace(/_/g, ' '))}</h3>
                <span class="event-cat">${escapeHtml(t('economy.saleDetails', { amount: formatNumber(s.amount), price: formatNumber(s.price) }))}</span>
              </div>
              <span class="tag ${s.isActive ? 'tag-live' : 'tag-gold'}">${escapeHtml(t(s.isActive ? 'events.activeBadge' : 'events.upcoming'))}</span>
            </div>
            <div class="event-footer">
              <span class="muted">${escapeHtml(t(s.isActive ? 'events.endsAt' : 'events.startsAt', { time: formatLocalTime(target) }))}</span>
              <span class="countdown text-gold">${formatCountdown(target - now)}</span>
            </div>
          </article>
        `;
      })
      .join('');
  }

  renderBazaar();
}

function renderBazaar() {
  const grid = document.getElementById('bazaar-grid');
  if (!state.bazaar) return;
  if (state.bazaar.loading || state.bazaar.unavailable) {
    const message = state.bazaar.loading ? 'economy.loadingBazaar' : 'economy.bazaarUnavailable';
    grid.innerHTML = `<div class="empty-state"><p class="muted">${escapeHtml(t(message))}</p></div>`;
    return;
  }
  const economyLabel = t('economy.categoryEconomy');
  const specialLabel = t('economy.categorySpecial');
  const categoryLabels = { Economy: economyLabel, Economía: economyLabel, Special: specialLabel, Especial: specialLabel };
  grid.innerHTML = (state.bazaar.items || [])
    .map(
      (item) => `
        <article class="bazaar-card">
          <div class="stat-row">
            <strong>${escapeHtml(item.name)}</strong>
            <span class="tag tag-mithril">${escapeHtml(categoryLabels[item.category] ?? item.category)}</span>
          </div>
          <div class="bazaar-prices">
            <div class="price-box">
              <div class="price-label">Insta-Buy</div>
              <div class="price-val text-gold">${formatCoins(item.buyPrice)}</div>
            </div>
            <div class="price-box">
              <div class="price-label">Insta-Sell</div>
              <div class="price-val text-positive">${formatCoins(item.sellPrice)}</div>
            </div>
          </div>
        </article>
      `
    )
    .join('');
}

function renderWebhookSnippet() {
  const origin = window.location.origin;
  document.getElementById('webhook-snippet').textContent =
`curl -X POST ${origin}/api/lobbies/report \\
  -H "Content-Type: application/json" \\
  -d '{
    "serverId": "mini142A",
    "zone": "dwarven_mines",
    "eventId": "2x_powder",
    "remainingSec": 900,
    "reporter": "${t('dwarven.examplePlayer')}"
  }'`;
}

function renderAll() {
  renderApiStatus();
  renderClockAndTick();
  renderCalendarGrid();
  renderMayorSection();
  renderOverviewDwarven();
  renderDwarvenSection();
  renderEconomy();
  renderBazaarFlips();
  renderWebhookSnippet();
}

function renderBazaarFlips() {
  const tbody = document.getElementById('flipper-tbody');
  const meta = document.getElementById('flipper-meta');
  if (!state.flips || state.flips.loading || state.flips.unavailable) {
    const message = state.flips?.unavailable ? 'economy.flipsUnavailable' : 'economy.loadingFlips';
    meta.textContent = t(message);
    tbody.innerHTML = `<tr><td colspan="8" class="muted" style="text-align:center;padding:24px;">${escapeHtml(t(message))}</td></tr>`;
    return;
  }

  const flips = state.flips.flips || [];
  meta.textContent = t('economy.flipSummary', { total: formatNumber(state.flips.totalProducts), count: flips.length });

  if (!flips.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="muted" style="text-align:center;padding:24px;">${escapeHtml(t('economy.noFlips'))}</td></tr>`;
    return;
  }

  tbody.innerHTML = flips
    .map(
      (f) => `
        <tr>
          <td>
            <strong>${escapeHtml(f.name)}</strong>
            ${f.manipulationRisk ? `<span class="flip-warn" title="${escapeHtml(t('economy.spreadHint'))}">${escapeHtml(t('economy.spreadRisk'))}</span>` : ''}
            <div class="muted mono" style="font-size:0.71rem;">${escapeHtml(f.id)}</div>
          </td>
          <td class="mono">${formatCoins(f.buyOrderPrice)}</td>
          <td class="mono">${formatCoins(f.sellOfferPrice)}</td>
          <td class="mono text-positive">+${formatCoins(f.margin)}</td>
          <td class="mono ${f.roiPct >= 10 ? 'text-gold' : 'muted'}">${formatDecimal(f.roiPct, 2, 2)}%</td>
          <td class="mono muted">${formatNumber(f.weeklyTurnover)}</td>
          <td class="mono">${formatNumber(f.suggestedQty)}</td>
          <td class="mono text-mithril">+${formatCoins(f.estimatedProfit)}</td>
        </tr>
      `
    )
    .join('');
}

// Mayor and candidate dialogs
function openCandidateModal(candidate, rank, year) {
  state.refreshMayorModal = () => openCandidateModal(candidate, rank, year);
  const lang = getLang();
  document.getElementById('mayor-modal-title').textContent = candidate.name;
  document.getElementById('mayor-modal-subtitle').textContent =
    `#${rank} · ${t('mayors.electionYear', { year })} · ${t('mayors.votes', { count: formatNumber(candidate.votes) })} (${formatDecimal(candidate.voteShare, 1)}%)`;

  const translatedPerks = (candidate.perks || []).map((p) => translatePerk(p, lang));
  const rawMinisterPerk = candidate.ministerPerk || candidate.perks?.find((p) => p.minister) || null;
  const ministerPerk = rawMinisterPerk ? translatePerk(rawMinisterPerk, lang) : null;

  document.getElementById('mayor-modal-body').innerHTML = `
    <div class="mayor-role-section">
      <div class="mayor-role-title">
        <strong>${escapeHtml(t('mayors.ifMayor'))}</strong>
        <span class="tag tag-gold">${escapeHtml(t('mayors.activePerksCount', { count: translatedPerks.length }))}</span>
      </div>
      <div class="perk-list">
        ${translatedPerks
          .map(
            (p) => `
              <div class="perk-item">
                <div class="perk-name">${escapeHtml(p.name)}</div>
                <div class="perk-desc">${escapeHtml(p.description)}</div>
              </div>
            `
          )
          .join('')}
      </div>
    </div>

    <div class="mayor-role-section minister-section">
      <div class="mayor-role-title">
        <strong>${escapeHtml(t('mayors.ifMinister'))}</strong>
        <span class="tag tag-mithril">${escapeHtml(t('mayors.ministerPerk'))}</span>
      </div>
      ${
        ministerPerk
          ? `
            <div class="perk-item">
              <div class="perk-name">${escapeHtml(ministerPerk.name)}</div>
              <div class="perk-desc">${escapeHtml(ministerPerk.description)}</div>
            </div>
          `
          : `<p class="muted" style="margin:0;font-size:0.84rem;">${escapeHtml(t('mayors.noMinisterBallot'))}</p>`
      }
    </div>
  `;

  document.getElementById('mayor-modal').classList.remove('hidden');
}

function openEncyclopediaMayorModal(mayor) {
  state.refreshMayorModal = () => openEncyclopediaMayorModal(getLocalizedMayorsCatalog().find((entry) => entry.key === mayor.key));
  document.getElementById('mayor-modal-title').textContent = mayor.name;
  document.getElementById('mayor-modal-subtitle').textContent =
    `${mayor.isSpecial ? t('mayors.specialTag') : t('mayors.regularTag')} · ${mayor.role}`;

  // Show the current vote share when this mayor is on the ballot.
  const liveCandidate = state.election?.current?.candidates?.find(
    (c) => c.name.toLowerCase() === mayor.name.toLowerCase()
  );

  document.getElementById('mayor-modal-body').innerHTML = `
    <p class="muted" style="margin:0 0 10px;font-size:0.88rem;">${escapeHtml(mayor.summary)}</p>
    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
      ${(mayor.bestFor || []).map((tagText) => `<span class="tag tag-purple">${escapeHtml(tagText)}</span>`).join('')}
      ${liveCandidate ? `<span class="tag tag-live">${escapeHtml(t('mayors.inCurrentElection', { share: formatDecimal(liveCandidate.voteShare, 1) }))}</span>` : ''}
    </div>

    <div class="mayor-role-section">
      <div class="mayor-role-title">
        <strong>${escapeHtml(t('mayors.ifMayor'))}</strong>
        <span class="tag tag-gold">${escapeHtml(t('mayors.mainPerksCount', { count: mayor.mayorPerks.length }))}</span>
      </div>
      <div class="perk-list">
        ${mayor.mayorPerks
          .map(
            (p) => `
              <div class="perk-item">
                <div class="perk-name">${escapeHtml(p.name)}</div>
                <div class="perk-desc">${escapeHtml(p.description)}</div>
              </div>
            `
          )
          .join('')}
      </div>
    </div>

    <div class="mayor-role-section minister-section">
      <div class="mayor-role-title">
        <strong>${escapeHtml(t('mayors.ifMinister'))}</strong>
        <span class="tag tag-mithril">${escapeHtml(mayor.isSpecial ? t('mayors.notApplicable') : t('mayors.ministerSeat'))}</span>
      </div>
      ${
        mayor.ministerPerk
          ? `
            <div class="perk-item">
              <div class="perk-name">${escapeHtml(mayor.ministerPerk.name)}</div>
              <div class="perk-desc">${escapeHtml(mayor.ministerPerk.description)}</div>
            </div>
          `
          : `<p class="muted" style="margin:0;font-size:0.84rem;">${escapeHtml(t('mayors.specialNoMinister'))}</p>`
      }
    </div>
  `;

  document.getElementById('mayor-modal').classList.remove('hidden');
}

function closeMayorModal() {
  state.refreshMayorModal = null;
  document.getElementById('mayor-modal').classList.add('hidden');
}

// Modal logic
function renderReportError() {
  const el = document.getElementById('rep-error');
  el.classList.toggle('hidden', !state.reportError);
  el.textContent = state.reportError ? t(state.reportError) : '';
}

function openReportModal() {
  state.reportError = null;
  renderReportError();
  document.getElementById('report-modal').classList.remove('hidden');
  document.getElementById('rep-server-id').focus();
}

function closeReportModal() {
  document.getElementById('report-modal').classList.add('hidden');
}

function syncZoneEventOptions() {
  const zone = document.getElementById('rep-zone').value;
  const select = document.getElementById('rep-event');
  const opts = ZONE_EVENTS[zone] || ZONE_EVENTS.dwarven_mines;
  select.innerHTML = opts.map(([id, label]) => `<option value="${id}">${label}</option>`).join('');
}

function initListeners() {
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.goto));
  });

  document.getElementById('btn-refresh').addEventListener('click', () => {
    loadOverview();
    if (state.activeTab === 'economy') {
      loadBazaar();
      loadBazaarFlips();
    }
    showToast(t('hud.refreshing'));
  });

  document.getElementById('btn-refresh-bazaar').addEventListener('click', loadBazaar);
  document.getElementById('btn-refresh-flips').addEventListener('click', loadBazaarFlips);

  ['flip-budget', 'flip-tax', 'flip-volume', 'flip-sort'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', loadBazaarFlips);
  });

  let flipSearchTimer = null;
  document.getElementById('flip-search')?.addEventListener('input', () => {
    clearTimeout(flipSearchTimer);
    flipSearchTimer = setTimeout(loadBazaarFlips, 250);
  });

  // Mayor dialog
  document.getElementById('btn-close-mayor').addEventListener('click', closeMayorModal);
  document.getElementById('btn-done-mayor').addEventListener('click', closeMayorModal);
  document.getElementById('mayor-modal').addEventListener('click', (e) => {
    if (e.target.id === 'mayor-modal') closeMayorModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMayorModal();
      closeReportModal();
    }
  });

  document.getElementById('btn-notify-toggle').addEventListener('click', async () => {
    if (typeof Notification === 'undefined') {
      showToast(t('hud.notificationsUnsupported'));
      return;
    }
    if (!state.notificationsEnabled) {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        showToast(t('hud.notificationsDenied'));
        return;
      }
      state.notificationsEnabled = true;
      document.getElementById('notify-label').textContent = t('hud.alertsOn');
      showToast(t('hud.notificationsEnabled'));
    } else {
      state.notificationsEnabled = false;
      document.getElementById('notify-label').textContent = t('hud.alertsOff');
    }
  });

  // Event category filter
  document.getElementById('event-category-filters').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-cat]');
    if (!chip) return;
    state.eventFilter = chip.dataset.cat;
    document.querySelectorAll('#event-category-filters .chip').forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
    renderClockAndTick();
  });

  // Dwarven filters
  document.getElementById('dwarven-zone-filters').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-zone]');
    if (!chip) return;
    state.dwarvenZone = chip.dataset.zone;
    document.querySelectorAll('#dwarven-zone-filters .chip').forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
    renderDwarvenSection();
  });

  document.getElementById('dwarven-event-filters').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-event]');
    if (!chip) return;
    state.dwarvenEvent = chip.dataset.event;
    document.querySelectorAll('#dwarven-event-filters .chip').forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
    renderDwarvenSection();
  });

  document.getElementById('dwarven-search').addEventListener('input', (e) => {
    state.dwarvenSearch = e.target.value;
    renderDwarvenSection();
  });

  document.getElementById('btn-toggle-demo').addEventListener('click', async () => {
    const hasDemo = state.lobbies.some((l) => l.isDemo);
    try {
      const res = await fetchJson('/api/lobbies/demo', { method: hasDemo ? 'DELETE' : 'POST' });
      state.lobbies = res.lobbies;
      renderDwarvenSection();
      renderOverviewDwarven();
      showToast(t(hasDemo ? 'dwarven.demoRemoved' : 'dwarven.demoLoaded'));
    } catch {
      showToast(t('dwarven.demoFailed'));
    }
  });

  // Modal
  document.getElementById('btn-open-report').addEventListener('click', openReportModal);
  document.getElementById('btn-close-report').addEventListener('click', closeReportModal);
  document.getElementById('btn-cancel-report').addEventListener('click', closeReportModal);
  document.getElementById('rep-zone').addEventListener('change', syncZoneEventOptions);

  document.getElementById('report-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    state.reportError = null;
    renderReportError();
    try {
      const payload = {
        serverId: document.getElementById('rep-server-id').value,
        zone: document.getElementById('rep-zone').value,
        eventId: document.getElementById('rep-event').value,
        remainingSec: Number(document.getElementById('rep-minutes').value) * 60,
        reporter: document.getElementById('rep-nick').value,
        note: document.getElementById('rep-note').value
      };
      const res = await fetchJson('/api/lobbies/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      state.lobbies = res.lobbies;
      renderDwarvenSection();
      renderOverviewDwarven();
      closeReportModal();
      e.target.reset();
      syncZoneEventOptions();
      showToast(t('dwarven.reported', { server: res.lobby.serverId, event: res.lobby.eventName }));
    } catch (error) {
      const message = {
        invalidServer: 'dwarven.invalidServer',
        invalidZone: 'dwarven.invalidZone',
        invalidEvent: 'dwarven.invalidEvent',
        eventZone: 'dwarven.eventZone'
      }[error.code];
      state.reportError = message ?? 'dwarven.reportFailed';
      renderReportError();
    }
  });

  document.getElementById('lang-switcher')?.addEventListener('change', (e) => {
    setLang(e.target.value);
    applyLanguageUI();
    renderAll();
    renderMayorsEncyclopedia();
    state.refreshMayorModal?.();
    renderReportError();
  });

  document.getElementById('notify-icon').innerHTML = getIcon('bell');
}

function applyLanguageUI() {
  const lang = getLang();
  document.getElementById('lang-switcher').value = lang;
  document.documentElement.lang = lang;
  const notifyLabel = document.getElementById('notify-label');
  if (notifyLabel) {
    notifyLabel.textContent = state.notificationsEnabled ? t('hud.alertsOn') : t('hud.alertsOff');
  }
  applyDomTranslations(document, lang);
}

initListeners();
applyLanguageUI();
renderAll();
renderMayorsEncyclopedia();
syncZoneEventOptions();
loadOverview();
connectLobbyStream();

setInterval(renderClockAndTick, 1000);
setInterval(loadOverview, 60_000);
