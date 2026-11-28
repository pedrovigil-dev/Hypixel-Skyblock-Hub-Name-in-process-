import fs from 'node:fs';
import path from 'node:path';

export const DWARVEN_EVENTS = {
  '2x_powder': {
    id: '2x_powder',
    name: '2x Powder',
    type: 'Passive',
    zone: ['dwarven_mines', 'crystal_hollows'],
    defaultDurationSec: 900, // Usually 15 minutes in a 20-minute cycle.
    color: '#2dd4bf',
    description: 'Doubles Mithril and Gemstone Powder earned from mining or opening chests.'
  },
  'gone_with_the_wind': {
    id: 'gone_with_the_wind',
    name: 'Gone With The Wind',
    type: 'Passive',
    zone: ['dwarven_mines', 'crystal_hollows'],
    defaultDurationSec: 900,
    color: '#38bdf8',
    description: 'Grants up to +600 Mining Speed when facing the direction shown by the wind compass.'
  },
  'better_together': {
    id: 'better_together',
    name: 'Better Together',
    type: 'Passive',
    zone: ['dwarven_mines', 'crystal_hollows'],
    defaultDurationSec: 900,
    color: '#a78bfa',
    description: 'Increases Mining Speed and Mining Fortune when other players mine nearby.'
  },
  'raffle': {
    id: 'raffle',
    name: 'Raffle',
    type: 'Active',
    zone: ['dwarven_mines'],
    defaultDurationSec: 200,
    color: '#fbbf24',
    description: 'Collect Raffle Tickets and deposit them in the Raffle Box before the draw.'
  },
  'goblin_raid': {
    id: 'goblin_raid',
    name: 'Goblin Raid',
    type: 'Active',
    zone: ['dwarven_mines'],
    defaultDurationSec: 240,
    color: '#4ade80',
    description: 'Defeat the goblins invading the mines to earn Mithril Powder and loot.'
  },
  'mithril_gourmand': {
    id: 'mithril_gourmand',
    name: 'Mithril Gourmand',
    type: 'Active',
    zone: ['dwarven_mines'],
    defaultDurationSec: 600,
    color: '#f472b6',
    description: 'Mine special Mithril for Tasty Mithril and bring it to Don Espresso.'
  }
};

export const ZONES = {
  dwarven_mines: 'Dwarven Mines',
  crystal_hollows: 'Crystal Hollows'
};

const DEMO_NOTES = [
  { en: "Spawn near Royal Mines", es: "Ejemplo: spawn cerca de Royal Mines" },
  { en: "Goblin Burrows", es: "Ejemplo: Goblin Burrows" },
  { en: "Stable lobby", es: "Ejemplo: buen lobby estable" },
  { en: "Tickets are active", es: "Ejemplo: tickets activos" },
  { en: "Jungle / Precursor", es: "Ejemplo: Jungle / Precursor" }
];

export class LobbyStore {
  constructor(dataFilePath) {
    this.dataFilePath = dataFilePath;
    this.lobbies = new Map();
    this.listeners = new Set();
    this._load();
  }

  _load() {
    if (!this.dataFilePath) return;
    try {
      if (fs.existsSync(this.dataFilePath)) {
        const raw = fs.readFileSync(this.dataFilePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && item.serverId) {
              if (item.isDemo && !item.noteEs) {
                const note = DEMO_NOTES.find((candidate) => candidate.es === item.note);
                if (note) {
                  item.note = note.en;
                  item.noteEs = note.es;
                }
              }
              this.lobbies.set(item.serverId, item);
            }
          }
        }
      }
      this.pruneExpired(Date.now());
    } catch {
      this.lobbies.clear();
    }
  }

  _save() {
    if (!this.dataFilePath) return;
    try {
      fs.mkdirSync(path.dirname(this.dataFilePath), { recursive: true });
      const list = Array.from(this.lobbies.values());
      fs.writeFileSync(this.dataFilePath, JSON.stringify(list, null, 2), 'utf8');
    } catch {
      // Ignore write errors in read-only test contexts
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit(nowMs = Date.now()) {
    const snapshot = this.list(nowMs);
    for (const fn of this.listeners) {
      try {
        fn(snapshot);
      } catch {
        // ignore listener failure
      }
    }
  }

  pruneExpired(nowMs = Date.now()) {
    let changed = false;
    for (const [id, lobby] of this.lobbies.entries()) {
      // Keep recently expired reports for 30 seconds.
      if (lobby.expiresAt + 30_000 < nowMs) {
        this.lobbies.delete(id);
        changed = true;
      }
    }
    if (changed) {
      this._save();
    }
    return changed;
  }

  normalizeServerId(raw) {
    return String(raw || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 24);
  }

  report({ serverId, zone = 'dwarven_mines', eventId, remainingSec, reporter = 'Community', note = '', noteEs, isDemo = false }, nowMs = Date.now()) {
    const cleanId = this.normalizeServerId(serverId);
    if (!cleanId || cleanId.length < 3) {
      throw Object.assign(new Error('Invalid server ID (e.g. mini142A or mega12B).'), { code: 'invalidServer' });
    }

    if (!ZONES[zone]) {
      throw Object.assign(new Error('Invalid zone. Use dwarven_mines or crystal_hollows.'), { code: 'invalidZone' });
    }

    const eventSpec = DWARVEN_EVENTS[eventId];
    if (!eventSpec) {
      throw Object.assign(new Error('Invalid mining event.'), { code: 'invalidEvent' });
    }
    if (!eventSpec.zone.includes(zone)) {
      throw Object.assign(new Error(`${eventSpec.name} is not available in ${ZONES[zone]}.`), { code: 'eventZone' });
    }

    const parsedDuration = Number.isFinite(Number(remainingSec)) && Number(remainingSec) > 0
      ? Math.min(1800, Math.max(15, Math.round(Number(remainingSec))))
      : eventSpec.defaultDurationSec;

    const existing = this.lobbies.get(cleanId);
    const entry = {
      serverId: cleanId,
      zone,
      zoneName: ZONES[zone],
      eventId: eventSpec.id,
      eventName: eventSpec.name,
      eventType: eventSpec.type,
      eventColor: eventSpec.color,
      reportedAt: nowMs,
      expiresAt: nowMs + parsedDuration * 1000,
      confirmations: existing && existing.eventId === eventSpec.id ? (existing.confirmations || 1) + 1 : 1,
      reporter: String(reporter || 'Community').trim().slice(0, 24) || 'Community',
      note: String(note || '').trim().slice(0, 120),
      ...(isDemo && noteEs ? { noteEs: String(noteEs).trim().slice(0, 120) } : {}),
      isDemo: Boolean(isDemo)
    };

    this.lobbies.set(cleanId, entry);
    this._save();
    this._emit(nowMs);
    return entry;
  }

  confirm(serverId, nowMs = Date.now()) {
    const cleanId = this.normalizeServerId(serverId);
    const entry = this.lobbies.get(cleanId);
    if (!entry) {
      return null;
    }
    entry.confirmations = (entry.confirmations || 1) + 1;
    entry.lastConfirmedAt = nowMs;
    this._save();
    this._emit(nowMs);
    return entry;
  }

  remove(serverId) {
    const cleanId = this.normalizeServerId(serverId);
    const deleted = this.lobbies.delete(cleanId);
    if (deleted) {
      this._save();
      this._emit();
    }
    return deleted;
  }

  seedDemo(nowMs = Date.now()) {
    const samples = [
      { serverId: 'mini142A', zone: 'dwarven_mines', eventId: '2x_powder', remainingSec: 760, reporter: 'Demo', note: DEMO_NOTES[0].en, noteEs: DEMO_NOTES[0].es, isDemo: true },
      { serverId: 'mega18B', zone: 'dwarven_mines', eventId: 'goblin_raid', remainingSec: 195, reporter: 'Demo', note: DEMO_NOTES[1].en, noteEs: DEMO_NOTES[1].es, isDemo: true },
      { serverId: 'mini77C', zone: 'dwarven_mines', eventId: 'gone_with_the_wind', remainingSec: 540, reporter: 'Demo', note: DEMO_NOTES[2].en, noteEs: DEMO_NOTES[2].es, isDemo: true },
      { serverId: 'mini209F', zone: 'dwarven_mines', eventId: 'raffle', remainingSec: 145, reporter: 'Demo', note: DEMO_NOTES[3].en, noteEs: DEMO_NOTES[3].es, isDemo: true },
      { serverId: 'mini55K', zone: 'crystal_hollows', eventId: '2x_powder', remainingSec: 690, reporter: 'Demo', note: DEMO_NOTES[4].en, noteEs: DEMO_NOTES[4].es, isDemo: true }
    ];
    for (const s of samples) {
      this.report(s, nowMs);
    }
    return this.list(nowMs);
  }

  clearDemo() {
    let changed = false;
    for (const [id, entry] of this.lobbies.entries()) {
      if (entry.isDemo) {
        this.lobbies.delete(id);
        changed = true;
      }
    }
    if (changed) {
      this._save();
      this._emit();
    }
    return this.list();
  }

  list(nowMs = Date.now()) {
    this.pruneExpired(nowMs);
    return Array.from(this.lobbies.values())
      .map((item) => ({
        ...item,
        remainingMs: Math.max(0, item.expiresAt - nowMs),
        isExpired: nowMs >= item.expiresAt
      }))
      .sort((a, b) => {
        // Priorizar 2x Powder activos y más tiempo restante
        if (a.isExpired !== b.isExpired) return a.isExpired ? 1 : -1;
        if (a.eventId === '2x_powder' && b.eventId !== '2x_powder') return -1;
        if (b.eventId === '2x_powder' && a.eventId !== '2x_powder') return 1;
        return b.remainingMs - a.remainingMs;
      });
  }
}
