// Обратная совместимость данных: каждая версия открывает данные всех прежних (см. CLAUDE.md).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { open, close, state, stored, LS_KEY } = require('./helpers');

test.after(close);
const FIX = path.join(__dirname, 'fixtures');
const fixtures = fs.readdirSync(FIX).filter(f => f.endsWith('.json'));

for (const f of fixtures) {
  test(`данные ${f} открываются без потерь`, async () => {
    const data = JSON.parse(fs.readFileSync(path.join(FIX, f), 'utf8'));
    const p = await open({ data });
    const s = await state(p);
    assert.equal(s.dataVersion, (await p.evaluate(() => window.__english.DATA_VERSION)));
    assert.equal(s.history.length, data.history.length, 'история на месте');
    if (data.game) {
      assert.ok(await p.isVisible('.play, .result'), 'начатая игра продолжается');
      assert.equal(s.game.i, data.game.i);
    } else assert.ok(await p.isVisible('#start'));
    if (await p.isVisible('#quit')) { p.once('dialog', d => d.accept()); await p.click('#quit'); }
    else if (await p.isVisible('#home')) await p.click('#home');
    await p.waitForSelector('#start');
    if (data.history.length) assert.ok(await p.isVisible('.hist'));
    const from = Number(data.dataVersion) || 1, now = s.dataVersion;
    if (from < now) assert.ok(await p.evaluate(k => localStorage.getItem(k), `${LS_KEY}.backup.${from}`), 'копия сохранена');
    assert.deepEqual(p.errs, []);
  });
}

test('неизвестные поля не теряются', async () => {
  const p = await open({ data: { dataVersion: 1, history: [], futureField: { x: 1 } } });
  await p.click('#start');
  assert.deepEqual((await stored(p)).futureField, { x: 1 });
});

test('испорченные данные: приложение открывается, сырой текст сохранён', async () => {
  const p = await open({ data: '{не json' });
  assert.ok(await p.isVisible('#start'));
  assert.equal(await p.evaluate(k => localStorage.getItem(k + '.unreadable'), LS_KEY), '{не json');
  assert.deepEqual(p.errs, []);
});

test('странные значения не ломают экран', async () => {
  const p = await open({ data: { history: [null, { at: 1 }], game: { i: 0, items: [{ kind: 'past', aux: 'was' }] } } });
  assert.ok(await p.isVisible('#start'));
  const s = await state(p);
  assert.equal(s.game, null);
  assert.equal(s.history.length, 1);
  assert.deepEqual(p.errs, []);
});

test('данные более новой версии: работает, но ничего не записывает', async () => {
  const data = { dataVersion: 99, history: [] };
  const p = await open({ data });
  assert.ok(await p.isVisible('.card.warn'));
  await p.click('#start');
  assert.deepEqual(await stored(p), data);
  assert.deepEqual(p.errs, []);
});
