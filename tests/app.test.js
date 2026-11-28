import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { EventEmitter } from 'node:events';
import {
  SB_EPOCH_MS,
  getSkyBlockDate,
  skyBlockDateToRealMs,
  getSkyBlockEvents,
  getYearCalendarGrid,
  formatCountdown
} from '../public/js/calendar.js';
import { DICT, getLang, setLang, t, translatePerk } from '../public/js/i18n.js';
import { MAYORS_CATALOG, getLocalizedMayorsCatalog } from '../public/js/mayorsData.js';
import { LobbyStore } from '../src/lobbyStore.js';
import { HypixelService, stripMinecraftColors, computeBazaarFlips } from '../src/hypixelService.js';
import { createRequestHandler } from '../server.js';

test('getSkyBlockDate computes exact epoch start as Year 1 Early Spring 1 00:00', () => {
  const sb = getSkyBlockDate(SB_EPOCH_MS);
  assert.equal(sb.year, 1);
  assert.equal(sb.month, 1);
  assert.equal(sb.monthName, 'Early Spring');
  assert.equal(sb.day, 1);
  assert.equal(sb.hour, 0);
  assert.equal(sb.minute, 0);
});

test('skyBlockDateToRealMs round-trips cleanly with getSkyBlockDate', () => {
  const ms = skyBlockDateToRealMs(420, 8, 29, 0);
  const sb = getSkyBlockDate(ms);
  assert.equal(sb.year, 420);
  assert.equal(sb.month, 8);
  assert.equal(sb.monthName, 'Autumn');
  assert.equal(sb.day, 29);
  assert.equal(sb.hour, 0);
});

test('getSkyBlockEvents marks Spooky Festival active during Autumn 29-31 and Marina Fishing Festival on day 1-3', () => {
  const spookyMs = skyBlockDateToRealMs(420, 8, 30, 12);
  const eventsWithoutMayor = getSkyBlockEvents(spookyMs, null);
  const spooky = eventsWithoutMayor.find((e) => e.id === 'spooky_festival');
  assert.ok(spooky);
  assert.equal(spooky.isActive, true);

  const marinaMs = skyBlockDateToRealMs(420, 5, 2, 10);
  const eventsWithMarina = getSkyBlockEvents(marinaMs, {
    mayor: {
      name: 'Marina',
      perks: [{ name: 'Fishing Festival', description: 'Sharks!' }]
    }
  });
  const fishing = eventsWithMarina.find((e) => e.id === 'fishing_festival');
  assert.ok(fishing);
  assert.equal(fishing.isActive, true);
  assert.equal(fishing.categoryEn, 'Mayor Event');
  assert.ok(fishing.descriptionEn);
  assert.ok(fishing.sbScheduleEn);
});

test('getYearCalendarGrid returns 12 months and formatCountdown formats cleanly', () => {
  const grid = getYearCalendarGrid(420);
  assert.equal(grid.length, 12);
  assert.equal(formatCountdown(90_000), '01m 30s');
  assert.equal(formatCountdown(3_665_000), '1h 01m 05s');
});

test('LobbyStore validates, prioritizes 2x_powder, confirms, and prunes expired lobbies', () => {
  const tmpFile = path.join(os.tmpdir(), `sb-lobbies-${Date.now()}.json`);
  const store = new LobbyStore(tmpFile);
  const t0 = 1_700_000_000_000;

  assert.throws(() => store.report({ serverId: 'x', zone: 'dwarven_mines', eventId: '2x_powder' }, t0));
  assert.throws(() => store.report({ serverId: 'mini11A', zone: 'crystal_hollows', eventId: 'raffle' }, t0));

  store.report({ serverId: 'mega10A', zone: 'dwarven_mines', eventId: 'raffle', remainingSec: 180 }, t0);
  store.report({ serverId: 'mini22B', zone: 'dwarven_mines', eventId: '2x_powder', remainingSec: 700 }, t0);

  const list = store.list(t0);
  assert.equal(list.length, 2);
  assert.equal(list[0].serverId, 'mini22b');
  assert.equal(list[0].eventId, '2x_powder');

  const confirmed = store.confirm('mini22b', t0 + 5000);
  assert.equal(confirmed.confirmations, 2);

  // Prune after expiration + 30s grace
  const afterExpire = store.list(t0 + 800_000);
  assert.equal(afterExpire.length, 0);

  if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
});

test('stripMinecraftColors cleans formatting codes', () => {
  assert.equal(stripMinecraftColors('§a+50% §bSkill XP§r'), '+50% Skill XP');
});

async function invokeHandler(handler, { method = 'GET', url = '/', body = null } = {}) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = { host: 'localhost' };
  req.destroy = () => {};

  let statusCode = 200;
  let headers = {};
  const chunks = [];

  const res = {
    writeHead(code, hdrs = {}) {
      statusCode = code;
      headers = { ...headers, ...hdrs };
    },
    write(chunk) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
    },
    end(chunk) {
      if (chunk !== undefined) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      resolveDone();
    }
  };

  let resolveDone;
  const done = new Promise((resolve) => {
    resolveDone = resolve;
  });

  const runPromise = handler(req, res);
  queueMicrotask(() => {
    if (body !== null) {
      req.emit('data', Buffer.from(typeof body === 'string' ? body : JSON.stringify(body)));
    }
    req.emit('end');
  });

  await Promise.all([runPromise, done]);
  const text = Buffer.concat(chunks).toString('utf8');
  return { statusCode, headers, text, json: () => JSON.parse(text) };
}

test('HTTP handler serves overview, election mock, and Dwarven Mines lobby lifecycle', async () => {
  const tmpFile = path.join(os.tmpdir(), `sb-server-${Date.now()}.json`);
  const mockFetch = async (url) => {
    if (url.includes('/election')) {
      return {
        ok: true,
        json: async () => ({
          success: true,
          lastUpdated: Date.now(),
          mayor: {
            key: 'cole',
            name: 'Cole',
            perks: [{ name: 'Mining Fiesta', description: '§bDouble drops!' }],
            minister: { key: 'paul', name: 'Paul', perk: { name: 'EZPZ', description: '+10 score' } }
          },
          current: {
            year: 528,
            candidates: [
              {
                key: 'marina',
                name: 'Marina',
                votes: 8000,
                perks: [
                  { name: 'Luck of the Sea 2.0', description: 'SCC', minister: false },
                  { name: 'Fishing Festival', description: 'Sharks', minister: true }
                ]
              },
              { key: 'aatrox', name: 'Aatrox', votes: 2000, perks: [{ name: 'Slayer XP Buff', description: 'XP', minister: false }] }
            ]
          }
        })
      };
    }
    if (url.includes('/bazaar')) {
      return {
        ok: true,
        json: async () => ({
          success: true,
          lastUpdated: Date.now(),
          products: {
            REFINED_MITHRIL: {
              sell_summary: [{ pricePerUnit: 150_000 }],
              buy_summary: [{ pricePerUnit: 175_000 }],
              quick_status: {
                sellPrice: 150_000,
                buyPrice: 175_000,
                sellMovingWeek: 20_000,
                buyMovingWeek: 18_000,
                sellOrders: 40,
                buyOrders: 35
              }
            }
          }
        })
      };
    }
    return {
      ok: true,
      json: async () => ({ success: true, sales: [], products: {} })
    };
  };

  const { handler } = createRequestHandler({
    dataFile: tmpFile,
    hypixelService: new HypixelService(mockFetch)
  });

  try {
    const overviewRes = await invokeHandler(handler, { url: '/api/skyblock/overview' });
    assert.equal(overviewRes.statusCode, 200);
    const overview = overviewRes.json();
    assert.equal(overview.election.mayor.name, 'Cole');
    assert.equal(overview.election.current.candidates[0].voteShare, 80);
    assert.equal(overview.election.current.candidates[0].ministerPerk.name, 'Fishing Festival');
    assert.ok(overview.events.some((e) => e.id === 'mining_fiesta_perk'));

    const flipsRes = await invokeHandler(handler, { url: '/api/skyblock/bazaar/flips?budget=1000000&minVolume=5000' });
    assert.equal(flipsRes.statusCode, 200);
    const flipsBody = flipsRes.json();
    assert.equal(flipsBody.flips.length, 1);
    assert.equal(flipsBody.flips[0].id, 'REFINED_MITHRIL');
    assert.ok(flipsBody.flips[0].margin > 0);

    const postRes = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/lobbies/report',
      body: {
        serverId: 'mini99X',
        zone: 'dwarven_mines',
        eventId: '2x_powder',
        remainingSec: 600
      }
    });
    assert.equal(postRes.statusCode, 201);
    const posted = postRes.json();
    assert.equal(posted.lobby.serverId, 'mini99x');

    const htmlRes = await invokeHandler(handler, { url: '/' });
    assert.equal(htmlRes.statusCode, 200);
    assert.match(htmlRes.text, /<h1[^>]*>SkyBlock Hub\b/);
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('computeBazaarFlips filters illiquid items, applies tax, and flags high spread', () => {
  const flips = computeBazaarFlips(
    {
      GOOD_ITEM: {
        sell_summary: [{ pricePerUnit: 1000 }],
        buy_summary: [{ pricePerUnit: 1200 }],
        quick_status: { sellMovingWeek: 50_000, buyMovingWeek: 40_000, buyOrders: 10, sellOrders: 12 }
      },
      DEAD_ITEM: {
        sell_summary: [{ pricePerUnit: 100 }],
        buy_summary: [{ pricePerUnit: 5000 }],
        quick_status: { sellMovingWeek: 20, buyMovingWeek: 15, buyOrders: 1, sellOrders: 1 }
      },
      MANIPULATED_ITEM: {
        sell_summary: [{ pricePerUnit: 1000 }],
        buy_summary: [{ pricePerUnit: 3000 }],
        quick_status: { sellMovingWeek: 10_000, buyMovingWeek: 10_000, buyOrders: 5, sellOrders: 5 }
      }
    },
    { taxRate: 0.0125, minVolume: 5000, budget: 100_000 }
  );

  assert.equal(flips.length, 2);
  const good = flips.find((f) => f.id === 'GOOD_ITEM');
  const manip = flips.find((f) => f.id === 'MANIPULATED_ITEM');
  assert.ok(good);
  assert.equal(good.margin, 185);
  assert.equal(good.manipulationRisk, false);
  assert.equal(manip.manipulationRisk, true);
});


test('mayor perks localize API names and preserve the original data', () => {
  const perk = {
    name: '  §dHuntress’   Intuition ',
    description: ' Gain §d+10\uE077\n Tracking§7. ',
    minister: true
  };
  assert.equal(getLang(), 'en');
  assert.deepEqual(translatePerk(perk, 'es'), {
    name: 'Intuición de la cazadora',
    description: 'Obtienes +10 de Rastreo.',
    minister: true
  });
  assert.deepEqual(translatePerk(perk), {
    name: 'Huntress’ Intuition',
    description: 'Gain +10 Tracking.',
    minister: true
  });
  assert.equal(perk.name, '  §dHuntress’   Intuition ');
  assert.equal(translatePerk({ name: 'Double Trouble' }, 'es').name, 'Captura doble');
  assert.equal(translatePerk({ name: 'Double Hook Chance' }, 'es').name, 'Captura doble');
  assert.equal(translatePerk({ name: 'Extra Event (Spooky)' }, 'es').name, 'Evento adicional (Festival del Terror)');
  assert.deepEqual(translatePerk({ name: 'New Perk', description: '§aEarn 50   XP.' }), {
    name: 'New Perk',
    description: 'Earn 50 XP.'
  });
});

test('the mayor encyclopedia localizes every catalog perk for Spanish', () => {
  const spanish = getLocalizedMayorsCatalog('es');
  const english = getLocalizedMayorsCatalog();
  for (const [i, mayor] of spanish.entries()) {
    const source = MAYORS_CATALOG[i];
    assert.deepEqual(english[i].mayorPerks, source.mayorPerks);
    for (const [j, perk] of mayor.mayorPerks.entries()) {
      assert.notEqual(perk.name, source.mayorPerks[j].name, source.name);
      assert.notEqual(perk.description, source.mayorPerks[j].description, source.name);
    }
  }
  assert.equal(spanish.find((mayor) => mayor.key === 'cole').ministerPerk.name, 'Forja ardiente');
});

test('the interface uses English by default and accepts Spanish', () => {
  assert.deepEqual(Object.keys(DICT.en).sort(), Object.keys(DICT.es).sort());
  assert.equal(t('nav.mayors'), 'Mayors & Elections');
  try {
    assert.equal(setLang('es'), 'es');
    assert.equal(t('nav.mayors'), 'Alcaldes y Elecciones');
    assert.equal(setLang('fr'), 'es');
    assert.equal(getLocalizedMayorsCatalog().find((mayor) => mayor.key === 'cole').ministerPerk.name, 'Forja ardiente');
  } finally {
    setLang('en');
  }
});
