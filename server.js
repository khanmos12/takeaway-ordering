// Spice Route Kitchen — standalone takeaway ordering system
// No dependencies. Requires Node.js 18+.
// Run:  ADMIN_PASSWORD=your-password node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
// No default password: if ADMIN_PASSWORD is unset the kitchen screen stays
// locked (login always refused) rather than opening with a known password.
// On Render this is set for you (see render.yaml generateValue).
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
// Epson Server Direct Print (e.g. TM-m30III): set PRINTER_KEY to a long secret
// and point the printer at https://your-domain/epson/print?key=YOUR_SECRET
const PRINTER_KEY = process.env.PRINTER_KEY || '';
const PRINTER_ID = process.env.PRINTER_ID || '';
// DATA_FILE can point at a persistent disk if you have one. On Render's free
// tier the filesystem is ephemeral: data.json is re-seeded from the demo menu
// whenever the service restarts or wakes from sleep, so orders/menu edits
// made there are for demo only. On your own server it persists as normal.
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data.json');

const dish = (id, name, description, price, category, opts = {}) => ({
  id, name, description, price, category, available: true,
  veg: Boolean(opts.veg), spice: opts.spice || 0, popular: Boolean(opts.popular)
});
const seed = {
  settings: { shopName: 'Spice Route Kitchen', deliveryFee: 2.5, freeDeliveryOver: 25, minimumOrder: 12, acceptingOrders: true, closedMessage: 'We are closed right now — please order again when we reopen.' },
  menu: [
    dish('m1', 'Onion Bhaji (4)', 'Crisp spiced onion fritters with mint sauce', 4.5, 'Starters', { veg: true, spice: 1, popular: true }),
    dish('m2', 'Vegetable Samosa (2)', 'Flaky pastry, spiced potato and peas, tamarind dip', 3.95, 'Starters', { veg: true, spice: 1 }),
    dish('m3', 'Chicken Tikka Starter', 'Chargrilled marinated chicken, salad and mint sauce', 5.95, 'Starters', { spice: 2 }),
    dish('m4', 'Sheek Kebab', 'Minced lamb with green chilli and coriander, from the tandoor', 5.95, 'Starters', { spice: 2 }),
    dish('m5', 'Prawn Puri', 'Spiced prawns on a light, puffed fried bread', 6.95, 'Starters', { spice: 1 }),
    dish('m6', 'Paneer Tikka', 'Chargrilled Indian cheese with peppers and onions', 5.95, 'Starters', { veg: true, spice: 2 }),
    dish('m7', 'Chicken Tikka (Main)', 'Tandoor-grilled chicken pieces with salad and sauce', 11.95, 'Tandoori & Grill', { spice: 2 }),
    dish('m8', 'Tandoori Mixed Grill', 'Chicken tikka, sheek kebab, lamb chops and wings, sizzling', 15.95, 'Tandoori & Grill', { spice: 2, popular: true }),
    dish('m9', 'Lamb Chops', 'Marinated overnight, chargrilled in the clay oven', 14.95, 'Tandoori & Grill', { spice: 2 }),
    dish('m10', 'Salmon Tikka', 'Salmon fillet in a spiced yoghurt marinade, gently charred', 14.95, 'Tandoori & Grill', { spice: 1 }),
    dish('m11', 'Chicken Tikka Masala', 'Creamy tomato and fenugreek sauce — the nation\'s favourite', 10.95, 'Curries', { spice: 1, popular: true }),
    dish('m12', 'Butter Chicken', 'Rich, silky tomato-butter sauce with tandoori chicken', 11.5, 'Curries', { spice: 1 }),
    dish('m13', 'Chicken Korma', 'Mild and creamy, ground almonds and coconut', 10.5, 'Curries', { spice: 0 }),
    dish('m14', 'Lamb Rogan Josh', 'Slow-cooked lamb in a rich, aromatic tomato sauce', 12.95, 'Curries', { spice: 2, popular: true }),
    dish('m15', 'Lamb Bhuna', 'Thick, well-spiced sauce clinging to tender lamb', 12.5, 'Curries', { spice: 2 }),
    dish('m16', 'Chicken Madras', 'Properly hot, with lemon and fresh coriander', 10.95, 'Curries', { spice: 3 }),
    dish('m17', 'King Prawn Bhuna', 'King prawns in a thick, medium-spiced onion sauce', 14.95, 'Curries', { spice: 2 }),
    dish('m18', 'Saag Paneer', 'Spinach and Indian cheese with garlic and ginger', 9.95, 'Curries', { veg: true, spice: 1 }),
    dish('m19', 'Vegetable Curry', 'Seasonal vegetables in a medium house sauce', 8.95, 'Curries', { veg: true, spice: 2 }),
    dish('m20', 'Dal Tadka', 'Yellow lentils tempered with garlic and cumin', 8.5, 'Curries', { veg: true, spice: 1 }),
    dish('m21', 'Chicken Biryani', 'Fragrant layered rice, served with vegetable curry sauce', 11.95, 'Biryani & Rice', { spice: 2, popular: true }),
    dish('m22', 'Lamb Biryani', 'Tender lamb layered with saffron rice, curry sauce on the side', 13.95, 'Biryani & Rice', { spice: 2 }),
    dish('m23', 'Vegetable Biryani', 'Garden vegetables and whole spices, with raita', 9.95, 'Biryani & Rice', { veg: true, spice: 1 }),
    dish('m24', 'Pilau Rice', 'Basmati with whole spices and a hint of saffron', 3.5, 'Biryani & Rice', { veg: true }),
    dish('m25', 'Steamed Rice', 'Plain fluffy basmati', 3.0, 'Biryani & Rice', { veg: true }),
    dish('m26', 'Mushroom Rice', 'Basmati stir-fried with mushrooms and spring onion', 3.95, 'Biryani & Rice', { veg: true }),
    dish('m27', 'Plain Naan', 'Soft, pillowy, baked to order in the tandoor', 2.95, 'Breads', { veg: true }),
    dish('m28', 'Garlic Naan', 'Brushed with garlic butter and coriander', 3.95, 'Breads', { veg: true, popular: true }),
    dish('m29', 'Peshwari Naan', 'Sweet coconut and almond filling', 4.25, 'Breads', { veg: true }),
    dish('m30', 'Keema Naan', 'Stuffed with spiced minced lamb', 4.5, 'Breads', { spice: 1 }),
    dish('m31', 'Chapati', 'Thin wholemeal flatbread', 1.95, 'Breads', { veg: true }),
    dish('m32', 'Poppadoms (2)', 'Crisp lentil wafers — add the chutneys below', 2.5, 'Sides', { veg: true }),
    dish('m33', 'Mango Chutney', 'Sweet and tangy', 0.95, 'Sides', { veg: true }),
    dish('m34', 'Mint Raita', 'Cooling yoghurt with mint and cucumber', 1.5, 'Sides', { veg: true }),
    dish('m35', 'Bombay Potatoes', 'Potatoes tossed with mustard seed, turmeric and chilli', 4.95, 'Sides', { veg: true, spice: 2 }),
    dish('m36', 'Saag Aloo', 'Potatoes with spinach, garlic and ginger', 4.95, 'Sides', { veg: true, spice: 1 }),
    dish('m37', 'Chips', 'Thick-cut, lightly salted', 3.5, 'Sides', { veg: true }),
    dish('m38', 'Gulab Jamun (4)', 'Warm milk dumplings in rose-cardamom syrup', 4.5, 'Desserts', { veg: true }),
    dish('m39', 'Mango Kulfi', 'Traditional Indian ice cream, dense and creamy', 4.5, 'Desserts', { veg: true }),
    dish('m40', 'Coke 330ml', 'Chilled can', 1.5, 'Drinks', { veg: true }),
    dish('m41', 'Diet Coke 330ml', 'Chilled can', 1.5, 'Drinks', { veg: true }),
    dish('m42', 'Mango Lassi', 'Thick yoghurt drink blended with mango', 3.95, 'Drinks', { veg: true, popular: true }),
    dish('m43', 'Still Water 500ml', '', 1.25, 'Drinks', { veg: true })
  ],
  orders: []
};

function load() {
  try {
    if (!fs.existsSync(DATA_FILE)) throw new Error('no data file yet');
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (!parsed.settings || !Array.isArray(parsed.menu)) throw new Error('data file incomplete');
    if (!Array.isArray(parsed.orders)) parsed.orders = [];
    return parsed;
  } catch {
    // First run, ephemeral filesystem reset, or a damaged file: re-seed.
    const fresh = JSON.parse(JSON.stringify(seed));
    try {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(fresh, null, 2));
    } catch { /* read-only disk: run from memory rather than crash */ }
    return fresh;
  }
}
let db = load();
// Older data.json files may not have printer state yet.
if (!db.printer) db.printer = { lastSeenAt: null, lastPrintedAt: null, testPrint: null };
// Older data.json files may not have the open/closed switch yet: default to open.
if (typeof db.settings.acceptingOrders !== 'boolean') db.settings.acceptingOrders = true;
if (!db.settings.closedMessage) db.settings.closedMessage = seed.settings.closedMessage;
function save() {
  try { fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2)); }
  catch (e) { console.error('Could not save data.json:', e.message); }
}

const sessions = new Set();
function isAdmin(req) {
  const cookie = req.headers.cookie || '';
  const m = cookie.match(/session=([a-f0-9]+)/);
  return m && sessions.has(m[1]);
}
function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'Content-Type': type });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}
function readBody(req) {
  return new Promise(resolve => {
    let d = ''; req.on('data', c => d += c);
    req.on('end', () => { try { resolve(JSON.parse(d || '{}')); } catch { resolve({}); } });
  });
}
function readRawBody(req) {
  return new Promise(resolve => {
    let d = ''; req.on('data', c => d += c);
    req.on('end', () => resolve(d));
  });
}
const xmlEscape = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const gbp = n => '£' + Number(n || 0).toFixed(2);
function receiptLine(left, right, width = 42) {
  left = String(left); right = String(right);
  const gap = Math.max(1, width - left.length - right.length);
  return left + ' '.repeat(gap) + right;
}
function epsonReceiptXml(order) {
  const when = order.createdAt ? new Date(order.createdAt).toLocaleString('en-GB') : '';
  const lines = [
    `${order.type.toUpperCase()} ORDER`,
    `#${order.id}`,
    when,
    '-'.repeat(42),
    order.name,
    order.phone,
    ...(order.address ? [order.address] : []),
    ...(order.requestedTime ? [`Requested: ${order.requestedTime}`] : []),
    '-'.repeat(42),
    ...order.items.map(i => receiptLine(`${i.qty} x ${i.name}`, gbp(i.price * i.qty))),
    '-'.repeat(42),
    receiptLine('Subtotal', gbp(order.subtotal)),
    receiptLine('Delivery', gbp(order.deliveryFee)),
    receiptLine('TOTAL', gbp(order.total)),
    `Payment: Card payment only (pay by card on ${order.type === 'delivery' ? 'delivery' : 'collection'})`,
    ...(order.notes ? ['-'.repeat(42), `Notes: ${order.notes}`] : []),
    '-'.repeat(42),
    'Thank you'
  ];
  return `<?xml version="1.0" encoding="utf-8"?>
<PrintRequestInfo Version="2.00">
  <ePOSPrint>
    <Parameter>
      <devid>local_printer</devid>
      <timeout>10000</timeout>
      <printjobid>${xmlEscape(order.id)}</printjobid>
    </Parameter>
    <PrintData>
      <epos-print xmlns="http://www.epson-pos.com/schemas/2011/03/epos-print">
        <text lang="en" smooth="true"/>
        <text align="center" width="2" height="2">${xmlEscape(db.settings.shopName)}&#10;</text>
        <text align="left" width="1" height="1">${xmlEscape(lines.join('\n'))}&#10;</text>
        <feed line="2"/>
        <cut type="feed"/>
      </epos-print>
    </PrintData>
  </ePOSPrint>
</PrintRequestInfo>`;
}
function epsonTestXml(test) {
  const when = new Date(test.createdAt).toLocaleString('en-GB');
  const lines = [
    'TEST PRINT',
    `#${test.id}`,
    when,
    '-'.repeat(42),
    'If you can read this, your Epson',
    'printer is reaching the server over',
    'the internet and printing by itself.',
    'No kitchen computer needed.',
    '-'.repeat(42),
    'Next: place a test order and it',
    'should print the same way.'
  ];
  return `<?xml version="1.0" encoding="utf-8"?>
<PrintRequestInfo Version="2.00">
  <ePOSPrint>
    <Parameter>
      <devid>local_printer</devid>
      <timeout>10000</timeout>
      <printjobid>${xmlEscape(test.id)}</printjobid>
    </Parameter>
    <PrintData>
      <epos-print xmlns="http://www.epson-pos.com/schemas/2011/03/epos-print">
        <text lang="en" smooth="true"/>
        <text align="center" width="2" height="2">${xmlEscape(db.settings.shopName)}&#10;</text>
        <text align="left" width="1" height="1">${xmlEscape(lines.join('\n'))}&#10;</text>
        <feed line="2"/>
        <cut type="feed"/>
      </epos-print>
    </PrintData>
  </ePOSPrint>
</PrintRequestInfo>`;
}
const money = n => Math.round(n * 100) / 100;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');

  // Health check (Render pings this; also handy for uptime monitors)
  if (req.method === 'GET' && url.pathname === '/healthz') {
    return send(res, 200, { ok: true, shop: db.settings.shopName });
  }

  // Static pages
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/admin')) {
    const file = url.pathname === '/' ? 'index.html' : 'admin.html';
    return send(res, 200, fs.readFileSync(path.join(__dirname, 'public', file), 'utf8'), 'text/html');
  }

  // Dish/hero photos from public/images — filename only, no path traversal.
  if (req.method === 'GET' && url.pathname.startsWith('/images/')) {
    const MIME = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };
    let name;
    try { name = decodeURIComponent(url.pathname.slice('/images/'.length)); } catch { name = ''; }
    const ext = path.extname(name).toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]*\.(webp|jpg|jpeg|png)$/i.test(name) || !MIME[ext])
      return send(res, 404, { error: 'Not found.' });
    const imagesDir = path.join(__dirname, 'public', 'images');
    const filePath = path.resolve(imagesDir, name);
    if (!filePath.startsWith(imagesDir + path.sep) || !fs.existsSync(filePath))
      return send(res, 404, { error: 'Not found.' });
    res.writeHead(200, { 'Content-Type': MIME[ext], 'Cache-Control': 'public, max-age=86400' });
    return res.end(fs.readFileSync(filePath));
  }

  // Epson Server Direct Print: the printer polls this URL for jobs.
  // Configure on the printer: Server Direct Print URL =
  // https://your-domain/epson/print?key=YOUR_PRINTER_KEY
  if (req.method === 'POST' && url.pathname === '/epson/print') {
    if (!PRINTER_KEY || url.searchParams.get('key') !== PRINTER_KEY)
      return send(res, 401, 'Printer key required.', 'text/plain');
    const form = new URLSearchParams(await readRawBody(req));
    if (PRINTER_ID && form.get('ID') !== PRINTER_ID)
      return send(res, 401, 'Unknown printer ID.', 'text/plain');
    // Remember the printer reached us, so the kitchen screen can show it as
    // online. Polls come every few seconds, so only write to disk when the
    // stored time is over 30 seconds old.
    const nowIso = new Date().toISOString();
    const lastSaved = db.printer.lastSeenAt ? new Date(db.printer.lastSeenAt).getTime() : 0;
    db.printer.lastSeenAt = nowIso;
    if (Date.now() - lastSaved > 30000) save();
    if (form.get('ConnectionType') === 'SetResponse') {
      const response = form.get('ResponseFile') || '';
      const jobId = (response.match(/<printjobid>([^<]+)<\/printjobid>/) || [])[1];
      const success = /success="true"/.test(response);
      const test = db.printer.testPrint;
      if (test && test.id === jobId) {
        if (success) { test.printedAt = nowIso; db.printer.lastPrintedAt = nowIso; }
        else test.printQueuedAt = null;
        save();
      } else {
        const order = db.orders.find(o => o.id === jobId) ||
          db.orders.filter(o => o.printQueuedAt && !o.printedAt).sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
        if (order && success) { order.printedAt = nowIso; db.printer.lastPrintedAt = nowIso; save(); }
        if (order && !success) { order.printQueuedAt = null; save(); }
      }
      res.writeHead(200, { 'Content-Type': 'text/xml' });
      return res.end('');
    }
    // GetRequest (or anything else): hand over the oldest unprinted job —
    // a real order or a test print from the kitchen screen, whichever came
    // first. A job sent but not confirmed is retried after 2 minutes.
    const retryBefore = Date.now() - 2 * 60 * 1000;
    const due = j => j && !j.printedAt &&
      (!j.printQueuedAt || new Date(j.printQueuedAt).getTime() < retryBefore);
    const order = db.orders
      .filter(o => o.status !== 'cancelled' && due(o))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
    const test = due(db.printer.testPrint) ? db.printer.testPrint : null;
    const job = test && (!order || test.createdAt < order.createdAt)
      ? { kind: 'test', item: test } : order ? { kind: 'order', item: order } : null;
    if (!job) {
      res.writeHead(200, { 'Content-Type': 'text/xml' });
      return res.end('');
    }
    job.item.printQueuedAt = nowIso; save();
    res.writeHead(200, { 'Content-Type': 'text/xml; charset=utf-8' });
    return res.end(job.kind === 'test' ? epsonTestXml(job.item) : epsonReceiptXml(job.item));
  }

  // Public menu + settings
  if (req.method === 'GET' && url.pathname === '/api/menu') {
    return send(res, 200, { settings: db.settings, menu: db.menu.filter(i => i.available) });
  }

  // Place order — prices are ALWAYS recalculated here, never trusted from the browser
  if (req.method === 'POST' && url.pathname === '/api/orders') {
    const b = await readBody(req);
    // Paused/closed from the kitchen screen: refuse here too, not just in the
    // browser, so no order can slip in while the shop is shut or too busy.
    if (db.settings.acceptingOrders === false)
      return send(res, 400, { error: db.settings.closedMessage });
    if (!b.name || !b.phone || !Array.isArray(b.items) || !b.items.length)
      return send(res, 400, { error: 'Name, phone and at least one item are required.' });
    if (b.type === 'delivery' && !b.address)
      return send(res, 400, { error: 'Delivery address is required.' });
    const lines = [];
    let subtotal = 0;
    for (const it of b.items) {
      const item = db.menu.find(m => m.id === it.id && m.available);
      const qty = Math.max(1, Math.min(50, parseInt(it.qty) || 0));
      if (!item || !qty) return send(res, 400, { error: 'An item in your basket is unavailable.' });
      lines.push({ id: item.id, name: item.name, price: item.price, qty });
      subtotal += item.price * qty;
    }
    subtotal = money(subtotal);
    if (subtotal < db.settings.minimumOrder)
      return send(res, 400, { error: `Minimum order is £${db.settings.minimumOrder.toFixed(2)}.` });
    const fee = b.type === 'delivery' && subtotal < db.settings.freeDeliveryOver ? db.settings.deliveryFee : 0;
    const order = {
      id: crypto.randomBytes(3).toString('hex').toUpperCase(),
      createdAt: new Date().toISOString(), status: 'new',
      name: String(b.name).slice(0, 80), phone: String(b.phone).slice(0, 30),
      type: b.type === 'delivery' ? 'delivery' : 'collection',
      address: String(b.address || '').slice(0, 200),
      requestedTime: String(b.requestedTime || '').slice(0, 40),
      notes: String(b.notes || '').slice(0, 300),
      items: lines, subtotal, deliveryFee: fee, total: money(subtotal + fee),
      printedAt: null, printQueuedAt: null
    };
    db.orders.unshift(order); save();
    return send(res, 201, { id: order.id, total: order.total });
  }

  // Track an order by its code
  if (req.method === 'GET' && url.pathname.startsWith('/api/orders/')) {
    const o = db.orders.find(x => x.id === url.pathname.split('/').pop().toUpperCase());
    return o ? send(res, 200, { id: o.id, status: o.status, total: o.total }) : send(res, 404, { error: 'Order not found.' });
  }

  // Admin login
  if (req.method === 'POST' && url.pathname === '/api/admin/login') {
    const b = await readBody(req);
    if (!ADMIN_PASSWORD)
      return send(res, 503, { error: 'Kitchen screen is locked: set ADMIN_PASSWORD on the server first.' });
    const given = Buffer.from(String(b.password || ''));
    const expected = Buffer.from(ADMIN_PASSWORD);
    if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected))
      return send(res, 401, { error: 'Wrong password.' });
    const token = crypto.randomBytes(24).toString('hex');
    sessions.add(token);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': `session=${token}; HttpOnly; Path=/; SameSite=Lax${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}` });
    return res.end(JSON.stringify({ ok: true }));
  }

  // Everything below needs admin login
  if (url.pathname.startsWith('/api/admin/')) {
    if (!isAdmin(req)) return send(res, 401, { error: 'Please log in.' });
    if (req.method === 'GET' && url.pathname === '/api/admin/orders') return send(res, 200, db.orders);
    if (req.method === 'GET' && url.pathname === '/api/admin/printer') {
      const lastSeen = db.printer.lastSeenAt ? new Date(db.printer.lastSeenAt).getTime() : null;
      return send(res, 200, {
        configured: Boolean(PRINTER_KEY),
        // The printer polls every few seconds when Server Direct Print is on.
        online: Boolean(lastSeen && Date.now() - lastSeen < 60000),
        lastSeenAt: db.printer.lastSeenAt,
        lastPrintedAt: db.printer.lastPrintedAt,
        testPrint: db.printer.testPrint
      });
    }
    if (req.method === 'POST' && url.pathname === '/api/admin/test-print') {
      if (!PRINTER_KEY)
        return send(res, 400, { error: 'Set PRINTER_KEY on the server first, then point the printer at /epson/print?key=YOUR_SECRET.' });
      db.printer.testPrint = {
        id: 'TEST-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
        createdAt: new Date().toISOString(), printQueuedAt: null, printedAt: null
      };
      save();
      return send(res, 201, { ok: true, id: db.printer.testPrint.id });
    }
    if (req.method === 'GET' && url.pathname === '/api/admin/menu') return send(res, 200, { settings: db.settings, menu: db.menu });
    if (req.method === 'POST' && url.pathname === '/api/admin/status') {
      const b = await readBody(req);
      const o = db.orders.find(x => x.id === b.id);
      if (!o || !['new', 'preparing', 'ready', 'completed', 'cancelled'].includes(b.status))
        return send(res, 400, { error: 'Invalid order or status.' });
      o.status = b.status; save();
      return send(res, 200, { ok: true });
    }
    if (req.method === 'POST' && url.pathname === '/api/admin/menu') {
      const b = await readBody(req);
      const num = (v, fallback) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.min(9999, Math.max(0, money(n))) : fallback;
      };
      if (Array.isArray(b.menu)) {
        db.menu = b.menu.slice(0, 500).map((i, idx) => ({
          id: String(i.id || ('m' + Date.now() + idx)).slice(0, 40),
          name: String(i.name || '').trim().slice(0, 100),
          description: String(i.description || '').slice(0, 200),
          price: num(i.price, 0),
          category: String(i.category || '').slice(0, 50),
          available: i.available !== false,
          veg: i.veg === true,
          spice: Math.max(0, Math.min(3, parseInt(i.spice) || 0)),
          popular: i.popular === true
        })).filter(i => i.name);
      }
      if (b.settings) {
        db.settings = {
          shopName: String(b.settings.shopName || db.settings.shopName).trim().slice(0, 80) || db.settings.shopName,
          deliveryFee: num(b.settings.deliveryFee, db.settings.deliveryFee),
          freeDeliveryOver: num(b.settings.freeDeliveryOver, db.settings.freeDeliveryOver),
          minimumOrder: num(b.settings.minimumOrder, db.settings.minimumOrder),
          acceptingOrders: typeof b.settings.acceptingOrders === 'boolean'
            ? b.settings.acceptingOrders : db.settings.acceptingOrders !== false,
          closedMessage: String(b.settings.closedMessage || db.settings.closedMessage).trim().slice(0, 200) || db.settings.closedMessage
        };
      }
      save();
      return send(res, 200, { ok: true, settings: db.settings, menu: db.menu });
    }
  }

  send(res, 404, { error: 'Not found.' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`${db.settings.shopName} ordering system running on port ${PORT}`);
  console.log(`Kitchen screen: /admin`);
  if (!ADMIN_PASSWORD) console.log('WARNING: ADMIN_PASSWORD is not set — kitchen screen is LOCKED until you set it.');
  if (!PRINTER_KEY) console.log('Note: PRINTER_KEY is not set — Epson Server Direct Print is off.');
});
