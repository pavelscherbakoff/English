// Генератор предложений. Логики интерфейса здесь нет: файл подключается и в браузере (window.Sentences),
// и в Node для тестов (require('./sentences.js')).
//
// В каждом английском предложении два пропуска:
//   aux — слово перед глаголом: '' (ничего), am / is / are, am not / isn't / aren't, don't / doesn't;
//   end — окончание глагола: '' (ничего), s, es, ing.
(function (root) {
  'use strict';

  // Виды предложений: время и утверждение / отрицание
  const KINDS = {
    ps: 'Present Simple',
    psn: 'Present Simple, отрицание',
    pc: 'Present Continuous',
    pcn: 'Present Continuous, отрицание',
  };
  const AUX = ['', 'am', 'is', 'are', 'am not', "isn't", "aren't", "don't", "doesn't"];
  const END = ['', 's', 'es', 'ing'];
  const COUNT = 10;
  const POINTS = [1, 0.5]; // очки за верный ответ [с первой попытки, со второй]

  // Лицо: 0 — I, 1 — you, 2 — he / she / it, 3 — we, 4 — they
  const SUBJECTS = [
    { en: 'I', ru: 'я', p: 0 },
    { en: 'You', ru: 'ты', p: 1 },
    { en: 'He', ru: 'он', p: 2 },
    { en: 'She', ru: 'она', p: 2 },
    { en: 'We', ru: 'мы', p: 3 },
    { en: 'They', ru: 'они', p: 4 },
    { en: 'Tom', ru: 'Том', p: 2 },
    { en: 'Anna', ru: 'Анна', p: 2 },
    { en: 'My brother', ru: 'мой брат', p: 2 },
    { en: 'My friends', ru: 'мои друзья', p: 4 },
  ];

  // Глаголы — только такие, у которых окончание просто приписывается (без likes → liking, swim → swimming).
  //   ru — формы для [я, ты, он, мы, они]; ruNow — если «сейчас» по-русски другой глагол (хожу / иду).
  //   es — he/she/it + es; stative — не бывает в Continuous (только Present Simple).
  const VERBS = [
    { en: 'play', ru: ['играю', 'играешь', 'играет', 'играем', 'играют'],
      objs: [['football', 'в футбол'], ['the guitar', 'на гитаре'], ['computer games', 'в компьютерные игры'], ['with the dog', 'с собакой']] },
    { en: 'read', ru: ['читаю', 'читаешь', 'читает', 'читаем', 'читают'],
      objs: [['a book', 'книгу'], ['comics', 'комиксы'], ['a magazine', 'журнал']] },
    { en: 'eat', ru: ['ем', 'ешь', 'ест', 'едим', 'едят'],
      objs: [['pizza', 'пиццу'], ['apples', 'яблоки'], ['soup', 'суп'], ['porridge', 'кашу']] },
    { en: 'drink', ru: ['пью', 'пьёшь', 'пьёт', 'пьём', 'пьют'],
      objs: [['milk', 'молоко'], ['tea', 'чай'], ['juice', 'сок']] },
    { en: 'sleep', ru: ['сплю', 'спишь', 'спит', 'спим', 'спят'],
      objs: [['on the sofa', 'на диване'], ['in the tent', 'в палатке']] },
    { en: 'watch', es: true, ru: ['смотрю', 'смотришь', 'смотрит', 'смотрим', 'смотрят'],
      objs: [['TV', 'телевизор'], ['cartoons', 'мультики'], ['a film', 'фильм']] },
    { en: 'cook', ru: ['готовлю', 'готовишь', 'готовит', 'готовим', 'готовят'],
      objs: [['dinner', 'ужин'], ['breakfast', 'завтрак'], ['pancakes', 'блины']] },
    { en: 'help', ru: ['помогаю', 'помогаешь', 'помогает', 'помогаем', 'помогают'],
      objs: [['Mom', 'маме'], ['Dad', 'папе'], ['Grandma', 'бабушке']] },
    { en: 'walk', ru: ['гуляю', 'гуляешь', 'гуляет', 'гуляем', 'гуляют'],
      objs: [['in the park', 'в парке'], ['in the yard', 'во дворе']] },
    { en: 'sing', ru: ['пою', 'поёшь', 'поёт', 'поём', 'поют'],
      objs: [['a song', 'песню'], ['songs', 'песни']] },
    { en: 'draw', ru: ['рисую', 'рисуешь', 'рисует', 'рисуем', 'рисуют'],
      objs: [['a cat', 'кота'], ['pictures', 'картинки'], ['a house', 'дом']] },
    { en: 'work', ru: ['работаю', 'работаешь', 'работает', 'работаем', 'работают'],
      objs: [['in the garden', 'в саду'], ['at home', 'дома']] },
    { en: 'clean', ru: ['убираю', 'убираешь', 'убирает', 'убираем', 'убирают'],
      objs: [['the room', 'комнату'], ['the kitchen', 'кухню']] },
    { en: 'wash', es: true, ru: ['мою', 'моешь', 'моет', 'моем', 'моют'],
      objs: [['the dishes', 'посуду'], ['the car', 'машину']] },
    { en: 'go', es: true, ru: ['хожу', 'ходишь', 'ходит', 'ходим', 'ходят'], ruNow: ['иду', 'идёшь', 'идёт', 'идём', 'идут'],
      objs: [['to school', 'в школу'], ['to the park', 'в парк'], ['to the shop', 'в магазин']] },
    { en: 'like', stative: true, ru: ['люблю', 'любишь', 'любит', 'любим', 'любят'],
      objs: [['pizza', 'пиццу'], ['ice cream', 'мороженое'], ['cats', 'кошек'], ['apples', 'яблоки']] },
  ];

  // Слова времени: в Present Simple — «регулярно», в Continuous — «сейчас»
  const TIME_SIMPLE = [['every day', 'каждый день'], ['every morning', 'каждое утро'], ['every evening', 'каждый вечер'],
    ['on Sundays', 'по воскресеньям'], ['after school', 'после школы']];
  const TIME_NOW = [['now', 'сейчас'], ['right now', 'прямо сейчас'], ['at the moment', 'в данный момент']];

  const pick = a => a[Math.floor(Math.random() * a.length)];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // Правильные пропуски для вида предложения, лица и глагола
  function solve(kind, p, verb) {
    const third = p === 2, be = p === 0 ? 'am' : third ? 'is' : 'are';
    if (kind === 'ps') return { aux: '', end: third ? (verb.es ? 'es' : 's') : '' };
    if (kind === 'psn') return { aux: third ? "doesn't" : "don't", end: '' };
    if (kind === 'pc') return { aux: be, end: 'ing' };
    if (kind === 'pcn') return { aux: be === 'am' ? 'am not' : be === 'is' ? "isn't" : "aren't", end: 'ing' };
    throw new Error('unknown kind ' + kind);
  }

  // Одно предложение. Всё нужное для показа хранится в нём самом: старая игра откроется, даже если списки изменятся.
  function make(kind) {
    if (!KINDS[kind]) throw new Error('unknown kind ' + kind);
    const cont = kind === 'pc' || kind === 'pcn', neg = kind === 'psn' || kind === 'pcn';
    const verb = pick(VERBS.filter(v => !(cont && v.stative)));
    const s = pick(SUBJECTS), [objEn, objRu] = pick(verb.objs);
    const [timeEn, timeRu] = verb.stative ? ['', ''] : pick(cont ? TIME_NOW : TIME_SIMPLE);
    const ruVerb = (neg ? 'не ' : '') + ((cont && verb.ruNow) || verb.ru)[s.p];
    const ru = cap(cont ? `${timeRu} ${s.ru} ${ruVerb} ${objRu}` : [s.ru, ruVerb, objRu, timeRu].filter(Boolean).join(' ')) + '.';
    return { kind, p: s.p, verb: verb.en, ru, subj: s.en, stem: verb.en, rest: [objEn, timeEn].filter(Boolean).join(' '),
      ...solve(kind, s.p, verb) };
  }

  // Английское предложение с ответом a = { aux, end } (по умолчанию — правильным)
  function english(it, a = it) {
    return [it.subj, a.aux, it.stem + a.end, it.rest].filter(Boolean).join(' ') + '.';
  }
  const correct = (it, a) => !!a && a.aux === it.aux && a.end === it.end;

  // Подсказка-правило: показывается, если ответ так и остался неверным
  function rule(it) {
    if (it.kind === 'ps') {
      return it.p === 2
        ? `Present Simple — так бывает регулярно. С he / she / it к глаголу добавляется -${it.end}: ${it.stem}${it.end}.`
        : 'Present Simple — так бывает регулярно. С I / you / we / they глагол без окончания, am / is / are не нужны.';
    }
    if (it.kind === 'psn') return "Отрицание в Present Simple: don't (I / you / we / they) или doesn't (he / she / it), глагол — без окончания.";
    if (it.kind === 'pc') return 'Present Continuous — то, что происходит сейчас: am / is / are + глагол с -ing.';
    return "Отрицание в Present Continuous: am not / isn't / aren't + глагол с -ing.";
  }

  // Игра: COUNT разных предложений, все четыре вида поровну и вперемешку
  function game(count = COUNT) {
    const kinds = Object.keys(KINDS), plan = [];
    while (plan.length < count) plan.push(...shuffle(kinds.slice()));
    plan.length = count;
    shuffle(plan);
    const seen = new Set(), list = [];
    for (const kind of plan) {
      let it, key;
      do { it = make(kind); key = it.subj + '|' + it.verb; } while (seen.has(key));
      seen.add(key);
      list.push(it);
    }
    return list;
  }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  const api = { KINDS, AUX, END, COUNT, POINTS, SUBJECTS, VERBS, solve, make, english, correct, rule, game };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Sentences = api;
})(this);
