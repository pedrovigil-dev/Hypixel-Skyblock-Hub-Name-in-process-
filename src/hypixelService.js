// Cached client for the public Hypixel and EliteBot APIs.

const TRACKED_BAZAAR_ITEMS = [
  { id: 'BOOSTER_COOKIE', name: 'Booster Cookie', category: 'Economy' },
  { id: 'RECOMBOBULATOR_3000', name: 'Recombobulator 3000', category: 'Dungeons' },
  { id: 'REFINED_MITHRIL', name: 'Refined Mithril', category: 'Dwarven Mines' },
  { id: 'REFINED_TITANIUM', name: 'Refined Titanium', category: 'Dwarven Mines' },
  { id: 'GEMSTONE_MIXTURE', name: 'Gemstone Mixture', category: 'Crystal Hollows' },
  { id: 'ENCHANTED_MITHRIL', name: 'Enchanted Mithril', category: 'Dwarven Mines' },
  { id: 'GREEN_CANDY', name: 'Green Candy', category: 'Spooky Festival' },
  { id: 'PURPLE_CANDY', name: 'Purple Candy', category: 'Spooky Festival' },
  { id: 'STOCK_OF_STONKS', name: 'Stock of Stonks', category: 'Special' }
];

export function stripMinecraftColors(text = '') {
  return String(text)
    .replace(/§[0-9a-fk-or]/gi, '')
    .replace(/[\uE000-\uF8FF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatBazaarItemName(productId = '') {
  const clean = String(productId)
    .replace(/^ENCHANTMENT_ULTIMATE_/, 'Ultimate ')
    .replace(/^ENCHANTMENT_/, 'Enchant: ')
    .replace(/_/g, ' ')
    .toLowerCase();
  return clean.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function numOpt(val, fallback) {
  if (val === undefined || val === null || val === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Estimate margins for buying and reselling Bazaar items.
 */
export function computeBazaarFlips(products = {}, options = {}) {
  const taxRate = Math.min(0.1, Math.max(0, numOpt(options.taxRate, 0.0125)));
  const minVolume = Math.max(0, numOpt(options.minVolume, 5000));
  const minPrice = Math.max(1, numOpt(options.minPrice, 100));
  const maxPrice = Math.max(minPrice, numOpt(options.maxPrice, 50_000_000));
  const budget = Math.max(1000, numOpt(options.budget, 10_000_000));
  const search = String(options.search || '').trim().toLowerCase();
  const sortBy = String(options.sortBy || 'profit');
  const limit = Math.min(120, Math.max(1, numOpt(options.limit, 60)));

  const results = [];

  for (const [id, prod] of Object.entries(products)) {
    const qs = prod?.quick_status;
    if (!qs) continue;

    // Use the best bid and ask, falling back to quick_status.
    const buyOrderPrice = prod.sell_summary?.[0]?.pricePerUnit ?? qs.sellPrice;
    const sellOfferPrice = prod.buy_summary?.[0]?.pricePerUnit ?? qs.buyPrice;

    if (!Number.isFinite(buyOrderPrice) || !Number.isFinite(sellOfferPrice)) continue;
    if (buyOrderPrice < minPrice || buyOrderPrice > maxPrice) continue;
    if (qs.buyMovingWeek < minVolume || qs.sellMovingWeek < minVolume) continue;
    if (qs.buyOrders <= 0 || qs.sellOrders <= 0) continue;

    const netSellPrice = sellOfferPrice * (1 - taxRate);
    const margin = netSellPrice - buyOrderPrice;
    if (margin <= 0.1) continue;

    const roiPct = (margin / buyOrderPrice) * 100;
    const weeklyTurnover = Math.min(qs.buyMovingWeek, qs.sellMovingWeek);
    // Estimate hourly liquidity from the weekly volume.
    const hourlyCap = Math.max(1, Math.floor(weeklyTurnover / 168));
    const maxByBudget = Math.floor(budget / buyOrderPrice);
    const suggestedQty = Math.min(hourlyCap, maxByBudget);
    if (suggestedQty <= 0) continue;

    const estimatedProfit = suggestedQty * margin;
    const name = formatBazaarItemName(id);

    if (search && !id.toLowerCase().includes(search) && !name.toLowerCase().includes(search)) {
      continue;
    }

    results.push({
      id,
      name,
      buyOrderPrice: Math.round(buyOrderPrice * 10) / 10,
      sellOfferPrice: Math.round(sellOfferPrice * 10) / 10,
      margin: Math.round(margin * 10) / 10,
      roiPct: Math.round(roiPct * 100) / 100,
      buyMovingWeek: qs.buyMovingWeek,
      sellMovingWeek: qs.sellMovingWeek,
      weeklyTurnover,
      suggestedQty,
      estimatedProfit: Math.round(estimatedProfit),
      manipulationRisk: roiPct > 80
    });
  }

  results.sort((a, b) => {
    if (sortBy === 'margin') return b.margin - a.margin;
    if (sortBy === 'roi') return b.roiPct - a.roiPct;
    if (sortBy === 'volume') return b.weeklyTurnover - a.weeklyTurnover;
    // Default to estimated profit within the budget and hourly liquidity.
    return b.estimatedProfit - a.estimatedProfit;
  });

  return results.slice(0, limit);
}

export class HypixelService {
  constructor(fetchImpl = globalThis.fetch) {
    this.fetchImpl = fetchImpl;
    this.cache = new Map();
  }

  async _fetchCached(key, url, ttlMs, transformFn) {
    const now = Date.now();
    const cached = this.cache.get(key);
    if (cached && now - cached.fetchedAt < ttlMs) {
      return { ...cached.data, fromCache: true, cachedAt: cached.fetchedAt };
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const res = await this.fetchImpl(url, {
        headers: { 'User-Agent': 'HypixelSkyBlockHub-ES/1.0' },
        signal: controller.signal
      });
      clearTimeout(timer);

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from ${url}`);
      }
      const raw = await res.json();
      const transformed = transformFn ? transformFn(raw) : raw;
      this.cache.set(key, { fetchedAt: now, data: transformed });
      return { ...transformed, fromCache: false, cachedAt: now };
    } catch (err) {
      if (cached) {
        return {
          ...cached.data,
          fromCache: true,
          stale: true,
          cachedAt: cached.fetchedAt,
          warning: err.message
        };
      }
      return {
        unavailable: true,
        error: err.message,
        cachedAt: null
      };
    }
  }

  async getElection() {
    return this._fetchCached(
      'election',
      'https://api.hypixel.net/v2/resources/skyblock/election',
      60_000,
      (raw) => {
        const formatPerks = (perks = []) =>
          perks.map((p) => ({
            name: p.name,
            description: stripMinecraftColors(p.description),
            descriptionRaw: p.description,
            minister: Boolean(p.minister)
          }));

        const mayor = raw.mayor
          ? {
              key: raw.mayor.key,
              name: raw.mayor.name,
              perks: formatPerks(raw.mayor.perks),
              minister: raw.mayor.minister
                ? {
                    key: raw.mayor.minister.key,
                    name: raw.mayor.minister.name,
                    perk: raw.mayor.minister.perk
                      ? {
                          name: raw.mayor.minister.perk.name,
                          description: stripMinecraftColors(raw.mayor.minister.perk.description),
                          descriptionRaw: raw.mayor.minister.perk.description,
                          minister: true
                        }
                      : null
                  }
                : null
            }
          : null;

        const candidates = (raw.current?.candidates || [])
          .map((c) => {
            const formattedPerks = formatPerks(c.perks);
            const ministerPerk = formattedPerks.find((p) => p.minister) || null;
            return {
              key: c.key,
              name: c.name,
              votes: c.votes || 0,
              perks: formattedPerks,
              ministerPerk
            };
          })
          .sort((a, b) => b.votes - a.votes);

        const totalVotes = candidates.reduce((acc, c) => acc + c.votes, 0);

        return {
          success: Boolean(raw.success),
          lastUpdated: raw.lastUpdated || null,
          mayor,
          current: raw.current
            ? {
                year: raw.current.year,
                totalVotes,
                candidates: candidates.map((c) => ({
                  ...c,
                  voteShare: totalVotes > 0 ? Number(((c.votes / totalVotes) * 100).toFixed(1)) : 0
                }))
              }
            : null
        };
      }
    );
  }

  async getFireSales() {
    return this._fetchCached(
      'firesales',
      'https://api.hypixel.net/v2/skyblock/firesales',
      60_000,
      (raw) => {
        const now = Date.now();
        const sales = Array.isArray(raw.sales) ? raw.sales : [];
        return {
          success: Boolean(raw.success),
          sales: sales
            .map((s) => ({
              itemId: s.item_id,
              start: s.start,
              end: s.end,
              amount: s.amount,
              price: s.price,
              isActive: now >= s.start && now <= s.end,
              isUpcoming: now < s.start
            }))
            .sort((a, b) => a.start - b.start)
        };
      }
    );
  }

  async _getRawBazaar() {
    return this._fetchCached(
      'bazaar_raw',
      'https://api.hypixel.net/v2/skyblock/bazaar',
      60_000,
      (raw) => ({
        success: Boolean(raw.success),
        lastUpdated: raw.lastUpdated || null,
        products: raw.products || {}
      })
    );
  }

  async getBazaarHighlights() {
    const raw = await this._getRawBazaar();
    if (raw.unavailable) return raw;

    const products = raw.products || {};
    const items = TRACKED_BAZAAR_ITEMS.map((meta) => {
      const prod = products[meta.id];
      const qs = prod?.quick_status;
      return {
        id: meta.id,
        name: meta.name,
        category: meta.category,
        buyPrice: qs ? Math.round(qs.buyPrice * 10) / 10 : null,
        sellPrice: qs ? Math.round(qs.sellPrice * 10) / 10 : null,
        buyVolume: qs ? qs.buyVolume : 0,
        sellVolume: qs ? qs.sellVolume : 0
      };
    });

    return {
      success: raw.success,
      lastUpdated: raw.lastUpdated,
      fromCache: raw.fromCache,
      stale: raw.stale,
      items
    };
  }

  async getBazaarFlips(options = {}) {
    const raw = await this._getRawBazaar();
    if (raw.unavailable) return raw;

    const flips = computeBazaarFlips(raw.products || {}, options);
    return {
      success: raw.success,
      lastUpdated: raw.lastUpdated,
      fromCache: raw.fromCache,
      stale: raw.stale,
      totalProducts: Object.keys(raw.products || {}).length,
      flips
    };
  }

  async getUpcomingContests() {
    return this._fetchCached(
      'contests',
      'https://api.elitebot.dev/contests/at/now',
      120_000,
      (raw) => ({
        success: true,
        raw
      })
    );
  }
}
