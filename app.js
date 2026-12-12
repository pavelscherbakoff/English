// Present Simple и Present Continuous — тренажёр для начальной школы
'use strict';
const VERSION = 5;          // номер выпуска приложения
const DATA_VERSION = 1;     // номер версии структуры данных (см. CLAUDE.md)
const LS_KEY = 'english.v1'; // не менять: по другому ключу старые данные не найдутся
const HISTORY_MAX = 50;
const { KINDS, AUX, END, COUNT, POINTS, english, correct, rule } = window.Sentences;

// ---------- Данные ----------
// Шаги миграции: MIGRATIONS[n](d) переводит данные версии n-1 в версию n. Выпущенные шаги не менять.
const MIGRATIONS = {};
let S, readOnly = false;

function load() {
  const raw = localStorage.getItem(LS_KEY);
  if (raw == null) return {};
  try {
    const d = JSON.parse(raw);
    if (d && typeof d === 'object' && !Array.isArray(d)) return d;
  } catch (e) { /* ниже */ }
  try { localStorage.setItem(LS_KEY + '.unreadable', raw); } catch (e) { /* нет места */ }
  return {};
}
function migrate(d) {
  const from = Number(d.dataVersion) || (Object.keys(d).length ? 1 : DATA_VERSION);
  if (from > DATA_VERSION) { readOnly = true; return d; }
  if (from < DATA_VERSION) {
    try { localStorage.setItem(LS_KEY + '.backup.' + from, JSON.stringify(d)); } catch (e) { /* нет места */ }
    for (let v = from + 1; v <= DATA_VERSION; v++) if (MIGRATIONS[v]) d = MIGRATIONS[v](d) || d;
  }
  d.dataVersion = DATA_VERSION;
  return d;
}
const isAns = a => a && typeof a === 'object' && AUX.includes(a.aux) && END.includes(a.end);
function ensureState() {
  if (!Array.isArray(S.history)) S.history = [];
  S.history = S.history.filter(h => h && typeof h === 'object');
  const g = S.game;
  if (g && !(Array.isArray(g.items) && g.items.length && Number.isInteger(g.i) && g.items[g.i]
    && g.items.every(p => p && KINDS[p.kind] && isAns(p) && typeof p.ru === 'string' && typeof p.subj === 'string'
      && typeof p.stem === 'string' && typeof p.rest === 'string'))) S.game = null;
}
function save() {
  if (readOnly) return;
  try { localStorage.setItem(LS_KEY, JSON.stringify(S)); }
  catch (e) { toast('Не удалось сохранить: память телефона заполнена'); }
}

// ---------- Помощники ----------
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let toastTimer;
function toast(text) {
  const t = $('#toast'); t.textContent = text; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
const plural = (n, one, few, many) => {
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
};
const fmtDate = t => new Date(t).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fmtPts = n => String(n).replace('.', ',');
const ptsWord = n => Number.isInteger(n) ? plural(n, 'очко', 'очка', 'очков') : 'очка';

// ---------- Игра ----------
let pick = { aux: null, end: null }; // что выбрано в двух пропусках сейчас (null — ещё не выбрано)
let nextTimer = null;    // автопереход после верного ответа
const AUTO_NEXT_MS = window.ENGLISH_AUTO_NEXT_MS || 1400; // тесты укорачивают паузу

const game = () => S.game;
const current = () => game() && game().items[game().i];
const finished = g => g && g.items.every(p => p.given != null);
const right = p => correct(p, p.given);
const score = g => g.items.filter(right).length;
const second = g => g.items.filter(p => p.first != null && right(p)).length; // верно со второй попытки
const retrying = p => p.first != null && p.given == null; // первая попытка неверна, ждём вторую
const earned = p => right(p) ? POINTS[p.first != null ? 1 : 0] : 0;
const points = g => g.items.reduce((s, p) => s + earned(p), 0);
const maxPoints = g => POINTS[0] * g.items.length;
const ready = () => pick.aux != null && pick.end != null;

// Время и форма предложения: нажатая кнопка сразу подсвечивается зелёным (верно) или красным (неверно).
// Нажатое хранится в предложении: p.marks = { tense: [...], form: [...] } (поле может отсутствовать). На очки не влияет.
const TENSES = [['s', 'Present Simple'], ['c', 'Present Continuous']];
const FORMS = [['p', 'Утверждение'], ['n', 'Отрицание'], ['q', 'Вопрос']];
const truth = (p, row) => row === 'tense' ? p.kind[1] : (p.kind[2] || 'p');
const marked = (p, row) => (p.marks && Array.isArray(p.marks[row]) ? p.marks[row] : []);
function mark(row, val) {
  const p = current(); if (!p) return;
  const list = marked(p, row);
  if (list.includes(truth(p, row)) || list.includes(val)) return; // верный уже найден или уже нажимали
  p.marks = { tense: marked(p, 'tense'), form: marked(p, 'form'), [row]: [...list, val] };
  save(); render();
}

function start() {
  clearTimeout(nextTimer);
  S.game = { items: window.Sentences.game(COUNT), i: 0, at: Date.now() };
  pick = { aux: null, end: null };
  save(); render();
}
function quit() {
  clearTimeout(nextTimer);
  S.game = null; pick = { aux: null, end: null };
  save(); render();
}
function choose(slot, val) {
  const p = current(); if (!p || p.given != null) return;
  pick[slot] = val;
  render();
}
function check() {
  if (!ready()) return;
  const g = game(), p = current(), val = { aux: pick.aux, end: pick.end };
  pick = { aux: null, end: null };
  if (!correct(p, val) && p.first == null) {
    p.first = val; // вторая попытка: правильный ответ пока не показываем
    save(); return render();
  }
  p.given = val;
  if (g.i === g.items.length - 1) finish(); else save();
  render();
  if (right(p)) nextTimer = setTimeout(next, AUTO_NEXT_MS);
}
function next() {
  clearTimeout(nextTimer);
  const g = game(); if (!g) return;
  if (current().given == null) return;
  if (g.i < g.items.length - 1) { g.i++; pick = { aux: null, end: null }; save(); }
  else g.showResult = true;
  render();
}
function finish() {
  const g = game();
  if (g.saved) return;
  g.saved = true;
  S.history.unshift({ at: Date.now(), score: score(g), total: g.items.length, second: second(g), points: points(g), max: maxPoints(g) });
  S.history.length = Math.min(S.history.length, HISTORY_MAX);
  save();
}

// ---------- Экраны ----------
function render() {
  const g = game();
  const view = !g ? 'home' : g.showResult ? 'result' : 'game';
  document.body.dataset.view = view;
  $('#quit').hidden = view !== 'game';
  $('#main').innerHTML = (readOnly ? '<div class="card warn">Эти данные сохранены более новой версией. Обновите страницу, чтобы открыть новую версию. Пока ничего не сохраняется.</div>' : '')
    + (view === 'home' ? homeView() : view === 'game' ? gameView() : resultView());
}

function homeView() {
  const hist = S.history.slice(0, 10).map(h => `
    <li><span class="when">${h.at ? fmtDate(h.at) : ''}</span><span class="what">${h.score ?? '?'} из ${h.total ?? COUNT} верно</span>
      <b class="${h.points === h.max ? 'good' : ''}">${fmtPts(h.points ?? '?')} из ${fmtPts(h.max ?? COUNT)}</b></li>`).join('');
  return `
    <section class="card">
      <h2>Как играть</h2>
      <p class="lead">Переведи предложение на английский. В нём два пропуска: <b>перед глаголом</b>
        (am, is, are, do, does, don't, doesn't… или ничего; в вопросе — в начале) и <b>окончание глагола</b> (-s, -es, -ing или ничего).</p>
      <div class="example">
        <div class="ex-ru">Сейчас он играет в футбол.</div>
        <div class="ex-en">He <u>is</u> play<u>ing</u> football now.</div>
        <div class="ex-ru">Анна не пьёт молоко каждый день.</div>
        <div class="ex-en">Anna <u>doesn't</u> drink<u class="none">—</u> milk every day.</div>
        <div class="ex-ru">Ты смотришь мультики каждый вечер?</div>
        <div class="ex-en"><u>Do</u> you watch<u class="none">—</u> cartoons every evening?</div>
      </div>
      <p class="meta">Present Simple и Present Continuous: утверждения, отрицания и вопросы — вперемешку.
        Если ошибся — можно попробовать ещё раз. Очки: ${fmtPts(POINTS[0])} за ответ с первой попытки, ${fmtPts(POINTS[1])} — со второй.</p>
    </section>
    <button class="btn primary wide big" id="start">Начать · ${COUNT} предложений</button>
    ${hist ? `<section class="card"><h2>Прошлые игры</h2><ul class="hist">${hist}</ul></section>` : ''}`;
}

const label = v => v === '' ? '—' : v;
// Пропуск в предложении: выбранное слово или пустое место
function slot(name, val, state, first) {
  const txt = val == null ? '' : val === '' ? '—' : esc(first ? val.charAt(0).toUpperCase() + val.slice(1) : val);
  return `<span class="slot ${name} ${val == null ? 'empty' : val === '' ? 'none' : ''} ${state}" data-slot="${name}">${txt}</span>`;
}
function sentenceHtml(p) {
  const done = p.given != null, a = done ? p.given : pick;
  const st = done ? (right(p) ? 'ok' : 'bad') : '';
  const verb = `<span class="w">${esc(p.stem)}${slot('end', a.end, st)}</span> <span class="w">${esc(p.rest)}${p.q ? '?' : '.'}</span>`;
  return p.q
    ? `${slot('aux', a.aux, st, true)} <span class="w">${esc(p.subj)}</span> ${verb}` // вопрос: пропуск — в начале
    : `<span class="w">${esc(p.subj)}</span> ${slot('aux', a.aux, st)} ${verb}`;
}
function dots(g) {
  return `<ol class="dots" aria-label="Предложение ${g.i + 1} из ${g.items.length}">${g.items.map((p, i) =>
    `<li class="${p.given == null ? (i === g.i ? 'cur' : '') : !right(p) ? 'bad' : p.first != null ? 'ok2' : 'ok'}"></li>`).join('')}</ol>`;
}
function gameView() {
  const g = game(), p = current();
  const answered = p.given != null, ok = answered && right(p);
  const fb = retrying(p) ? `<div class="fb retry">«${esc(english(p, p.first))}» — неверно. Попробуй ещё раз!<small>За верный ответ со второй попытки — ${fmtPts(POINTS[1])} ${ptsWord(POINTS[1])}</small></div>`
    : !answered ? `<div class="fb hint">${ready() ? '' : 'Заполни оба пропуска'}</div>`
    : ok ? `<div class="fb ok">${p.first != null ? 'Верно, со второй попытки!' : 'Верно!'} <span class="plus">+${fmtPts(earned(p))}</span></div>`
    : `<div class="fb bad">Неверно. Правильно: <b>${esc(english(p))}</b><small>${esc(rule(p))}</small></div>`;
  const opts = (name, list) => list.map(v =>
    `<button class="opt ${pick[name] === v && !answered ? 'on' : ''}" data-${name}="${esc(v)}" ${answered ? 'disabled' : ''}
      aria-pressed="${pick[name] === v}" ${v === '' ? 'aria-label="ничего"' : ''}>${esc(label(v))}</button>`).join('');
  const kindRow = (row, list) => {
    const m = marked(p, row), done = m.includes(truth(p, row));
    return list.map(([v, name]) => {
      // после верного ответа неверные снова обычного цвета
      const st = !m.includes(v) ? '' : v === truth(p, row) ? 'good' : done ? '' : 'wrong';
      return `<button class="opt kind-opt ${st}" data-${row}="${v}" ${done || st ? 'disabled' : ''}>${name}</button>`;
    }).join('');
  };
  const btn = answered
    ? `<button class="btn primary wide big" id="next">${g.i === g.items.length - 1 ? 'Итог' : 'Дальше'} →</button>`
    : `<button class="btn primary wide big" id="ok" ${ready() ? '' : 'disabled'}>Проверить ✓</button>`;
  return `
    <div class="play">
      <div class="progress"><span>Предложение <b>${g.i + 1}</b> из ${g.items.length}</span><span class="tries">Очки: <b>${fmtPts(points(g))}</b></span></div>
      ${dots(g)}
      <div class="task" aria-live="polite">
        <div class="ru">${esc(p.ru)}</div>
        <div class="en">${sentenceHtml(p)}</div>
        ${fb}
      </div>
      <div class="choices kinds">
        <div class="group"><div class="gl">Время</div><div class="opts tense">${kindRow('tense', TENSES)}</div></div>
        <div class="group"><div class="gl">Форма</div><div class="opts form">${kindRow('form', FORMS)}</div></div>
      </div>
      <div class="choices">
        <div class="group"><div class="opts aux" aria-label="Слово перед глаголом">${opts('aux', AUX)}</div></div>
        <div class="group"><div class="gl">Окончание глагола</div><div class="opts end">${opts('end', END)}</div></div>
      </div>
      ${btn}
    </div>`;
}

function resultView() {
  const g = game(), n = score(g), total = g.items.length, sum = points(g), max = maxPoints(g);
  const msg = sum === max ? 'Отлично! Все предложения с первой попытки.'
    : sum >= max * .8 ? 'Очень хорошо! Посмотри, где ошибка.'
    : sum >= max / 2 ? 'Хорошо, но есть ошибки. Посмотри их ниже.'
    : 'Нужно ещё потренироваться. Попробуй ещё раз!';
  const rows = g.items.map((p, i) => {
    const ok = right(p);
    const tries = [p.first, ok ? null : p.given].filter(Boolean).map(a => `<s>${esc(english(p, a))}</s>`).join(' ');
    return `<li class="${ok ? 'ok' : 'bad'}${p.first != null ? ' two' : ''}"><span class="no">${i + 1}.</span>
      <span class="ex"><span class="ru">${esc(p.ru)}</span>${tries ? `<span class="tried">${tries}</span>` : ''}<b>${esc(english(p))}</b>
        <span class="kind">${esc(KINDS[p.kind])}</span></span>
      <span class="mark">${ok ? '+' + fmtPts(earned(p)) : '0'}</span></li>`;
  }).join('');
  return `
    <section class="card result">
      <div class="score"><b>${fmtPts(sum)}</b> из ${fmtPts(max)} ${ptsWord(max)}</div>
      <p>${msg}</p>
      <p class="meta">Верно ${n} из ${total}${second(g) ? `, из них со второй попытки — ${second(g)}` : ''}</p>
    </section>
    <section class="card"><h2>Предложения</h2><ol class="review">${rows}</ol></section>
    <div class="row two">
      <button class="btn" id="home">На главную</button>
      <button class="btn primary" id="again">Ещё раз</button>
    </div>`;
}

// ---------- События ----------
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.aux != null) return choose('aux', b.dataset.aux);
  if (b.dataset.end != null) return choose('end', b.dataset.end);
  if (b.dataset.tense) return mark('tense', b.dataset.tense);
  if (b.dataset.form) return mark('form', b.dataset.form);
  if (b.id === 'ok') return check();
  if (b.id === 'next') return next();
  if (b.id === 'start' || b.id === 'again') return start();
  if (b.id === 'home') return quit();
  if (b.id === 'quit') {
    const g = game();
    if (g && !finished(g) && g.items.some(p => p.given != null) && !confirm('Закончить игру? Ответы не сохранятся.')) return;
    return quit();
  }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || e.altKey || document.body.dataset.view !== 'game') return;
  e.preventDefault();
  if (current().given != null) next(); else check();
});

// ---------- Запуск ----------
S = migrate(load());
ensureState();
if (S.game && finished(S.game)) S.game.showResult = true;
render();
window.__english = { get state() { return S; }, VERSION, DATA_VERSION, render, start, quit };
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
