// Генератор предложений: правила на большом числе случайных предложений (Node, без браузера).
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../sentences.js');

const N = 3000;
const THIRD = new Set(['he', 'she', 'tom', 'anna', 'my brother']);

test('всего 10–20 простых глаголов, окончание приписывается без изменений', () => {
  assert.ok(S.VERBS.length >= 10 && S.VERBS.length <= 20, String(S.VERBS.length));
  for (const v of S.VERBS) {
    assert.ok(v.stative || !/e$/.test(v.en), `${v.en}: -e выпадает перед -ing`);
    assert.equal(v.ru.length, 5, v.en);
    if (v.ruNow) assert.equal(v.ruNow.length, 5, v.en);
    assert.equal(!!v.es, /(ch|sh|ss|x|o)$/.test(v.en), `${v.en}: -es`);
  }
});

for (const kind of Object.keys(S.KINDS)) {
  test(`${kind}: два пропуска заполнены по правилам`, () => {
    for (let i = 0; i < N; i++) {
      const it = S.make(kind);
      const third = THIRD.has(it.subj.toLowerCase()), verb = S.VERBS.find(v => v.en === it.verb);
      assert.ok(S.AUX.includes(it.aux) && S.END.includes(it.end));
      const be = it.subj === 'I' ? 'am' : third ? 'is' : 'are';
      if (kind === 'ps') assert.deepEqual([it.aux, it.end], ['', third ? (verb.es ? 'es' : 's') : '']);
      if (kind === 'psn') assert.deepEqual([it.aux, it.end], [third ? "doesn't" : "don't", '']);
      if (kind === 'pc') assert.deepEqual([it.aux, it.end], [be, 'ing']);
      if (kind === 'pcn') assert.deepEqual([it.aux, it.end], [{ am: 'am not', is: "isn't", are: "aren't" }[be], 'ing']);
      if (kind === 'psq') assert.deepEqual([it.aux, it.end], [third ? 'does' : 'do', '']);
      if (kind === 'pcq') assert.deepEqual([it.aux, it.end], [be, 'ing']);
      // вопрос: пропуск в начале, подлежащее со строчной (кроме I и имён), в конце «?»
      const q = kind.endsWith('q');
      assert.equal(!!it.q, q);
      assert.match(it.ru, q ? /\?$/ : /\.$/);
      assert.match(S.english(it), q ? /^[A-Z][^?]*\?$/ : /^[A-Z][^.]*\.$/);
      if (q) assert.ok(['I', 'Tom', 'Anna'].includes(it.subj) || /^[a-z]/.test(it.subj), it.subj);
      else assert.match(it.subj, /^[A-Z]/);
      if (kind[1] === 'c') assert.ok(!verb.stative, 'like не бывает в Continuous');
      // русское предложение — целиком, с «не» в отрицании и словом времени
      assert.match(it.ru, /^[А-ЯЁ].*[.?]$/);
      assert.equal(/(^| )не /i.test(it.ru), kind.endsWith('n'), it.ru);
      if (!verb.stative) assert.match(it.ru, kind[1] === 'c' ? /сейчас|в данный момент/i : /каждый|каждое|по воскресеньям|после школы/, it.ru);
      if (!verb.stative) assert.match(it.rest, kind[1] === 'c' ? /now|at the moment$/ : /every|on Sundays|after school/, it.rest);
    }
  });
}

test('английское предложение собирается из пропусков', () => {
  const it = { subj: 'He', stem: 'play', rest: 'football now', aux: 'is', end: 'ing' };
  assert.equal(S.english(it), 'He is playing football now.');
  assert.equal(S.english(it, { aux: '', end: 's' }), 'He plays football now.');
  assert.equal(S.english({ subj: 'I', stem: 'like', rest: 'pizza', aux: '', end: '' }), 'I like pizza.');
  assert.ok(S.correct(it, { aux: 'is', end: 'ing' }));
  assert.ok(!S.correct(it, { aux: 'are', end: 'ing' }));
  assert.ok(!S.correct(it, null));
  const q = { q: true, subj: 'he', stem: 'play', rest: 'football every day', aux: 'does', end: '' };
  assert.equal(S.english(q), 'Does he play football every day?');
  assert.equal(S.english({ ...q, subj: 'Tom', rest: 'football now' }, { aux: 'is', end: 'ing' }), 'Is Tom playing football now?');
  assert.equal(S.english(q, { aux: '', end: 's' }), 'He plays football every day?');
});

test('примеры из задания', () => {
  const like = S.VERBS.find(v => v.en === 'like'), play = S.VERBS.find(v => v.en === 'play'), watch = S.VERBS.find(v => v.en === 'watch');
  assert.deepEqual(S.solve('ps', 0, like), { aux: '', end: '' });          // I like pizza
  assert.deepEqual(S.solve('pc', 2, play), { aux: 'is', end: 'ing' });     // He is playing football
  assert.deepEqual(S.solve('ps', 2, watch), { aux: '', end: 'es' });       // She watches TV
  assert.deepEqual(S.solve('psn', 2, play), { aux: "doesn't", end: '' });  // He doesn't play
  assert.deepEqual(S.solve('pcn', 0, play), { aux: 'am not', end: 'ing' }); // I am not playing
  assert.deepEqual(S.solve('pcn', 4, play), { aux: "aren't", end: 'ing' }); // They aren't playing
  assert.deepEqual(S.solve('psq', 1, like), { aux: 'do', end: '' });        // Do you like pizza?
  assert.deepEqual(S.solve('psq', 2, watch), { aux: 'does', end: '' });     // Does she watch TV?
  assert.deepEqual(S.solve('pcq', 0, play), { aux: 'am', end: 'ing' });     // Am I playing?
  assert.deepEqual(S.solve('pcq', 2, play), { aux: 'is', end: 'ing' });     // Is he playing?
});

test('игра: 10 разных предложений, шесть видов вперемешку и поровну', () => {
  for (let i = 0; i < 300; i++) {
    const g = S.game();
    assert.equal(g.length, 10);
    assert.equal(new Set(g.map(p => p.subj.toLowerCase() + p.verb)).size, 10);
    for (const k of Object.keys(S.KINDS)) {
      const n = g.filter(p => p.kind === k).length;
      assert.ok(n >= 1 && n <= 2, JSON.stringify(g.map(p => p.kind)));
    }
  }
});

test('у каждого вида есть правило-подсказка', () => {
  for (const k of Object.keys(S.KINDS)) assert.ok(S.rule(S.make(k)).length > 20);
});
