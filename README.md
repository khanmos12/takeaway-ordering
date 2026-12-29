# Takeaway Ordering System — standalone version

Your own copy. No Muse hosting, no per-order commission. It runs on your
server, with your domain, and orders are saved in `data.json` on that server.

The menu inside is the **demo menu** ("Spice Route Kitchen"). To make it
yours, log in to the kitchen screen (`/admin`) and use **Shop & menu
settings** — change the shop name, delivery fee, minimum order, dishes and
prices there, no code needed. Or send Muse a photo of your menu and it will
put the real one in before you upload.

## What you need
- A VPS / cloud server (or any hosting that runs **Node.js 18+**)
- That's it — there are no packages to install (`npm install` not needed)

> On cPanel/shared hosting with only PHP + MySQL and no Node.js? This version
> won't run there. Tell Muse and a PHP/MySQL version will be made instead.

## Install (VPS)
1. Upload this whole folder to your server, e.g. `/var/www/ordering`
2. Start it with your own admin password:
   ```
   cd /var/www/ordering
   ADMIN_PASSWORD=choose-a-strong-password PORT=3000 node server.js
   ```
3. Open `http://your-server:3000` — customers order there.
   Kitchen screen: `http://your-server:3000/admin`
4. Place a test order and check it appears on the kitchen screen.

## Keep it running + put it on your domain
Use a process manager so it restarts automatically, e.g. PM2:
```
npm install -g pm2
ADMIN_PASSWORD=choose-a-strong-password pm2 start server.js --name ordering
pm2 save
```
Then point your domain (e.g. `order.yourtakeaway.co.uk`) at the server and put
Nginx or Caddy in front for HTTPS. Caddy is the simplest — it gets a free
HTTPS certificate automatically.

## Day-to-day
- **New orders** appear on `/admin` (refreshes every 15 seconds). Move them
  through preparing → ready → completed.
- **Pause ordering**: the **Pause ordering** button at the top of `/admin`
  stops new orders instantly — for closing time, a holiday, or a rush you
  cannot keep up with. Customers still see the menu plus your closed message
  (set it under **Shop & menu settings**), and the server refuses orders while
  paused, so none can slip in. Tap **Resume ordering** to reopen.
- **Printing (browser)**: each order on `/admin` has a **Print receipt** button
  formatted for an 80mm thermal receipt printer. Tick **Auto-print new orders**
  to print new orders as they arrive while the kitchen screen stays open. For
  silent printing with no print dialog, set the receipt printer as the
  computer's default printer and run Chrome in kiosk printing mode
  (`--kiosk-printing`).
- **Printing (Epson TM-m30III, recommended)**: this printer supports Epson
  **Server Direct Print**, so it can fetch and print orders by itself — no
  kitchen screen needs to stay open. Start the server with a printer secret:
  ```
  ADMIN_PASSWORD=choose-a-strong-password PRINTER_KEY=choose-a-long-secret PORT=3000 node server.js
  ```
  Then, in the printer's settings (Epson TM Utility app or its web config page),
  enable **Server Direct Print** and set the server URL to:
  ```
  https://your-domain/epson/print?key=choose-a-long-secret
  ```
  Use HTTPS on your real domain. The printer polls that address, prints each
  new order, and confirms back; unconfirmed jobs are retried after 2 minutes.
  Optionally also set `PRINTER_ID` on the server and the same ID on the printer
  so only that printer can collect jobs.
  - **Checking it works**: open the kitchen screen (`/admin`). It shows whether
    the printer is online (it checks in every few seconds), and **Send test
    print** queues a test receipt — no fake order needed. Each order also
    shows "Printed" with the time, or "Waiting for printer". If the printer
    shows as never seen, it is not reaching the server: check it is online
    (Ethernet/Wi-Fi) and that its Server Direct Print URL and key are right.
- **Menu/prices/settings**: edit them in **Shop & menu settings** on the
  kitchen screen (`/admin`) — add/remove dishes, change prices, mark items
  unavailable. Changes show to customers straight away, no restart needed.
  Keep a backup copy of `data.json` — it holds your menu and all orders.
- **Payments**: this version is pay on collection/delivery. Online card
  payments (e.g. Stripe, 1.5% + 20p per UK card order) can be added — ask Muse.
- **Security**: always set `ADMIN_PASSWORD`, use HTTPS in production, and back
  up `data.json` regularly.

## Deploy on Render (free demo link)

A `render.yaml` blueprint is included. In the Render dashboard:
**New → Blueprint** and connect the repo containing this folder
(`render.yaml` at the repo root), or create a **Web Service** manually:

| Setting | Value |
|---|---|
| Runtime | Node |
| Plan | Free |
| Region | Frankfurt (closest to the UK) |
| Build command | `npm install` (no dependencies — instant) |
| Start command | `npm start` |
| Health check path | `/healthz` |
| Env vars | `ADMIN_PASSWORD` and `PRINTER_KEY` — use **Generate** for both, or set your own |

Your link will be `https://spice-route-kitchen-ordering.onrender.com`
(if that name is taken, Render will ask you to pick another).
Kitchen screen: add `/admin`. To log in, read the generated
`ADMIN_PASSWORD` under **Dashboard → your service → Environment** — or
replace it there with a password of your own, which is recommended.

**Free-tier caveats (demo only):** the service sleeps after ~15 minutes
with no visitors, so the next person waits about a minute for it to wake;
and its filesystem is temporary, so orders and menu edits reset to the demo
menu whenever it restarts or wakes. That is fine for showing a customer how
it looks and works. For real trading, use your own server (above) or a paid
Render instance with a persistent disk (`DATA_FILE` can point at it).

**Printer on Render:** point the Epson's Server Direct Print URL at
`https://your-service.onrender.com/epson/print?key=YOUR_PRINTER_KEY`.
Note the printer's polling keeps the free service awake while it is on.
