// Plays the browser version for real: every menu page, a match and drills, on three screen sizes. node tests/web_play.mjs [ipad|phone|desktop]
import { createRequire } from 'node:module'; import http from 'node:http'; import { readFileSync, existsSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.env.SHOTS || '.', kind = process.argv[2] || 'ipad', T = { js: 'text/javascript', html: 'text/html', json: 'application/json', wav: 'audio/wav', webp: 'image/webp' };
const srv = http.createServer((q, r) => { const f = 'web' + decodeURI(q.url.split('?')[0]).replace(/\/$/, '/index.html'); if (!existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(readFileSync(f)); }).listen(0);
const S = { ipad: { viewport: { width: 1194, height: 834 }, hasTouch: true, isMobile: true }, phone: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }, desktop: { viewport: { width: 1280, height: 720 } }, tall: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } }[kind];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), c = await b.newContext({ ...S, deviceScaleFactor: 1 }), p = await c.newPage(); const bad = [];
p.on('pageerror', e => bad.push('error ' + e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if ((m.type() === 'error' || /WebGL/.test(m.text())) && !/ERR_|Failed to load|GPU stall/.test(m.text())) bad.push(m.text()); }); p.on('response', r => { if (r.status() === 404 && !r.url().includes('favicon')) bad.push('404 ' + r.url()); });
if (process.env.LANGUAGE_) await p.addInitScript(l => { if (!localStorage.getItem('padel-profile')) localStorage.setItem('padel-profile', JSON.stringify({ settings: { language: l } })); }, process.env.LANGUAGE_);
await p.route(/googleapis|gstatic/, r => r.abort());
await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.padel && !document.querySelector('#load'), null, { timeout: 40000 }).catch(async e => { console.log('did not start', bad.join('\n'), await p.evaluate(() => document.querySelector('#wait')?.textContent)); process.exit(1); });
const shot = n => p.screenshot({ path: `${OUT}/${process.env.LANGUAGE_ || ''}${kind}-${n}.png` }), go = (n, ...a) => p.evaluate(([n, a]) => padel.go(n, ...a), [n, a]), wide = async n => { const o = await p.evaluate(() => { const m = document.querySelector('#menu'); return [...m.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).slice(0, 3).map(e => e.outerHTML.slice(0, 70)); }); if (o.length) bad.push(n + ' too wide: ' + o); };
await p.waitForTimeout(2500); await shot('home');
if (!process.env.QUICK) for (const n of ['play', 'training', 'tournament', 'racket', 'profile', 'options']) { await go(n); await p.waitForTimeout(700); await wide(n); await shot(n); }
globalThis.done = async () => { console.log(kind, bad.length ? 'PROBLEMS\n' + [...new Set(bad)].join('\n') : 'no errors'); await b.close(); srv.close(); process.exit(bad.length ? 1 : 0); };
if (process.env.MORE) await (await import(process.env.MORE)).default({ p, shot, go, kind, bad });
await done();
