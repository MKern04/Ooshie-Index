// Leaflog review suite: `node review-test.cjs` (needs Playwright + Chromium).
// Serves this folder on :8765, drives the real app, prints PASS/FAIL per checklist id.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const root = __dirname, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'leaflog-'));
const SHOTS = process.env.SHOTS || tmp;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!f.startsWith(root)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
}).listen(8765);
const res = []; const ok = (id, c, msg) => res.push(`${c ? 'PASS' : 'FAIL'} ${id.padEnd(4)} ${msg}`);
const URL0 = 'http://localhost:8765/';

/* JPEG fixture with an EXIF DateTimeOriginal, built by hand (no third-party content). */
function withExif(jpeg, date /* YYYY:MM:DD HH:MM:SS */) {
  const t = Buffer.alloc(64); t.write('II', 0); t.writeUInt16LE(42, 2); t.writeUInt32LE(8, 4);
  t.writeUInt16LE(1, 8); t.writeUInt16LE(0x8769, 10); t.writeUInt16LE(4, 12); t.writeUInt32LE(1, 14); t.writeUInt32LE(26, 18); t.writeUInt32LE(0, 22);
  t.writeUInt16LE(1, 26); t.writeUInt16LE(0x9003, 28); t.writeUInt16LE(2, 30); t.writeUInt32LE(20, 32); t.writeUInt32LE(44, 36); t.writeUInt32LE(0, 40);
  t.write(date + '\0', 44, 'latin1');
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), t]);
  const app1 = Buffer.concat([Buffer.from([0xFF, 0xE1]), Buffer.from([(body.length + 2) >> 8, (body.length + 2) & 255]), body]);
  return Buffer.concat([jpeg.subarray(0, 2), app1, jpeg.subarray(2)]);
}
async function makeJpeg(page, hue, label) {
  const b64 = await page.evaluate(([h, l]) => { const c = document.createElement('canvas'); c.width = 600; c.height = 750; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 750); g.addColorStop(0, `hsl(${h},45%,70%)`); g.addColorStop(1, `hsl(${h},50%,25%)`); x.fillStyle = g; x.fillRect(0, 0, 600, 750);
    x.fillStyle = 'rgba(255,255,255,.85)'; x.font = 'bold 64px sans-serif'; x.fillText(l, 40, 120); return c.toDataURL('image/jpeg', .8).split(',')[1]; }, [hue, label]);
  return Buffer.from(b64, 'base64');
}
const daysAgo = n => { const d = new Date(Date.now() - n * 864e5); return d.toISOString().slice(0, 10); };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const pg = await ctx.newPage();
  const errs = []; const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('dialog', d => d.accept()); };
  watch(pg);
  await pg.goto(URL0); await pg.waitForSelector('.empty');
  ok('M1', await pg.isVisible('text=No plants yet'), 'empty state on first run');

  // fixtures
  const img1 = withExif(await makeJpeg(pg, 120, 'Jul 2023'), '2023:07:22 10:00:00'); fs.writeFileSync(path.join(tmp, 'a.jpg'), img1);
  const img2 = withExif(await makeJpeg(pg, 90, 'Jan 2024'), '2024:01:15 09:30:00'); fs.writeFileSync(path.join(tmp, 'b.jpg'), img2);

  // O2: add a plant with species, pot size, material, distance from window
  await pg.click('#addBtn');
  await pg.selectOption('#pf [name=lib]', 'Monstera');
  await pg.fill('#pf [name=name]', 'Stanley');
  await pg.selectOption('#pf [name=diam]', '15'); await pg.selectOption('#pf [name=material]', 'terracotta'); await pg.selectOption('#pf [name=spot]', 'sill');
  ok('O2a', /1½ cups/.test(await pg.textContent('#preview')), 'live suggestion shows amount while adding: ' + (await pg.textContent('#preview')).trim());
  await pg.fill('#pf [name=lastWater]', daysAgo(20));
  await pg.setInputFiles('#pf [name=photo]', path.join(tmp, 'a.jpg'));
  await pg.click('#pf .dlg-head .btn.primary'); await pg.waitForFunction(() => state.plants.length === 1);
  const plan = await pg.evaluate(() => { const p = state.plants[0]; const w = waterPlan(p); return { every0: w.every0, every: w.every, amt: fmtAmount(w.ml), steps: w.g.steps.map(s => s.t).join('|'), photoDate: p.photos[0]?.date }; });
  ok('O2b', plan.every0 === 5 && plan.amt === '1½ cups', `interval+amount from species/pot/material/spot (${plan.every0}d, ${plan.amt})`);
  ok('O2c', /Terracotta/.test(plan.steps) && /windowsill/i.test(plan.steps), 'material and window distance each change the result');
  ok('O2d', await pg.evaluate(() => { const p = JSON.parse(JSON.stringify(state.plants[0])); const a = guidance(p).ml; p.pot.diam = 25; const g = guidance(p); return g.ml > a && g.every > 5; }), 'bigger pot → more water, less often');
  ok('O2e', await pg.evaluate(() => { state.settings.seasonal = true; state.settings.hemisphere = 'north'; return waterPlan(state.plants[0], '2026-01-10').every === 8 && waterPlan(state.plants[0], '2026-06-10').every === 5; }), 'eases off in winter (5d → 8d)');
  ok('O5a', plan.photoDate === '2023-07-22', `photo keeps the date it was taken (EXIF ${plan.photoDate})`);

  // second plant from library
  await pg.click('nav [data-tab=library]'); await pg.waitForSelector('[data-lib]');
  ok('O8', await pg.evaluate(() => LIBRARY.length) >= 50, `species library size: ${await pg.evaluate(() => LIBRARY.length)} (Tend says ~200)`);
  await pg.click('[data-lib="Snake plant"]'); await pg.fill('#pf [name=name]', 'Spike'); await pg.click('#pf .dlg-head .btn.primary');
  await pg.waitForFunction(() => state.plants.length === 2);

  // O1: Today, one plant at a time
  await pg.click('nav [data-tab=today]'); await pg.waitForSelector('#focus');
  const head = await pg.textContent('#view');
  ok('O1a', /2 to water today/i.test(head) && /0 of 2 done/.test(head) && await pg.locator('.progress i').count() === 2, 'progress: "2 to water today · 0 of 2 done" + segment bar');
  ok('O1b', /cups?/.test(await pg.textContent('#focus .amt')) && /Due \d+ days ago|Due today/.test(await pg.textContent('#focus')), 'card shows amount and how overdue');
  await pg.screenshot({ path: path.join(SHOTS, 'v2-today-focus.png') });
  const first = await pg.textContent('#focus .info a');
  const box = await pg.locator('#focus').boundingBox();
  await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await pg.mouse.down();
  await pg.mouse.move(box.x + 30, box.y + box.height / 2, { steps: 8 }); await pg.mouse.up();
  const second = await pg.textContent('#focus .info a');
  ok('O1c', first !== second, `swipe sideways → next plant (${first.trim()} → ${second.trim()})`);
  const b2 = await pg.locator('#focus').boundingBox();
  await pg.mouse.move(b2.x + b2.width / 2, b2.y + b2.height - 40); await pg.mouse.down();
  await pg.mouse.move(b2.x + b2.width / 2, b2.y + b2.height - 120, { steps: 5 });
  const fill = await pg.evaluate(() => parseFloat(document.querySelector('#focus').style.getPropertyValue('--fill')));
  ok('O1d', fill > 0 && fill < 100, `water fills as you drag (${fill.toFixed(0)}%)`);
  await pg.mouse.move(b2.x + b2.width / 2, b2.y + 20, { steps: 10 });
  const hintMid = await pg.textContent('#fhint');
  await pg.mouse.up(); await pg.waitForTimeout(400);
  ok('O1e', /Let go/.test(hintMid) && /1 of 2 done/.test(await pg.textContent('#view')), 'swipe up → watered, progress 1 of 2');
  ok('O9a', await pg.isVisible('.toast button'), 'undo offered');
  await pg.click('.toast button'); await pg.waitForTimeout(150);
  ok('O9b', /0 of 2 done/.test(await pg.textContent('#view')), 'undo restores the wrong-plant tap');
  await pg.focus('#focus'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(150);
  await pg.focus('#focus'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(150);
  ok('O1f', await pg.isVisible('.done-screen') && /2 of 2 done/.test(await pg.textContent('#view')), 'keyboard watering works; finished screen when all watered');
  await pg.screenshot({ path: path.join(SHOTS, 'v2-today-done.png') });
  ok('O9c', await pg.evaluate(() => state.plants.every(p => p.log.some(l => l.type === 'water' && l.date === todayISO() && l.ml > 0))), 'watering history records amount');

  // O6: plant wall
  await pg.click('nav [data-tab=plants]'); await pg.waitForSelector('.wall');
  ok('O6', await pg.locator('.tile').count() === 2 && await pg.locator('.tile img').count() === 1 && /2 plants in your care/.test(await pg.textContent('#view')), 'photo wall with next watering per plant');
  await pg.screenshot({ path: path.join(SHOTS, 'v2-plants-wall.png') });

  // O7 + O3: detail, why, override, reset
  await pg.click('.tile:has-text("Stanley")'); await pg.waitForSelector('.watercard');
  const wc = await pg.textContent('.watercard');
  ok('O7', /Next water/.test(wc) && /Give about/.test(wc) && /Every/.test(wc) && /Happy|Thirsty|Ready/.test(wc) && /moss pole/.test(wc), 'detail shows status, next date, amount, interval, care note');
  await pg.click('details.why summary');
  ok('O3a', /Terracotta/.test(await pg.textContent('details.why')), '"Why every N days?" explains each factor');
  await pg.screenshot({ path: path.join(SHOTS, 'v2-detail.png') });
  await pg.click('[data-adjust]'); await pg.fill('#adjForm [name=every]', '10'); await pg.fill('#adjForm [name=amt]', '2'); await pg.click('#adjForm button');
  await pg.waitForSelector('[data-reset]');
  const ov = await pg.evaluate(() => state.plants[0].waterOverride);
  ok('O3b', ov && ov.every === 10 && Math.abs(ov.ml - 473) < 2 && /Your own schedule/.test(await pg.textContent('.watercard')), 'your interval/amount kept and marked as your own');
  await pg.click('[data-reset]'); await pg.waitForTimeout(100);
  ok('O3c', await pg.evaluate(() => state.plants[0].waterOverride === null), 'reset to suggestion in one tap');

  // O5: growth timeline + compare
  const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('[data-addphoto=library]')]);
  await fc.setFiles(path.join(tmp, 'b.jpg')); await pg.waitForFunction(() => state.plants[0].photos.length === 2);
  ok('O5b', await pg.locator('.strip button').count() === 2 && /Photo 2 of 2/.test(await pg.textContent('#dlg')), 'timeline of dated photos');
  await pg.click('[data-compare]'); await pg.waitForSelector('#cmp');
  const cb = await pg.locator('#cmp').boundingBox();
  await pg.mouse.move(cb.x + cb.width * 0.5, cb.y + cb.height / 2); await pg.mouse.down(); await pg.mouse.move(cb.x + cb.width * 0.2, cb.y + cb.height / 2, { steps: 4 }); await pg.mouse.up();
  const x = await pg.evaluate(() => document.querySelector('#cmp').style.getPropertyValue('--x'));
  ok('O5c', parseFloat(x) < 30 && /177 days apart/.test(await pg.textContent('#dlg2')), `drag slider across two photos (--x=${x})`);
  await pg.screenshot({ path: path.join(SHOTS, 'v2-compare.png') });
  await pg.click('#dlg2 [data-close]'); await pg.click('#dlg [data-close]');

  // persistence (IndexedDB) incl. photos
  await pg.reload(); await pg.waitForSelector('main .wall');
  ok('X1', await pg.evaluate(() => state.plants.length === 2 && state.plants[0].photos.length === 2 && photoURL.size === 2), 'plants and photos persist across reload');

  // O4: "Watered it" via service worker (same code path as the notification button)
  await pg.evaluate(() => { const p = state.plants[1]; p.log = p.log.filter(l => l.type !== 'water'); recomputeLast(p); save(); });
  await pg.evaluate(() => saveChain);
  const swOk = await pg.evaluate(async () => { const reg = await navigator.serviceWorker.ready; return !!reg.active; });
  ok('X2', swOk, 'service worker active (offline + background)');
  await pg.evaluate(() => navigator.serviceWorker.ready.then(r => r.active.postMessage({ type: 'water-ids', ids: [state.plants[1].id] })));
  await pg.waitForFunction(() => state.plants[1].log.some(l => l.type === 'water' && l.note === 'via notification'), null, { timeout: 5000 }).catch(() => {});
  ok('O4a', await pg.evaluate(() => state.plants[1].log.some(l => l.type === 'water' && l.note === 'via notification')), '"Watered it" logs in background and open app updates');
  await pg.evaluate(() => { const p = state.plants[1]; p.log = p.log.filter(l => l.type !== 'water'); recomputeLast(p); save(); });
  await pg.evaluate(() => saveChain);
  const id1 = await pg.evaluate(() => state.plants[1].id);
  await pg.goto(URL0 + '?water=' + id1 + '#today'); await pg.waitForSelector('main .focus, main .done-screen');
  ok('O4b', await pg.evaluate(() => state.plants[1].log.some(l => l.type === 'water' && l.date === todayISO()) && !location.search), 'notification deep link logs watering');
  ok('O4c', await pg.evaluate(() => { const m = scheduleMirror(); return m.water.length === 2 && m.water.every(w => w.due && w.amount); }), 'schedule summary stored for background check');

  // cross-tab sync
  const pg2 = await ctx.newPage(); watch(pg2); await pg2.goto(URL0 + '#plants'); await pg2.waitForSelector('.wall');
  await pg.evaluate(() => { state.plants[0].name = 'Stanley II'; save(); });
  await pg2.waitForFunction(() => state.plants[0].name === 'Stanley II', null, { timeout: 4000 }).catch(() => {});
  ok('X3', await pg2.evaluate(() => state.plants[0].name === 'Stanley II'), 'changes sync across open tabs');
  await pg2.close();

  // backup with photos → erase → restore
  await pg.goto(URL0 + '#settings'); await pg.waitForSelector('#exp');
  let [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#exp')]);
  const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  ok('X4', bk.format === 'leaflog-backup' && Object.keys(bk.photos).length === 2 && bk.state.plants.length === 2, 'backup includes plants and photos');
  [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#ics')]);
  const ics = fs.readFileSync(await dl.path(), 'utf8');
  ok('X5', /RRULE:FREQ=DAILY;INTERVAL=\d+/.test(ics) && /cups?\)/.test(ics), 'calendar export with repeat + amount');
  [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#csv')]);
  ok('X6', /Watered/.test(fs.readFileSync(await dl.path(), 'utf8')), 'history CSV');
  await pg.click('#wipe'); await pg.waitForTimeout(100);
  ok('X7a', await pg.evaluate(() => state.plants.length === 0), 'erase all');
  const bkPath = path.join(tmp, 'bk.json'); fs.writeFileSync(bkPath, JSON.stringify(bk));
  await pg.setInputFiles('#importFile', bkPath); await pg.waitForFunction(() => state.plants.length === 2);
  await pg.reload(); await pg.waitForSelector('#exp');
  ok('X7', await pg.evaluate(() => state.plants.length === 2 && photoURL.size === 2), 'restore brings back plants and photos');

  // v1 → v2 upgrade (old localStorage data with inline photo)
  const ctx2 = await b.newContext(); const pg3 = await ctx2.newPage(); watch(pg3);
  await pg3.goto(URL0 + 'manifest.webmanifest');
  const dataUrl = 'data:image/jpeg;base64,' + img1.toString('base64');
  await pg3.evaluate(u => localStorage.setItem('leaflog.v1', JSON.stringify({ version: 1, plants: [{ id: 'old1', name: 'Oldie', species: '', room: 'Hall', light: 3, photo: u, created: '2025-01-01', tasks: { water: { every: 3, last: '2026-12-01', snooze: '' } }, log: [{ id: 'l1', type: 'water', date: '2026-12-01', note: '' }] }], rooms: ['Hall'], settings: { theme: 'auto' } })), dataUrl);
  await pg3.goto(URL0 + '#plants'); await pg3.waitForSelector('.wall');
  const up = await pg3.evaluate(() => { const p = state.plants[0]; return { photos: p.photos.length, spot: p.spot, ov: p.waterOverride, ls: localStorage.getItem('leaflog.v1') }; });
  ok('X8', up.photos === 1 && up.spot === 'sill' && up.ov && up.ov.every === 3 && up.ls === null, 'v1 data upgrades (photo, light→spot, custom interval kept)');
  await ctx2.close();

  // XSS, dark mode, units
  await pg.click('#addBtn'); await pg.fill('#pf [name=name]', '<img src=x onerror=window.pwn=1>'); await pg.click('#pf .dlg-head .btn.primary');
  await pg.goto(URL0 + '#plants'); await pg.waitForSelector('.wall'); await pg.click('.tile:has-text("onerror")'); await pg.waitForSelector('.watercard');
  ok('X9', await pg.evaluate(() => !window.pwn), 'user text is escaped');
  await pg.click('#dlg [data-close]');
  ok('X10', await pg.evaluate(() => { state.settings.units = 'ml'; const a = fmtAmount(380); state.settings.units = 'cups'; return a === '380 ml' && fmtAmount(180) === '¾ cup' && fmtAmount(60) === '¼ cup'; }), 'cups / ml units');
  await pg.emulateMedia({ colorScheme: 'dark' }); await pg.goto(URL0 + '#plants'); await pg.waitForSelector('.wall');
  ok('X11', await pg.evaluate(() => document.documentElement.dataset.theme === 'dark'), 'dark mode follows system');
  await pg.screenshot({ path: path.join(SHOTS, 'v2-plants-dark.png') });
  await pg.click('nav [data-tab=calendar]'); await pg.waitForSelector('.cal');
  ok('X12', (await pg.evaluate(() => [...document.querySelectorAll('.cal .dots')].map(d => d.textContent).join(''))).includes('💧'), 'calendar shows waterings');
  ok('X13', errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));

  console.log(res.join('\n'));
  const f = res.filter(r => r.startsWith('FAIL')).length;
  console.log(`\nScore: ${res.length - f}/${res.length}`);
  await b.close(); srv.close(); process.exit(f ? 1 : 0);
})().catch(e => { console.log(res.join('\n')); console.error(e); srv.close(); process.exit(1); });
