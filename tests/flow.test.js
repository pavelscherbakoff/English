// Игра целиком в Chromium: предложения по одному, верные и неверные ответы, итог, история.
const test = require('node:test');
const assert = require('node:assert/strict');
const { open, close, state, stored, items, answer, wrong } = require('./helpers');
const S = require('../sentences.js');

test.after(close);

test('10 верных ответов с первой попытки — 10 из 10 очков, игра в истории', async () => {
  const p = await open();
  await p.click('#start');
  const list = await items(p);
  assert.equal(list.length, 10);
  for (let i = 0; i < 10; i++) {
    assert.equal(await p.textContent('.progress span'), `Предложение ${i + 1} из 10`);
    assert.equal(await p.textContent('.task .ru'), list[i].ru, 'русское предложение целиком');
    assert.equal(await p.locator('.task .slot.empty').count(), 2, 'в английском два пустых пропуска');
    assert.ok(await p.locator('#ok').isDisabled());
    await answer(p, list[i]);
    assert.equal(await p.textContent('.fb'), 'Верно! +1');
    assert.equal(await p.textContent('.tries b'), String(i + 1));
    if (i < 9) await p.waitForFunction(n => window.__english.state.game.i === n, i + 1); // следующее появляется само
  }
  await p.waitForSelector('.result');
  assert.match(await p.textContent('.score'), /10\s*из 10 очков/);
  assert.equal(await p.locator('.review li.ok').count(), 10);
  assert.match(await p.textContent('.review'), new RegExp(S.english(list[0]).replace('.', '\\.')));
  const h = (await stored(p)).history[0];
  assert.deepEqual([h.score, h.total, h.points, h.max, h.second], [10, 10, 10, 10, 0]);
  await p.click('#home');
  assert.match(await p.textContent('.hist'), /10 из 10/);
  assert.deepEqual(p.errs, []);
});

const PLAN = ['ok', 'second', 'wrong', 'ok', 'second', 'second', 'ok', 'ok', 'wrong', 'ok']; // 5 сразу, 3 со второй, 2 нет

test('вторая попытка: 0,5 очка, после двух ошибок — правильное предложение и правило', async () => {
  const p = await open();
  await p.click('#start');
  const list = await items(p);
  for (let i = 0; i < PLAN.length; i++) {
    const x = list[i];
    if (PLAN[i] !== 'ok') {
      await answer(p, wrong(x, 0));
      const fb = await p.textContent('.fb.retry');
      assert.match(fb, /Попробуй ещё раз/);
      assert.ok(fb.includes(S.english(x, wrong(x, 0))), 'показан неверный вариант');
      assert.equal(await p.locator('.task .slot.empty').count(), 2, 'пропуски очищены');
      if (i === 1) {
        await p.waitForTimeout(400);
        assert.equal((await state(p)).game.i, 1, 'после ошибки предложение не уходит само');
        assert.match(await p.textContent('.fb.retry small'), /0,5 очка/);
      }
    }
    if (PLAN[i] === 'wrong') {
      await answer(p, wrong(x, 1));
      const fb = await p.textContent('.fb.bad');
      assert.ok(fb.includes('Правильно: ' + S.english(x)), fb);
      assert.ok(fb.includes(S.rule(x)), 'правило показано');
      assert.ok(await p.locator('.opts.aux .opt').first().isDisabled(), 'третьей попытки нет');
      await p.click('#next');
    } else {
      await answer(p, x);
      if (PLAN[i] === 'second') assert.equal(await p.textContent('.fb'), 'Верно, со второй попытки! +0,5');
      if (i < PLAN.length - 1) await p.waitForFunction(n => window.__english.state.game.i === n, i + 1);
    }
  }
  await p.waitForSelector('.result');
  assert.match(await p.textContent('.score'), /6,5\s*из 10 очков/);
  assert.match(await p.textContent('.result .meta'), /Верно 8 из 10, из них со второй попытки — 3/);
  assert.deepEqual(await p.locator('.review .mark').allTextContents(), PLAN.map(x => x === 'ok' ? '+1' : x === 'second' ? '+0,5' : '0'));
  const row3 = await p.textContent('.review li:nth-child(3)');
  for (const s of [S.english(list[2], wrong(list[2], 0)), S.english(list[2], wrong(list[2], 1)), S.english(list[2])]) assert.ok(row3.includes(s), row3);
  const h = (await stored(p)).history[0];
  assert.deepEqual([h.score, h.second, h.points, h.max], [8, 3, 6.5, 10]);
  await p.click('#again');
  assert.equal((await state(p)).game.i, 0, '«Ещё раз» — новая игра');
  assert.deepEqual(p.errs, []);
});

test('выбор можно поменять до проверки; Enter проверяет', async () => {
  const p = await open();
  await p.click('#start');
  const [x] = await items(p);
  await p.click('[data-aux="am"]'); await p.click('[data-aux=""]');
  assert.equal(await p.getAttribute('[data-aux=""]', 'aria-pressed'), 'true');
  assert.equal(await p.getAttribute('[data-aux="am"]', 'aria-pressed'), 'false');
  assert.equal(await p.textContent('.task .slot.aux'), '—');
  assert.ok(await p.locator('#ok').isDisabled(), 'окончание ещё не выбрано');
  await p.click(`[data-aux="${x.aux}"]`); await p.click(`[data-end="${x.end}"]`);
  await p.keyboard.press('Enter');
  assert.equal(await p.textContent('.fb'), 'Верно! +1');
  assert.deepEqual(p.errs, []);
});

test('вопрос: пропуск стоит в начале, слово с заглавной', async () => {
  const p = await open();
  await p.click('#start');
  // первым поставить вопрос Present Simple
  await p.evaluate(() => {
    const g = window.__english.state.game;
    g.items[0] = { kind: 'psq', q: true, p: 2, verb: 'play', ru: 'Он играет в футбол каждый день?', subj: 'he', stem: 'play',
      rest: 'football every day', aux: 'does', end: '' };
    window.__english.render();
  });
  assert.match(await p.textContent('.task .en'), /^\s*he\s+play\s+football every day\?\s*$/);
  assert.equal(await p.getAttribute('.task .en > :first-child', 'data-slot'), 'aux', 'пропуск — первым');
  await p.click('[data-aux="does"]');
  assert.equal(await p.textContent('.task .slot.aux'), 'Does');
  await p.click('[data-aux="is"]'); await p.click('[data-end="ing"]'); await p.click('#ok');
  assert.ok((await p.textContent('.fb.retry')).includes('Is he playing football every day?'));
  await answer(p, { aux: 'does', end: '' });
  assert.equal(await p.textContent('.fb'), 'Верно, со второй попытки! +0,5');
  assert.deepEqual(p.errs, []);
});

test('игра продолжается после перезагрузки, ✕ заканчивает её', async () => {
  const p = await open();
  await p.click('#start');
  const list = await items(p);
  await answer(p, list[0]);
  await p.waitForFunction(() => window.__english.state.game.i === 1);
  await answer(p, wrong(list[1]));
  await p.reload(); await p.waitForFunction(() => window.__english);
  assert.equal(await p.textContent('.progress span'), 'Предложение 2 из 10');
  assert.ok(await p.isVisible('.fb.retry'), 'вторая попытка не пропала');
  await answer(p, wrong(list[1], 1));
  await p.reload(); await p.waitForFunction(() => window.__english);
  assert.ok(await p.isVisible('.fb.bad'));
  await p.click('#next');
  assert.equal(await p.textContent('.progress span'), 'Предложение 3 из 10');
  p.once('dialog', d => d.accept());
  await p.click('#quit');
  await p.waitForSelector('#start');
  const s = await stored(p);
  assert.equal(s.game, null);
  assert.equal(s.history.length, 0, 'незаконченная игра не попадает в историю');
  assert.deepEqual(p.errs, []);
});

test('время и форма: 2 + 3 кнопки, верная — зелёная, неверная — красная, сохраняется', async () => {
  const p = await open();
  await p.click('#start');
  await p.evaluate(() => {
    const g = window.__english.state.game;
    g.items[0] = { kind: 'pcn', p: 2, verb: 'play', ru: 'Сейчас он не играет в футбол.', subj: 'He', stem: 'play',
      rest: 'football now', aux: "isn't", end: 'ing' };
    window.__english.render();
  });
  assert.deepEqual(await p.locator('.opts.tense .opt').allTextContents(), ['Present Simple', 'Present Continuous']);
  assert.deepEqual(await p.locator('.opts.form .opt').allTextContents(), ['Утверждение', 'Отрицание', 'Вопрос']);
  await p.click('[data-tense="s"]');
  assert.match(await p.getAttribute('[data-tense="s"]', 'class'), /\bwrong\b/);
  assert.ok(!(await p.locator('[data-tense="c"]').isDisabled()), 'можно попробовать ещё');
  assert.equal(await p.$eval('[data-tense="s"]', e => getComputedStyle(e).backgroundColor), 'rgb(207, 79, 60)', 'красная');
  await p.click('[data-tense="c"]');
  assert.match(await p.getAttribute('[data-tense="c"]', 'class'), /\bgood\b/);
  assert.doesNotMatch(await p.getAttribute('[data-tense="s"]', 'class'), /\bwrong\b/, 'после верного красная снова обычная');
  await p.click('[data-form="q"]');
  assert.match(await p.getAttribute('[data-form="q"]', 'class'), /\bwrong\b/);
  await p.reload(); await p.waitForFunction(() => window.__english);
  assert.match(await p.getAttribute('[data-form="q"]', 'class'), /\bwrong\b/, 'после перезагрузки на месте');
  await p.click('[data-form="n"]');
  assert.match(await p.getAttribute('[data-form="n"]', 'class'), /\bgood\b/);
  assert.ok(await p.locator('[data-form="q"]').isDisabled(), 'верный найден — ряд закрыт');
  const bg = await p.$eval('[data-form="n"]', e => getComputedStyle(e).backgroundColor);
  assert.equal(bg, 'rgb(47, 138, 76)', 'зелёная');
  assert.doesNotMatch(await p.getAttribute('[data-form="q"]', 'class'), /\bwrong\b/);
  await p.reload(); await p.waitForFunction(() => window.__english);
  assert.match(await p.getAttribute('[data-tense="c"]', 'class'), /\bgood\b/, 'после перезагрузки на месте');
  assert.doesNotMatch(await p.getAttribute('[data-tense="s"]', 'class'), /\bwrong\b/);
  // на очки не влияет
  await answer(p, { aux: "isn't", end: 'ing' });
  assert.equal(await p.textContent('.fb'), 'Верно! +1');
  assert.deepEqual(p.errs, []);
});
