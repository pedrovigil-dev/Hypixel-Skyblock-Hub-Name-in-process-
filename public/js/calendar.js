// SkyBlock calendar and event timing shared by the server and browser.

export const SB_EPOCH_MS = 1560275700 * 1000; // 11 Jun 2019 17:55:00 UTC (Year 1, Early Spring 1, 00:00)
export const MAGIC_RATIO = 72;

export const REAL_HOUR_MS = 3600 * 1000;
export const REAL_SB_HOUR_MS = 50 * 1000;
export const REAL_SB_DAY_MS = 20 * 60 * 1000; // 20 real minutes
export const REAL_SB_MONTH_MS = 31 * REAL_SB_DAY_MS; // 10h 20m in real time
export const REAL_SB_YEAR_MS = 12 * REAL_SB_MONTH_MS; // 124 real hours (5d 4h)

export const SB_MONTHS = [
  { id: 1, key: 'early_spring', name: 'Early Spring', es: 'Principios de Primavera', season: 'Primavera', color: '#4ade80' },
  { id: 2, key: 'spring', name: 'Spring', es: 'Primavera', season: 'Primavera', color: '#22c55e' },
  { id: 3, key: 'late_spring', name: 'Late Spring', es: 'Finales de Primavera', season: 'Primavera', color: '#16a34a' },
  { id: 4, key: 'early_summer', name: 'Early Summer', es: 'Principios de Verano', season: 'Verano', color: '#facc15' },
  { id: 5, key: 'summer', name: 'Summer', es: 'Verano', season: 'Verano', color: '#eab308' },
  { id: 6, key: 'late_summer', name: 'Late Summer', es: 'Finales de Verano', season: 'Verano', color: '#f59e0b' },
  { id: 7, key: 'early_autumn', name: 'Early Autumn', es: 'Principios de Otoño', season: 'Otoño', color: '#fb923c' },
  { id: 8, key: 'autumn', name: 'Autumn', es: 'Otoño', season: 'Otoño', color: '#f97316' },
  { id: 9, key: 'late_autumn', name: 'Late Autumn', es: 'Finales de Otoño', season: 'Otoño', color: '#ea580c' },
  { id: 10, key: 'early_winter', name: 'Early Winter', es: 'Principios de Invierno', season: 'Invierno', color: '#38bdf8' },
  { id: 11, key: 'winter', name: 'Winter', es: 'Invierno', season: 'Invierno', color: '#0ea5e9' },
  { id: 12, key: 'late_winter', name: 'Late Winter', es: 'Finales de Invierno', season: 'Invierno', color: '#818cf8' }
];

/**
 * Convert a real timestamp in milliseconds to a SkyBlock date.
 */
export function getSkyBlockDate(unixMs = Date.now()) {
  const realElapsed = Math.max(0, unixMs - SB_EPOCH_MS);
  const year = Math.floor(realElapsed / REAL_SB_YEAR_MS) + 1;
  const yearRem = realElapsed % REAL_SB_YEAR_MS;

  const month = Math.floor(yearRem / REAL_SB_MONTH_MS) + 1;
  const monthRem = yearRem % REAL_SB_MONTH_MS;

  const day = Math.floor(monthRem / REAL_SB_DAY_MS) + 1;
  const dayRem = monthRem % REAL_SB_DAY_MS;

  const hour = Math.floor(dayRem / REAL_SB_HOUR_MS);
  const hourRem = dayRem % REAL_SB_HOUR_MS;

  // A SkyBlock hour lasts 50 seconds in real time.
  const minute = Math.floor((hourRem / REAL_SB_HOUR_MS) * 60);
  const monthInfo = SB_MONTHS[month - 1] || SB_MONTHS[0];

  const yearStartMs = SB_EPOCH_MS + (year - 1) * REAL_SB_YEAR_MS;

  return {
    unixMs,
    year,
    month,
    monthName: monthInfo.name,
    monthEs: monthInfo.es,
    season: monthInfo.season,
    monthColor: monthInfo.color,
    day,
    hour,
    minute,
    formattedTime: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    yearStartMs,
    yearEndMs: yearStartMs + REAL_SB_YEAR_MS
  };
}

/**
 * Convert a SkyBlock date to a Unix timestamp in milliseconds.
 */
export function skyBlockDateToRealMs(year, month, day, hour = 0) {
  return (
    SB_EPOCH_MS +
    (year - 1) * REAL_SB_YEAR_MS +
    (month - 1) * REAL_SB_MONTH_MS +
    (day - 1) * REAL_SB_DAY_MS +
    hour * REAL_SB_HOUR_MS
  );
}

/**
 * Find the current or next occurrence of a yearly event.
 */
function resolveYearlyWindow(nowMs, currentYear, spec) {
  for (let y = currentYear; y <= currentYear + 1; y++) {
    const startMs = skyBlockDateToRealMs(y, spec.startMonth, spec.startDay, spec.startHour ?? 0);
    const endMs = skyBlockDateToRealMs(y, spec.endMonth, spec.endDay, spec.endHour ?? 24);
    if (nowMs < endMs) {
      return {
        ...spec,
        year: y,
        startMs,
        endMs,
        isActive: nowMs >= startMs && nowMs < endMs
      };
    }
  }
  return null;
}

/**
 * Find the current or next Dark Auction window.
 */
function resolveDarkAuction(nowMs) {
  const d = new Date(nowMs);
  const baseHourMs = Date.UTC(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate(),
    d.getUTCHours(),
    0,
    0,
    0
  );
  // Dark Auction starts at :55 every hour.
  let startMs = baseHourMs + 55 * 60 * 1000;
  const durationMs = 4 * 60 * 1000; // Sirius abre 55:00 y la subasta dura aprox 4 min
  if (nowMs >= startMs + durationMs) {
    startMs += REAL_HOUR_MS;
  }
  return {
    id: 'dark_auction',
    name: 'Dark Auction (Sirius)',
    category: 'Horario',
    categoryEn: 'Hourly',
    icon: 'moon',
    color: '#a855f7',
    description: 'Subasta secreta en el sótano del Hub (x: 88, z: 179). Requiere al menos 400k monedas para entrar.',
    descriptionEn: 'Secret auction in the Hub basement (x: 88, z: 179). Requires at least 400k coins to enter.',
    sbSchedule: 'Cada hora real (:55)',
    sbScheduleEn: 'Every real hour (:55)',
    startMs,
    endMs: startMs + durationMs,
    isActive: nowMs >= startMs && nowMs < startMs + durationMs
  };
}

/**
 * Find the current or next Jacob's Farming Contest.
 */
function resolveJacobsContest(nowMs) {
  const d = new Date(nowMs);
  const baseHourMs = Date.UTC(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate(),
    d.getUTCHours(),
    0,
    0,
    0
  );
  let startMs = baseHourMs + 15 * 60 * 1000;
  const durationMs = 20 * 60 * 1000;
  if (nowMs >= startMs + durationMs) {
    startMs += REAL_HOUR_MS;
  }
  return {
    id: 'jacobs_contest',
    name: "Jacob's Farming Contest",
    category: 'Farming',
    categoryEn: 'Farming',
    icon: 'wheat',
    color: '#22c55e',
    description: 'Competición de 20 minutos cosechando 3 cultivos aleatorios para ganar medallas Bronze, Silver, Gold, Platinum o Diamond.',
    descriptionEn: '20-minute farming contest across 3 random crops to win Bronze, Silver, Gold, Platinum, or Diamond medals.',
    sbSchedule: 'Cada hora real (:15 - :35)',
    sbScheduleEn: 'Every real hour (:15 - :35)',
    startMs,
    endMs: startMs + durationMs,
    isActive: nowMs >= startMs && nowMs < startMs + durationMs
  };
}

/**
 * Find the current or next Cult of the Fallen Star meeting.
 */
function resolveFallenStarCult(nowMs, sbDate) {
  const cultDays = [7, 14, 21, 28];
  const candidates = [];

  for (let monthOffset = 0; monthOffset <= 1; monthOffset++) {
    let targetMonth = sbDate.month + monthOffset;
    let targetYear = sbDate.year;
    if (targetMonth > 12) {
      targetMonth -= 12;
      targetYear += 1;
    }
    for (const day of cultDays) {
      const startMs = skyBlockDateToRealMs(targetYear, targetMonth, day, 0);
      const endMs = skyBlockDateToRealMs(targetYear, targetMonth, day, 6);
      if (nowMs < endMs) {
        candidates.push({ startMs, endMs });
      }
    }
  }

  candidates.sort((a, b) => a.startMs - b.startMs);
  const next = candidates[0];
  return {
    id: 'fallen_star_cult',
    name: 'Cult of the Fallen Star',
    category: 'Dwarven Mines',
    categoryEn: 'Dwarven Mines',
    icon: 'star',
    color: '#38bdf8',
    description: 'Reunión del Culto en Cliffside Veins (Dwarven Mines) los días 7, 14, 21 y 28 de 00:00 a 06:00 (hora SB). Otorga x200 Mithril Powder con el casco Star Sentry.',
    descriptionEn: 'Cult meetup at Cliffside Veins (Dwarven Mines) on days 7, 14, 21, and 28 from 00:00 to 06:00 SB time.',
    sbSchedule: 'Días 7, 14, 21, 28 (00:00–06:00 SB)',
    sbScheduleEn: 'Days 7, 14, 21, 28 (00:00–06:00 SB)',
    startMs: next.startMs,
    endMs: next.endMs,
    isActive: nowMs >= next.startMs && nowMs < next.endMs
  };
}

const YEARLY_EVENTS = [
  {
    id: 'hoppitys_hunt',
    name: "Hoppity's Hunt",
    category: 'Estacional',
    categoryEn: 'Seasonal',
    icon: 'egg',
    color: '#f472b6',
    description: 'Búsqueda de huevos de chocolate por todas las islas durante toda la Primavera de SkyBlock.',
    descriptionEn: 'Search for chocolate eggs across all SkyBlock islands throughout Spring.',
    sbSchedule: 'Principios de primavera 1 – Finales de primavera 31',
    sbScheduleEn: 'Early Spring 1 – Late Spring 31',
    startMonth: 1,
    startDay: 1,
    startHour: 0,
    endMonth: 3,
    endDay: 31,
    endHour: 24
  },
  {
    id: 'election_booth',
    name: 'Elecciones de Alcalde',
    nameEn: 'Mayor Elections',
    category: 'Política',
    categoryEn: 'Politics',
    icon: 'crown',
    color: '#fbbf24',
    description: 'Urnas abiertas en el Community Center para elegir al próximo Alcalde y Ministro de SkyBlock.',
    descriptionEn: 'Election Booth open at the Community Center to vote for the next Mayor and Minister.',
    sbSchedule: 'Finales de verano 27 – Finales de primavera 27',
    sbScheduleEn: 'Late Summer 27 – Late Spring 27',
    crossYear: true
  },
  {
    id: 'traveling_zoo_summer',
    name: 'Traveling Zoo (Verano)',
    nameEn: 'Traveling Zoo (Summer)',
    category: 'Evento Hub',
    categoryEn: 'Hub Event',
    icon: 'paw',
    color: '#34d399',
    description: 'Oringo visita el Hub frente al coliseo para vender mascotas exclusivas por tiempo limitado.',
    descriptionEn: 'Oringo visits the Hub in front of the Colosseum to sell limited-time exclusive pets.',
    sbSchedule: 'Principios de verano 1–3',
    sbScheduleEn: 'Early Summer 1 – 3',
    startMonth: 4,
    startDay: 1,
    startHour: 0,
    endMonth: 4,
    endDay: 3,
    endHour: 24
  },
  {
    id: 'spooky_festival',
    name: 'Spooky Festival',
    category: 'Combate',
    categoryEn: 'Combat',
    icon: 'ghost',
    color: '#f97316',
    description: 'Los mobs sueltan Green y Purple Candy durante 1 hora real. Incluye Fear Mongerer y recompensas de ranking.',
    descriptionEn: 'Mobs drop Green and Purple Candy for 1 real hour. Includes Fear Mongerer and leaderboard rewards.',
    sbSchedule: 'Otoño 29–31',
    sbScheduleEn: 'Autumn 29 – 31',
    startMonth: 8,
    startDay: 29,
    startHour: 0,
    endMonth: 8,
    endDay: 31,
    endHour: 24
  },
  {
    id: 'traveling_zoo_winter',
    name: 'Traveling Zoo (Invierno)',
    nameEn: 'Traveling Zoo (Winter)',
    category: 'Evento Hub',
    categoryEn: 'Hub Event',
    icon: 'paw',
    color: '#34d399',
    description: 'Oringo regresa al Hub en invierno con mascotas exclusivas (Blue Whale, Lion, Tiger, Giraffe, Monkey, Elephant).',
    descriptionEn: 'Oringo returns to the Hub in winter selling exclusive pets (Blue Whale, Lion, Tiger, Giraffe, Monkey, Elephant).',
    sbSchedule: 'Principios de invierno 1–3',
    sbScheduleEn: 'Early Winter 1 – 3',
    startMonth: 10,
    startDay: 1,
    startHour: 0,
    endMonth: 10,
    endDay: 3,
    endHour: 24
  },
  {
    id: 'season_of_jerry',
    name: 'Season of Jerry',
    category: 'Isla Especial',
    categoryEn: 'Special Island',
    icon: 'snowflake',
    color: '#60a5fa',
    description: 'Abre Jerry’s Workshop. Defiende la aldea de los Magma Cubes, pesca hielo y abre regalos.',
    descriptionEn: "Opens Jerry's Workshop. Defend the village from Magma Cubes, ice fish, and open gifts.",
    sbSchedule: 'Finales de invierno 24–26',
    sbScheduleEn: 'Late Winter 24 – 26',
    startMonth: 12,
    startDay: 24,
    startHour: 0,
    endMonth: 12,
    endDay: 26,
    endHour: 24
  },
  {
    id: 'new_year_celebration',
    name: 'New Year Celebration',
    category: 'Celebración',
    categoryEn: 'Celebration',
    icon: 'cake',
    color: '#ec4899',
    description: 'Visita al Baker en el Hub para reclamar tu New Year Cake gratuito (+1 HP permanente en la Cake Bag).',
    descriptionEn: 'Visit the Baker in the Hub to claim your free New Year Cake (+1 permanent HP in your Cake Bag).',
    sbSchedule: 'Finales de invierno 29–31',
    sbScheduleEn: 'Late Winter 29 – 31',
    startMonth: 12,
    startDay: 29,
    startHour: 0,
    endMonth: 12,
    endDay: 31,
    endHour: 24
  }
];

function resolveElectionWindow(nowMs, currentYear, spec) {
  // Voting runs from Late Summer 27 to Late Spring 27 of the following year.
  for (let y = currentYear - 1; y <= currentYear + 1; y++) {
    const startMs = skyBlockDateToRealMs(y, 6, 27, 0);
    const endMs = skyBlockDateToRealMs(y + 1, 3, 27, 0);
    if (nowMs < endMs) {
      return {
        ...spec,
        year: y + 1,
        startMs,
        endMs,
        isActive: nowMs >= startMs && nowMs < endMs
      };
    }
  }
  return null;
}

/**
 * Return active and upcoming events, ordered by status and start time.
 */
export function getSkyBlockEvents(nowMs = Date.now(), mayorData = null) {
  const sbDate = getSkyBlockDate(nowMs);
  const events = [
    resolveDarkAuction(nowMs),
    resolveJacobsContest(nowMs),
    resolveFallenStarCult(nowMs, sbDate)
  ];

  for (const spec of YEARLY_EVENTS) {
    const resolved = spec.crossYear
      ? resolveElectionWindow(nowMs, sbDate.year, spec)
      : resolveYearlyWindow(nowMs, sbDate.year, spec);
    if (resolved) {
      events.push(resolved);
    }
  }

  // Add events enabled by the current mayor or minister.
  const activeMayorEvents = detectMayorTriggeredEvents(nowMs, sbDate, mayorData);
  events.push(...activeMayorEvents);

  return events.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    if (a.isActive && b.isActive) return a.endMs - b.endMs;
    return a.startMs - b.startMs;
  });
}

/**
 * Find events enabled by the current mayor or minister.
 */
export function detectMayorTriggeredEvents(nowMs, sbDate, mayorData) {
  if (!mayorData?.mayor) return [];
  const perks = [
    ...(mayorData.mayor.perks || []),
    ...(mayorData.mayor.minister?.perk ? [mayorData.mayor.minister.perk] : [])
  ];
  const perkNames = perks.map((p) => (p.name || '').toLowerCase());
  const results = [];

  // Marina: Fishing Festival (first three days of each SkyBlock month)
  if (perkNames.some((n) => n.includes('fishing festival'))) {
    let targetMonth = sbDate.month;
    let targetYear = sbDate.year;
    let startMs = skyBlockDateToRealMs(targetYear, targetMonth, 1, 0);
    let endMs = skyBlockDateToRealMs(targetYear, targetMonth, 3, 24);
    if (nowMs >= endMs) {
      targetMonth += 1;
      if (targetMonth > 12) {
        targetMonth = 1;
        targetYear += 1;
      }
      startMs = skyBlockDateToRealMs(targetYear, targetMonth, 1, 0);
      endMs = skyBlockDateToRealMs(targetYear, targetMonth, 3, 24);
    }
    results.push({
      id: 'fishing_festival',
      name: 'Fishing Festival (Marina)',
      category: 'Alcalde',
      categoryEn: 'Mayor Event',
      icon: 'fish',
      color: '#06b6d4',
      description: 'Activo los primeros 3 días de cada mes gracias al perk de Marina: captura tiburones (Nurse, Blue, Tiger, Great White).',
      descriptionEn: 'Fishing Festival runs during the first three days of each SkyBlock month. Catch sharks for event loot.',
      sbSchedule: 'Días 1 – 3 de cada mes SB',
      sbScheduleEn: 'Days 1–3 of each SkyBlock month',
      startMs,
      endMs,
      isActive: nowMs >= startMs && nowMs < endMs,
      mayorSource: true
    });
  }

  // Cole: Mining Fiesta (perk availability)
  if (perkNames.some((n) => n.includes('mining fiesta'))) {
    // Show perk availability for the term. Individual fiestas have their own schedule.
    const termEndMs = skyBlockDateToRealMs(sbDate.month >= 3 && sbDate.day >= 27 ? sbDate.year + 1 : sbDate.year, 3, 27, 0);
    results.push({
      id: 'mining_fiesta_perk',
      name: 'Mining Fiesta (Cole)',
      category: 'Alcalde',
      categoryEn: 'Mayor Event',
      icon: 'pickaxe',
      color: '#2dd4bf',
      description: 'Cole tiene activo el perk Mining Fiesta (+75 Mining Wisdom, x2 drops y Refined Minerals durante sus sesiones de fiesta). Revisa el calendario in-game para las ventanas exactas.',
      descriptionEn: 'Mining Fiesta is available during Cole’s term. Check the in-game calendar for the exact times.',
      sbSchedule: 'Mandato de Cole activo',
      sbScheduleEn: 'During Cole’s term',
      startMs: nowMs,
      endMs: termEndMs,
      isActive: true,
      mayorSource: true
    });
  }

  // Foxy: Carnival
  if (perkNames.some((n) => n.includes('carnival'))) {
    const termEndMs = skyBlockDateToRealMs(sbDate.month >= 3 && sbDate.day >= 27 ? sbDate.year + 1 : sbDate.year, 3, 27, 0);
    results.push({
      id: 'carnival_perk',
      name: 'SkyBlock Carnival (Foxy)',
      category: 'Alcalde',
      categoryEn: 'Mayor Event',
      icon: 'sparkles',
      color: '#f43f5e',
      description: 'El Carnaval de Foxy está activo durante este mandato cerca del Hub.',
      descriptionEn: 'Foxy’s Carnival is open near the Hub during this term.',
      sbSchedule: 'Mandato de Foxy activo',
      sbScheduleEn: 'During Foxy’s term',
      startMs: nowMs,
      endMs: termEndMs,
      isActive: true,
      mayorSource: true
    });
  }

  return results;
}

/**
 * Build the year view with the recurring events for each month.
 */
export function getYearCalendarGrid(year) {
  return SB_MONTHS.map((m) => {
    const events = [];
    if (m.id >= 1 && m.id <= 3) events.push({ name: "Hoppity's Hunt", days: '1–31', color: '#f472b6' });
    if (m.id === 3) events.push({ name: 'Cambio de alcalde', nameEn: 'New mayor takes office', days: '27', color: '#fbbf24' });
    if (m.id === 4) events.push({ name: 'Traveling Zoo', days: '1–3', color: '#34d399' });
    if (m.id === 6) events.push({ name: 'Apertura de elecciones', nameEn: 'Voting opens', days: '27', color: '#fbbf24' });
    if (m.id === 8) events.push({ name: 'Spooky Festival', days: '29–31', color: '#f97316' });
    if (m.id === 10) events.push({ name: 'Traveling Zoo', days: '1–3', color: '#34d399' });
    if (m.id === 12) {
      events.push({ name: 'Season of Jerry', days: '24–26', color: '#60a5fa' });
      events.push({ name: 'New Year Cake', days: '29–31', color: '#ec4899' });
    }
    events.push({ name: 'Fallen Star Cult', days: '7, 14, 21, 28', color: '#38bdf8' });

    return {
      ...m,
      startMs: skyBlockDateToRealMs(year, m.id, 1, 0),
      endMs: skyBlockDateToRealMs(year, m.id, 31, 24),
      events
    };
  });
}

export function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (days > 0) return `${days}d ${hours}h ${String(mins).padStart(2, '0')}m`;
  if (hours > 0) return `${hours}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}
