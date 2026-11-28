# SkyBlock Hub

A dashboard for Hypixel SkyBlock. Check when the next Dark Auction starts, which perks the mayor has, or where someone last reported 2x Powder.

![Dark overview with the SkyBlock clock, current mayor, server reports, and event agenda](docs/screenshots/overview.png)

## Run it locally

Use Node.js 20 or later. Run `npm start` from the project directory, then open [localhost:3000](http://localhost:3000). There are no packages to install. Set `PORT` if you need a different port.

- `npm run dev` restarts the server when you edit the code.
- `npm test` runs the test suite. [GitHub Actions](.github/workflows/ci.yml) runs it on Node.js 22 and 24.

## Using the dashboard

The dashboard starts in English. Pick **Español** from the language menu in the header to switch to Spanish. The browser remembers your choice.

- Scan upcoming events in the agenda, with a countdown and local start or end time on each row.
- Check the mayor, minister, and election candidates. The mayor encyclopedia is available offline.
- Report or confirm events in Dwarven Mines and Crystal Hollows. Use **Load demo reports** to try the tracker with sample data.
- Browse Fire Sales and Bazaar prices. The flipper estimates margins using tax, budget, and weekly trading volume.

## Server reports and hosting

Hypixel publishes election and Bazaar data. Events in individual servers come from reports sent by players or scripts. The server saves these to `data/lobbies.json` and sends changes to browsers via Server-Sent Events (SSE). Anyone using an instance can publish, confirm, or delete its reports.

To host the dashboard, run `npm start` on a service that supports Node.js. Keep `data/` between restarts to retain reports.

## API routes

| Method | Route | Use |
| --- | --- | --- |
| GET | `/api/health` | Check whether the server is up. |
| GET | `/api/skyblock/overview` | Load the overview data. |
| GET | `/api/skyblock/election` | Read the current administration and candidates. |
| GET | `/api/skyblock/firesales` | List active and upcoming sales. |
| GET | `/api/skyblock/bazaar` | Look up prices for featured items. |
| GET | `/api/skyblock/bazaar/flips` | Estimate margins by item. |
| GET | `/api/skyblock/contests` | List upcoming Jacob’s contests. |
| GET | `/api/lobbies` | List reports. Accepts `zone` and `event` filters. |
| GET | `/api/lobbies/stream` | Receive report updates via SSE. |
| POST | `/api/lobbies/report` | Create or update a report. |
| POST | `/api/lobbies/:serverId/confirm` | Confirm a report. |
| DELETE | `/api/lobbies/:serverId` | Delete a report. |
| POST / DELETE | `/api/lobbies/demo` | Load or remove the sample reports. |

Report 2x Powder with 15 minutes left:

```sh
curl -X POST http://localhost:3000/api/lobbies/report \
  -H 'Content-Type: application/json' \
  -d '{"serverId":"mini142A","zone":"dwarven_mines","eventId":"2x_powder","remainingSec":900}'
```

Routes are in [`server.js`](server.js), the browser code is in [`public/`](public/), and the data services are in [`src/`](src/). See [Decisions and changes](DECISIONS_AND_CHANGES.md) for the project notes.
