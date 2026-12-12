// Общие помощники для тестов в браузере (Playwright).
// Приложение отдаётся с диска через перехват запросов к http://app.test/, сервер не нужен.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..');
const APP = 'http://app.test/';
const LS_KEY = 'english.v1';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.woff2': 'font/woff2' };

let browser;
async function launch() { browser = browser || await chromium.launch(); return browser; }
async function close() { if (browser) await browser.close(); browser = null; }

/** Открыть приложение. data — содержимое localStorage['english.v1'] (объект, строка или undefined — пустой телефон). */
async function open({ data } = {}) {
  const b = await launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message));
  await p.route('**/*', async r => {
    const url = r.request().url();
    if (!url.startsWith(APP)) return r.abort(); // в тестах интернета нет
    let u = new URL(url).pathname; if (u === '/') u = '/index.html';
    const fp = path.join(ROOT, u);
    if (!fp.startsWith(ROOT) || !fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    await r.fulfill({ status: 200, contentType: TYPES[path.extname(fp)] || 'application/octet-stream', body: fs.readFileSync(fp) });
  });
  // данные кладём до запуска приложения (только при первом открытии: перезагрузка их не трогает)
  await p.addInitScript(() => { window.ENGLISH_AUTO_NEXT_MS = 150; }); // короче пауза перед следующим примером
  await p.addInitScript(([d, key]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    if (d !== null) localStorage.setItem(key, d);
  }, [data === undefined ? null : typeof data === 'string' ? data : JSON.stringify(data), LS_KEY]);
  await p.goto(APP);
  await p.waitForFunction(() => window.__english);
  return p;
}

const state = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__english.state)));
const stored = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), LS_KEY);
const items = async p => (await state(p)).game.items;
// Выбрать оба пропуска и нажать «Проверить». a = { aux, end }
async function answer(p, a) {
  await p.click(`.opts.aux [data-aux="${a.aux}"]`);
  await p.click(`.opts.end [data-end="${a.end}"]`);
  await p.click('#ok');
}
// Неверный ответ к предложению (n — какой по счёту из неверных, чтобы две попытки различались)
const wrong = (it, n = 0) => ({ aux: it.aux, end: ['', 's', 'es', 'ing'].filter(e => e !== it.end)[n] });

module.exports = { ROOT, APP, LS_KEY, launch, close, open, state, stored, items, answer, wrong };
