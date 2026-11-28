# Decisions and changes

## November 28, 2026

- **Dark layout.** The overview groups the clock, mayor, and server tracker into one panel. Events use a single agenda with aligned countdowns so the next few starts and ends are easier to compare. The [styles](public/styles.css) also stack the agenda on narrow screens.
- **Language.** English is the default. The header menu switches between English and Spanish and saves the choice in the browser. The calendar, report form, Bazaar, and messages use that same setting. The site uses the original text for player notes and mayor perks it cannot translate. Interface strings and perk translations live in [`i18n.js`](public/js/i18n.js).
- **Design.** The clock gets more room on the overview page, and event colors are used for the icon and countdown. The controls, tables, and dialogs were checked in Chrome at widths from 320 to 1440 px. See [`styles.css`](public/styles.css).
- **GitHub.** The [README](README.md) covers setup and API routes, with a screenshot taken using sample reports. Runtime data and local work files stay out of Git. The [test workflow](.github/workflows/ci.yml) runs on pushes and pull requests with Node.js 22 and 24.

## How it works

- **Calendar.** The browser, server, and tests share [`calendar.js`](public/js/calendar.js), so they use the same rules to convert SkyBlock dates and calculate countdowns.
- **Hypixel data.** The [API client](src/hypixelService.js) caches elections, Fire Sales, and Bazaar data for a minute. If a request fails, it uses the last response when one is available.
- **Server reports.** Hypixel’s public API gives no per-server event data. [`lobbyStore.js`](src/lobbyStore.js) saves player reports, checks which events belong to each zone, and removes expired entries.
- **Bazaar.** The flipper uses the best prices in the order book and subtracts tax. Budget and trading volume cap the suggested quantity. The table flags margins above 80% ROI.
- **Tests.** The [HTTP tests](tests/app.test.js) call the request handler directly and use sample responses from Hypixel and a temporary file for reports. They can run without opening a port.
