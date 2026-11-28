// Hypixel SkyBlock mayor encyclopedia in English and Spanish.
import { DEFAULT_LANG, getLang, translatePerk } from './i18n.js';

export const MAYORS_CATALOG = [
  {
    key: 'aatrox',
    name: 'Aatrox',
    role: { es: 'Slayers', en: 'Slayers' },
    color: '#ef4444',
    isSpecial: false,
    summary: {
      es: 'Reduce a la mitad el coste de las misiones de Slayer y mejora la experiencia de Slayer y el Hallazgo mágico.',
      en: 'Halves Slayer quest costs and grants extra Slayer XP and Magic Find.'
    },
    bestFor: { es: ['Slayers', 'Magic Find', 'Combate'], en: ['Slayers', 'Magic Find', 'Combat'] },
    mayorPerks: [
      { name: 'Slashed Pricing', description: 'Starting Slayer quests is half price.' },
      { name: 'Slayer XP Buff', description: 'Earn 25% more Slayer XP.' },
      { name: 'Pathfinder', description: 'Grants +20 Magic Find, doubled against Slayer bosses.' }
    ],
    ministerPerk: {
      es: {
        name: 'Mejora de experiencia de Slayer / Precios rebajados (según la elección)',
        description: 'Cuando Aatrox queda en 2.º puesto como Ministro, aporta la ventaja marcada como Ministro en la papeleta de esa elección (habitualmente Mejora de experiencia de Slayer o Precios rebajados).'
      },
      en: {
        name: 'Slayer XP Buff / Slashed Pricing (rotates)',
        description: 'When Aatrox places 2nd as Minister, he grants whichever perk is flagged as Minister on that election ballot.'
      }
    }
  },
  {
    key: 'cole',
    name: 'Cole',
    role: { es: 'Minería / Dwarven', en: 'Mining / Dwarven' },
    color: '#2dd4bf',
    isSpecial: false,
    summary: {
      es: 'Activa la Fiesta de minería, otorga +60 de Sabiduría minera y reduce un 25 % los tiempos de la Forja.',
      en: 'Triggers Mining Fiesta, grants +60 Mining Wisdom, and cuts Forge times by 25%.'
    },
    bestFor: { es: ['Dwarven Mines', 'Crystal Hollows', 'Forja'], en: ['Dwarven Mines', 'Crystal Hollows', 'Forge'] },
    mayorPerks: [
      { name: 'Prospection', description: 'Mining minions work 25% faster.' },
      { name: 'Mining XP Buff', description: 'Gain +60 Mining Wisdom on public islands.' },
      { name: 'Mining Fiesta', description: 'Gain +25 Mining Wisdom, +25% Mining Fortune, and collect Refined Minerals and Glossy Gemstones.' },
      { name: 'Molten Forge', description: 'Decrease the time it takes to forge items by 25%.' }
    ],
    ministerPerk: {
      es: {
        name: 'Forja ardiente',
        description: 'Reduce el tiempo de espera de la Forja de Dwarven Mines en un 25%.'
      },
      en: {
        name: 'Molten Forge',
        description: 'Decreases the time it takes to forge items in the Dwarven Mines by 25%.'
      }
    }
  },
  {
    key: 'diana',
    name: 'Diana',
    role: { es: 'Ritual Mitológico', en: 'Mythological Ritual' },
    color: '#fbbf24',
    isSpecial: false,
    summary: {
      es: 'Habilita el Ritual mitológico, otorga +10 de Rastreo y mejora la experiencia de mascotas.',
      en: 'Enables the Mythological Ritual (Griffin), +35% Pet XP, +10 Tracking, and extra Exp Share slots.'
    },
    bestFor: { es: ['Ritual Mitológico', 'Mascotas', 'Chimera'], en: ['Mythological Ritual', 'Pets', 'Chimera'] },
    mayorPerks: [
      { name: 'Mythological Ritual', description: 'Minister Diana will sell the Griffin Pet, which lets you find Mythological Creatures and unique items.' },
      { name: 'Pet XP Buff', description: 'Gain 35% more pet XP.' },
      { name: "Huntress' Intuition", description: 'Gain +10 Tracking.' },
      { name: 'Sharing is Caring', description: 'Unlocks 2 more Exp Share slots in your pets menu and increases the Exp Share rate by +10%!' }
    ],
    ministerPerk: {
      es: {
        name: 'Compartir es cuidar / Intuición de la cazadora (según la elección)',
        description: 'Como ministro, desbloquea dos ranuras para compartir experiencia y aumenta un 10 % la tasa de experiencia compartida, o bien otorga +10 de Rastreo, según la ventaja marcada en la elección.'
      },
      en: {
        name: "Sharing is Caring / Huntress' Intuition (rotates)",
        description: 'As Minister, grants whichever perk is marked as Minister on the current ballot (commonly Sharing is Caring or Huntress’ Intuition).'
      }
    }
  },
  {
    key: 'diaz',
    name: 'Diaz',
    role: { es: 'Economía y NPCs', en: 'Economy & NPCs' },
    color: '#f59e0b',
    isSpecial: false,
    summary: {
      es: 'Multiplica por diez el límite diario de compra en tiendas de PNJ y ofrece ventajas para las subastas y la próxima elección.',
      en: 'Multiplies daily NPC buy limits by 10x, enables Stock Exchange, Volume Trading, and Long Term Investment.'
    },
    bestFor: { es: ['Economía', 'NPC Flipping', 'Shen’s Auction'], en: ['Economy', 'NPC Flipping', 'Shen’s Auction'] },
    mayorPerks: [
      { name: 'Shopping Spree', description: 'Increase daily NPC buy limits by 10x.' },
      { name: 'Stock Exchange', description: 'Participate in the Stonks Auction for a chance to win Stock of Stonks!' },
      { name: 'Volume Trading', description: 'Doubles item quantity per Shen’s Auction and adds two extra Shen’s Special auctions.' },
      { name: 'Long Term Investment', description: 'The elected minister will appear as a candidate with all of their perks in the next election cycle.' }
    ],
    ministerPerk: {
      es: {
        name: 'Fiebre de compras / Inversión a largo plazo (según la elección)',
        description: 'Como Ministro aporta la ventaja marcada en la papeleta actual (habitualmente límite x10 en NPCs o Inversión a Largo Plazo).'
      },
      en: {
        name: 'Shopping Spree / Long Term Investment (rotates)',
        description: 'As Minister, grants the perk flagged as Minister on that election ballot.'
      }
    }
  },
  {
    key: 'finnegan',
    name: 'Finnegan',
    role: { es: 'Farming y Garden', en: 'Farming & Garden' },
    color: '#4ade80',
    isSpecial: false,
    summary: {
      es: 'Amplía las categorías del concurso de Jacob, atrae visitantes al Jardín, ayuda a combatir plagas y permite conseguir más pieles.',
      en: 'Expands Jacob’s Contest brackets (+10%), boosts Garden visitors, lowers Pest cooldown, and enables Pelt-pocalypse.'
    },
    bestFor: { es: ['Farming', 'Garden', 'Jacob’s Contest'], en: ['Farming', 'Garden', 'Jacob’s Contest'] },
    mayorPerks: [
      { name: 'GOATed', description: "Jacob's Farming Contest brackets include up to 10% more players each." },
      { name: 'Blooming Business', description: 'Garden Visitors reward Fine Flour and +10% Copper, with 20% higher rare visitor odds.' },
      { name: 'Pest Eradicator', description: "Pesthunter Phillip's Farming Fortune bonus lasts 60m and Pest cooldown is reduced by 20%." },
      { name: 'Grand Feast', description: 'Upgrades Harvest Feast into Grand Feast for a full SkyBlock year and opens the Grand Bakery.' },
      { name: 'Pelt-pocalypse', description: 'Earn 1.5x Pelts from Trevor the Trapper.' }
    ],
    ministerPerk: {
      es: {
        name: 'Erradicador de plagas',
        description: 'La bonificación de Fortuna agrícola de Phillip dura 60 minutos y el tiempo de espera entre apariciones de plagas se reduce un 20 %.'
      },
      en: {
        name: 'Pest Eradicator',
        description: "Pesthunter Phillip's Farming Fortune bonus lasts 60m and Pest spawn cooldown is reduced by 20%."
      }
    }
  },
  {
    key: 'foxy',
    name: 'Foxy',
    role: { es: 'Eventos y Carnaval', en: 'Events & Carnival' },
    color: '#f472b6',
    isSpecial: false,
    summary: {
      es: 'Programa un evento adicional, abre el Carnaval y mejora las recompensas de varios eventos.',
      en: 'Schedules an extra event, opens the Carnival, and improves seasonal rewards.'
    },
    bestFor: { es: ['Eventos', 'Carnival', 'Spooky / Jerry'], en: ['Events', 'Carnival', 'Spooky / Jerry'] },
    mayorPerks: [
      { name: 'Sweet Benevolence', description: 'Grants extra Candy, Gifts, and Chocolate during seasonal events.' },
      { name: 'Extra Event', description: 'Schedules an additional seasonal event during the term.' },
      { name: 'A Time for Giving', description: 'Spawns Party Chests and special event chests with exclusive loot.' },
      { name: 'Chivalrous Carnival', description: 'Opens the Carnival in the Hub with minigames and unique masks.' }
    ],
    ministerPerk: {
      es: {
        name: 'Dulce generosidad / Carnaval caballeresco (según la elección)',
        description: 'Como Ministro habilita la ventaja marcada en esa papeleta (habitualmente Carnaval caballeresco o Dulce generosidad).'
      },
      en: {
        name: 'Sweet Benevolence / Chivalrous Carnival (rotates)',
        description: 'As Minister, enables whichever perk is flagged as Minister on that ballot.'
      }
    }
  },
  {
    key: 'marina',
    name: 'Marina',
    role: { es: 'Pesca', en: 'Fishing' },
    color: '#06b6d4',
    isSpecial: false,
    summary: {
      es: 'Activa el Festival de pesca los tres primeros días de cada mes y mejora la Sabiduría pesquera y la captura de criaturas marinas.',
      en: 'Starts Fishing Festival (days 1–3 of every month), +15 Sea Creature Chance, +50 Fishing Wisdom, and Double Hook.'
    },
    bestFor: { es: ['Pesca', 'Festival de Pesca', 'Tiburones'], en: ['Fishing', 'Fishing Festival', 'Sharks'] },
    mayorPerks: [
      { name: 'Fishing XP Buff', description: 'Gain +50 Fishing Wisdom on public islands.' },
      { name: 'Luck of the Sea 2.0', description: 'Gain +15 Sea Creature Chance.' },
      { name: 'Fishing Festival', description: 'Start a special fishing event the first 3 days of each month!' },
      { name: 'Double Trouble', description: 'Every 1 Sea Creature Chance grants +0.1% Double Hook Chance.' }
    ],
    ministerPerk: {
      es: {
        name: 'Festival de pesca',
        description: 'Activa el Festival de Pesca durante los primeros 3 días de cada mes de SkyBlock.'
      },
      en: {
        name: 'Fishing Festival',
        description: 'Starts the Fishing Festival during the first 3 days of each SkyBlock month.'
      }
    }
  },
  {
    key: 'paul',
    name: 'Paul',
    role: { es: 'Mazmorras (Dungeons)', en: 'Dungeons' },
    color: '#a855f7',
    isSpecial: false,
    summary: {
      es: 'Otorga 10 puntos extra en mazmorras, reduce un 20 % el precio de los cofres de recompensa y potencia las bendiciones.',
      en: 'Grants +10 bonus Dungeon Score (EZPZ), 20% cheaper Dungeon chests, and 25% stronger blessings.'
    },
    bestFor: { es: ['Dungeons', 'Catacombs', 'S+ Runs'], en: ['Dungeons', 'Catacombs', 'S+ Runs'] },
    mayorPerks: [
      { name: 'EZPZ', description: 'Gain +10 bonus score on dungeon runs.' },
      { name: 'Marauder', description: 'Dungeon reward chests are 20% cheaper.' },
      { name: 'Benediction', description: 'Blessings inside Dungeons are 25% stronger.' }
    ],
    ministerPerk: {
      es: {
        name: 'Pan comido / Saqueador (según la elección)',
        description: 'Como Ministro aplica la ventaja marcada como Ministro en la papeleta de esa elección.'
      },
      en: {
        name: 'EZPZ / Marauder (rotates)',
        description: 'As Minister, grants whichever perk is flagged as Minister on that ballot.'
      }
    }
  },
  {
    key: 'derpy',
    name: 'Derpy',
    role: { es: 'Alcalde Especial', en: 'Special Mayor' },
    color: '#c084fc',
    isSpecial: true,
    summary: {
      es: 'Otorga un 50 % más de experiencia de habilidades, duplica la producción de minions y la vida de los monstruos, y cuadruplica los impuestos del Bazar y de la Casa de Subastas.',
      en: '+50% Skill XP across everything, 2x minion output, 4x Bazaar and Auction House taxes, and doubles mob HP.'
    },
    bestFor: { es: ['Subir Skills', 'Minions', 'Foraging / Alchemy'], en: ['Skill Grinding', 'Minions', 'Foraging / Alchemy'] },
    mayorPerks: [
      { name: 'TURBO MINIONS!!!', description: 'Minions have double the output!' },
      { name: 'QUAD TAXES!!!', description: 'Quadruples Bazaar and Auction House taxes.' },
      { name: 'DOUBLE MOBS HP!!!', description: 'All monsters have double health.' },
      { name: 'MOAR SKILLZ!!!', description: 'Gain +50% more skill experience.' }
    ],
    ministerPerk: null
  },
  {
    key: 'jerry',
    name: 'Jerry',
    role: { es: 'Alcalde Especial', en: 'Special Mayor' },
    color: '#60a5fa',
    isSpecial: true,
    summary: {
      es: 'Activa las ventajas de otros alcaldes cada seis horas, aumenta un 10 % casi todas las estadísticas y permite conseguir cajas de Jerry.',
      en: 'Perkpocalypse: rotates other mayors’ perks every 6 hours, +10% to all stats, and Jerry Boxes.'
    },
    bestFor: { es: ['Todo el contenido', 'Jerry Boxes', 'Stats'], en: ['All Content', 'Jerry Boxes', 'Stats'] },
    mayorPerks: [
      { name: 'Perkpocalypse', description: 'Periodically activates all perks of another mayor for 6 real-life hours.' },
      { name: 'Statspocalypse', description: 'Increases almost all stats by +10%.' },
      { name: 'Jerrypocalypse', description: 'Hidden Jerrys spawn while grinding to drop Jerry Boxes.' }
    ],
    ministerPerk: null
  },
  {
    key: 'scorpius',
    name: 'Scorpius',
    role: { es: 'Alcalde Especial', en: 'Special Mayor' },
    color: '#f97316',
    isSpecial: true,
    summary: {
      es: 'Regala monedas a sus votantes y añade más rondas y objetos especiales a las Subastas Oscuras.',
      en: 'Offers a coin Bribe to voters and turns Dark Auctions into 7-round Darker Auctions with special items.'
    },
    bestFor: { es: ['Dark Auction', 'Midas Staff', 'Monedas'], en: ['Dark Auction', 'Midas Staff', 'Coins'] },
    mayorPerks: [
      { name: 'Bribe', description: 'If Scorpius wins and you voted for him, he offers you coins as a token of gratitude.' },
      { name: 'Darker Auctions', description: 'Dark Auctions have 7 rounds and include exclusive items.' }
    ],
    ministerPerk: null
  }
];

export function getLocalizedMayorsCatalog(lang = getLang()) {
  return MAYORS_CATALOG.map((m) => ({
    key: m.key,
    name: m.name,
    role: m.role[lang] ?? m.role[DEFAULT_LANG],
    color: m.color,
    isSpecial: m.isSpecial,
    summary: m.summary[lang] ?? m.summary[DEFAULT_LANG],
    bestFor: m.bestFor[lang] ?? m.bestFor[DEFAULT_LANG],
    mayorPerks: m.mayorPerks.map((p) => translatePerk(p, lang)),
    ministerPerk: m.ministerPerk?.[lang] ?? m.ministerPerk?.[DEFAULT_LANG] ?? null
  }));
}
