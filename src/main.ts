import { registerSW } from 'virtual:pwa-register';
import './style.css';
import { POSITIONS } from './data/positions';
import { allCards, newId, validateOverrides } from './cards';
import { draw, makeBoard, NG_LIMIT, PASSES, pick, roulette, tagLabels, TILE_MARK, type Tile } from './game';
import { overrides, positions, saveSettings, setOverrides, setPositions, settings, upgradePositions } from './store';
import { KINDS, LEVELS, NG_TAGS, WHO, type Card, type Gender, type Kind, type Level, type Tag, type Who } from './types';

// 公開コードから読めるため保護にはならない(目隠し用)
const PASSCODE = '0000';

// 体位の参考ページ。空の間はボタンを出さない
const REFERENCE_URL: string = 'https://shc.lovecosmetic.jp/jiten_teku.html';

/** Chromeのテキストフラグメントで移動する。名前は索引にも出るので、番号付きの見出し「（１）名前」を指す。 */
const referenceLink = (word: string) => {
  const no = POSITIONS.indexOf(word) + 1;
  const wide = String(no).replace(/\d/g, (d) => String.fromCharCode(d.charCodeAt(0) + 0xfee0));
  const target = no ? `（${wide}）${word}` : word;
  return h('a', { className: 'link', textContent: '参考ページで見る', href: `${REFERENCE_URL}#:~:text=${encodeURIComponent(target).replaceAll('-', '%2D')}`, target: '_blank', rel: 'noopener noreferrer' });
};

const app = document.querySelector<HTMLDivElement>('#app')!;

type Child = Node | string | false | null | undefined;
/** 文字列は必ずテキストノードになるので、自作お題にHTMLが入っても実行されない。 */
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: Child[]) {
  const el = document.createElement(tag);
  Object.assign(el, props);
  el.append(...children.filter((c): c is Node | string => c !== false && c != null));
  return el;
}
const button = (label: string, onclick: () => void, cls = '') => h('button', { type: 'button', textContent: label, onclick, className: cls });
const screen = (...children: Child[]) => {
  window.scrollTo(0, 0);
  app.replaceChildren(h('main', { className: 'screen' }, ...children));
};
const other = (g: Gender): Gender => (g === 'm' ? 'f' : 'm');
const name = (g: Gender) => settings.names[g] || WHO[g];
/** 駒の1文字。頭文字が同じ(名前が未入力など)なら男・女にする。 */
const mark = (g: Gender) => (name('m')[0] === name('f')[0] ? (g === 'm' ? '男' : '女') : name(g)[0]);

// ---------- 音と振動 ----------
let audio: AudioContext | undefined;
function effect(freqs: number[], vibrate: number | number[]) {
  if (!settings.sound) return;
  navigator.vibrate?.(vibrate);
  audio ??= new AudioContext();
  void audio.resume();
  freqs.forEach((f, i) => {
    const osc = audio!.createOscillator();
    const gain = audio!.createGain();
    const t = audio!.currentTime + i * 0.09;
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain).connect(audio!.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  });
}

// ---------- S1 パスコード ----------
function passcodeScreen() {
  let code = '';
  const dots = h('div', { className: 'dots' });
  const msg = h('p', { className: 'note' });
  const draw = () => (dots.textContent = '●'.repeat(code.length) + '○'.repeat(4 - code.length));
  const press = (d: string) => {
    if (d === '⌫') code = code.slice(0, -1);
    else if (code.length < 4) code += d;
    draw();
    msg.textContent = '';
    if (code.length < 4) return;
    if (code === PASSCODE) return homeScreen();
    code = '';
    msg.textContent = '番号が違います';
    draw();
  };
  draw();
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];
  screen(h('h1', { textContent: 'Night Dice' }), dots, h('div', { className: 'keypad' }, ...keys.map((k) => (k ? button(k, () => press(k)) : h('span')))), msg);
}

// ---------- S2 ホーム ----------
function homeScreen() {
  const sound = button('', () => {
    settings.sound = !settings.sound;
    saveSettings();
    homeScreen();
  }, 'sub');
  sound.textContent = `音・振動: ${settings.sound ? 'オン' : 'オフ'}`;
  screen(h('h1', { textContent: 'Night Dice' }), button('はじめる', setupScreen), button('お題の編集', () => editorScreen(), 'sub'), button('体位ルーレット', () => positionScreen({ m: PASSES, f: PASSES }, homeScreen), 'sub'), sound, h('p', { className: 'note', textContent: '18歳以上の二人で、合意の上で遊んでください。' }));
}

// ---------- S3 名前と設定 ----------
function choices<T extends string | number>(label: string, options: [T, string][], current: T, set: (v: T) => void) {
  const row = h('div', { className: 'choices' });
  const render = (value: T) =>
    row.replaceChildren(
      ...options.map(([v, text]) =>
        button(text, () => {
          set(v);
          render(v);
        }, v === value ? 'on' : 'sub'),
      ),
    );
  render(current);
  return h('fieldset', {}, h('legend', { textContent: label }), row);
}

function setupScreen() {
  const input = (g: Gender) =>
    h('label', {}, `${WHO[g]}の名前`, h('input', { value: settings.names[g], maxLength: 10, placeholder: WHO[g], oninput: (e: Event) => (settings.names[g] = (e.target as HTMLInputElement).value.trim()) }));
  screen(
    h('h2', { textContent: '名前と設定' }),
    input('m'),
    input('f'),
    choices<Level>('過激さ', [[1, LEVELS[1]], [2, LEVELS[2]], [3, LEVELS[3]]], settings.level, (v) => (settings.level = v)),
    choices<30 | 45 | 60>('マス数', [[30, '30'], [45, '45'], [60, '60']], settings.size, (v) => (settings.size = v)),
    button('次へ(NG設定)', () => {
      saveSettings();
      ngHandover('m', new Set());
    }),
    button('もどる', homeScreen, 'sub'),
  );
}

// ---------- S4 秘密のNG入力(保存しない) ----------
function ngHandover(g: Gender, banned: Set<Tag>) {
  screen(
    h('h2', { textContent: `${name(g)}の番です` }),
    h('p', { textContent: `スマホを${name(g)}に渡してください。${name(other(g))}は画面を見ないでね。` }),
    h('p', { className: 'note', textContent: 'TVにはまだつながないでください。' }),
    button(`${name(g)}が入力する`, () => ngScreen(g, banned)),
  );
}

function ngScreen(g: Gender, banned: Set<Tag>) {
  const mine = new Set<Tag>();
  const count = h('p', { className: 'note' });
  const boxes: HTMLInputElement[] = [];
  const update = () => {
    count.textContent = `${mine.size} / ${NG_LIMIT} 個選択中`;
    boxes.forEach((b) => (b.disabled = !b.checked && mine.size >= NG_LIMIT));
  };
  const list = (Object.entries(NG_TAGS) as [Tag, string][]).map(([tag, label]) => {
    const box = h('input', {
      type: 'checkbox',
      onchange: () => {
        if (box.checked) mine.add(tag);
        else mine.delete(tag);
        update();
      },
    });
    boxes.push(box);
    return h('label', { className: 'check' }, box, label);
  });
  update();
  screen(
    h('h2', { textContent: `${name(g)}のNG` }),
    h('p', { textContent: `出てほしくないものを${NG_LIMIT}つまで選んでください。なければそのまま決定。` }),
    h('div', { className: 'checks' }, ...list),
    count,
    button('決定して隠す', () => {
      mine.forEach((t) => banned.add(t));
      if (g === 'm') ngHandover('f', banned);
      else tvScreen(banned);
    }),
  );
}

// ---------- S5 TV接続の案内 ----------
function tvScreen(banned: Set<Tag>) {
  screen(
    h('h2', { textContent: 'TVにつないでください' }),
    h('p', { textContent: 'USB-C→HDMIでつないで「ミラーリング」を選び、スマホを横向きにします。' }),
    h('p', { className: 'note', textContent: 'つながずに、スマホだけでも遊べます。' }),
    button('ゲーム開始', () => startGame(banned)),
  );
}

// ---------- S6 すごろく ----------
interface Game {
  board: Tile[];
  cards: Card[];
  banned: Set<Tag>;
  used: Set<string>;
  pos: Record<Gender, number>;
  pass: Record<Gender, number>;
  turn: Gender;
  busy: boolean;
  moving: boolean;
  dice: string;
  log: string;
}
let game: Game | null = null;
const FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

function startGame(banned: Set<Tag>) {
  game = { board: makeBoard(settings.size), cards: allCards(overrides), banned, used: new Set(), pos: { m: 0, f: 0 }, pass: { m: PASSES, f: PASSES }, turn: pick<Gender>(['m', 'f']), busy: false, moving: false, dice: '⚀', log: '' };
  boardScreen();
}

const landscape = matchMedia('(orientation: landscape)');
landscape.addEventListener('change', () => {
  if (!app.querySelector('.game')) return;
  const open = app.querySelector('.overlay');
  boardScreen();
  if (open) app.append(open);
});

/** 進む向きが行ごとに折り返すマス目を描く。 */
function boardView(g: Game) {
  const cols = landscape.matches ? 10 : 5;
  const cells = g.board.map((tile, i) => {
    const row = Math.floor(i / cols);
    const col = row % 2 ? cols - 1 - (i % cols) : i % cols;
    const cell = h('div', { className: `cell ${tile}` }, h('span', { textContent: TILE_MARK[tile] }));
    if (i > 0 && i < g.board.length - 1) cell.append(h('small', { textContent: String(i) }));
    // 次のマスへの道。行の端では下へ折り返す
    if (i < g.board.length - 1) cell.classList.add((i + 1) % cols === 0 ? 'to-down' : row % 2 ? 'to-left' : 'to-right');
    cell.style.gridArea = `${row + 1} / ${col + 1}`;
    if (g.pos[g.turn] === i) cell.classList.add('current', g.turn);
    const here = (['m', 'f'] as const).filter((p) => g.pos[p] === i);
    if (here.length) cell.append(h('div', { className: 'pieces' }, ...here.map((p) => h('i', { className: p === g.turn && g.moving ? `${p} hop` : p, textContent: mark(p) }))));
    return cell;
  });
  const board = h('div', { className: 'board' }, ...cells);
  board.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  return board;
}

function boardScreen() {
  const g = game!;
  const board = boardView(g);
  const die = h('div', { className: 'die', textContent: g.dice });
  const roll = button('サイコロを振る', () => void rollDice(die, roll));
  roll.disabled = g.busy;
  const side = h(
    'aside',
    {},
    h('h2', { className: g.turn, textContent: `${name(g.turn)}の番` }),
    die,
    roll,
    h('p', { className: 'note', textContent: `パス残り ${name('m')} ${g.pass.m} / ${name('f')} ${g.pass.f}` }),
    h('p', { className: 'note', textContent: g.log }),
    h('p', { className: 'note legend', textContent: '番号の順に道を進みます。♥お題 ✕罰 ◎ルーレット »進む «戻る ★ゴール' }),
  );
  app.replaceChildren(h('main', { className: 'game' }, board, side));
  board.children[g.pos[g.turn]].scrollIntoView({ block: 'center' });
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 手番の駒を目的地まで1マスずつ動かす。 */
async function walk(to: number) {
  const g = game!;
  const p = g.turn;
  const dir = Math.sign(to - g.pos[p]);
  g.moving = true;
  while (g.pos[p] !== to) {
    g.pos[p] += dir;
    effect([dir > 0 ? 440 + g.pos[p] * 4 : 260], 25);
    boardScreen();
    await wait(380);
  }
  g.moving = false;
  boardScreen();
}

async function rollDice(die: HTMLElement, roll: HTMLButtonElement) {
  const g = game!;
  if (g.busy) return;
  g.busy = roll.disabled = true;
  let n = 1;
  for (let i = 0; i < 8; i++) {
    n = 1 + Math.floor(Math.random() * 6);
    die.textContent = g.dice = FACES[n - 1];
    effect([300 + n * 40], 15);
    await wait(90);
  }
  g.log = `${name(g.turn)}は ${n} マス進んだ`;
  const goal = g.board.length - 1;
  boardScreen();
  await wait(500);
  await walk(Math.min(g.pos[g.turn] + n, goal));
  await wait(400);
  await resolveTile();
}

async function resolveTile(moved = false) {
  const g = game!;
  const p = g.turn;
  const goal = g.board.length - 1;
  let tile = g.board[g.pos[p]];
  if (tile === 'goal') return goalScreen(p);
  // 移動は1回だけ。移動先が進む・戻る・スタートならお題にする
  if (moved && (tile === 'fwd' || tile === 'back' || tile === 'start')) tile = 'odai';
  if (tile === 'odai' || tile === 'batsu') return cardModal(tile, p, endTurn);
  if (tile === 'roulette') return rouletteModal(p, endTurn);
  // 進む・戻るは移動してから、移動先のカードを出す
  const step = (1 + Math.floor(Math.random() * 3)) * (tile === 'fwd' ? 1 : -1);
  const to = Math.max(0, Math.min(g.pos[p] + step, goal - 1));
  const count = Math.abs(to - g.pos[p]);
  const verb = step > 0 ? '進む' : '戻る';
  effect(step > 0 ? [500, 700, 900] : [400, 300, 200], [80, 60, 80]);
  const popup = modal(
    h('p', { className: `tag ${tile}`, textContent: `${TILE_MARK[tile]} ${name(p)}` }),
    h('p', { className: `big ${tile}`, textContent: `${count}マス${verb}!` }),
  );
  await wait(2200);
  popup.remove();
  g.log = `${name(p)}は ${count} マス${step > 0 ? '進んだ' : '戻った'}`;
  await walk(to);
  await wait(500);
  await resolveTile(true);
}

function endTurn() {
  const g = game!;
  g.turn = other(g.turn);
  g.busy = false;
  boardScreen();
}

// ---------- カードとルーレット ----------
function modal(...children: Child[]) {
  const box = h('div', { className: 'overlay' }, h('div', { className: 'card' }, ...children));
  app.querySelector('.overlay')?.remove();
  app.append(box);
  return box;
}

function timer(sec: number) {
  let id = 0;
  const btn = button(`⏱ ${sec}秒 スタート`, () => {
    clearInterval(id);
    const end = Date.now() + sec * 1000;
    const tick = () => {
      if (!btn.isConnected) return clearInterval(id);
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      btn.textContent = left ? `⏱ ${left}` : '終了!';
      if (!left) {
        clearInterval(id);
        effect([880, 880, 1100], [200, 100, 200]);
      }
    };
    id = window.setInterval(tick, 250);
    tick();
  }, 'timer');
  return btn;
}

/** できた / パス の共通ボタン。パスを使い切ると表示されない。 */
function answer(p: Gender, done: () => void, passed: () => void) {
  const g = game!;
  const close = (fn: () => void) => () => {
    app.querySelector('.overlay')?.remove();
    fn();
  };
  return h(
    'div',
    { className: 'choices' },
    button('できた', close(done)),
    g.pass[p] > 0 &&
      button(`パス(${g.pass[p]})`, close(() => {
        g.pass[p]--;
        passed();
      }), 'sub'),
  );
}

function cardModal(kind: Kind, p: Gender, next: () => void, title = KINDS[kind]) {
  const g = game!;
  const card = draw(g.cards, kind, settings.level, p, g.banned, g.used);
  effect(kind === 'batsu' ? [220, 180, 140] : [520, 660, 880], kind === 'batsu' ? [120, 60, 120] : 80);
  modal(
    h('p', { className: `tag ${kind}`, textContent: `${title} ・ ${name(p)} ・ ${LEVELS[settings.level]}` }),
    h('p', { className: 'text', textContent: card.text.replaceAll('{you}', name(other(p))) }),
    card.sec > 0 && timer(card.sec),
    answer(p, next, next),
  );
}

function rouletteModal(p: Gender, next: () => void) {
  const r = roulette(settings.level, game!.banned);
  const slots = [h('b'), h('b'), h('b')];
  const result = h('div');
  const lists = [r.who.map(name), r.where, r.what];
  modal(h('p', { className: 'tag odai', textContent: `ルーレット ・ ${name(p)}が回す` }), h('p', { className: 'text roulette' }, slots[0], 'が、相手の', slots[1], 'を', slots[2]), result);
  let i = 0;
  const id = window.setInterval(() => {
    slots.forEach((s, k) => (s.textContent = pick(lists[k])));
    effect([600], 10);
    if (++i < 14) return;
    clearInterval(id);
    // 実行する人(抽選された人)のパスを使う
    const who: Gender = slots[0].textContent === name('m') ? 'm' : 'f';
    result.append(answer(who, next, next));
  }, 100);
}

// ---------- S7 ゴール ----------
function goalScreen(winner: Gender) {
  const loser = other(winner);
  const finish = (): void =>
    screen(h('h1', { textContent: 'おつかれさま' }), h('p', { textContent: `勝者は ${name(winner)}!` }), !game!.banned.has('x') && button('体位ルーレット', () => positionScreen(game!.pass, finish)), button('同じ設定でもう一度', () => startGame(game!.banned)), button('ホームへ', () => {
      game = null;
      homeScreen();
    }, 'sub'));
  effect([523, 659, 784, 1046], [100, 50, 100, 50, 300]);
  screen(h('h1', { textContent: '★ ゴール ★' }), h('p', { textContent: `${name(winner)}の勝ち。${name(loser)}は最後の罰です。` }), button('罰カードを引く', () => cardModal('batsu', loser, finish, '最後の罰')));
}

// ---------- 体位ルーレット ----------
/** 回し直しは押した人のパスを1回使う。やめるのはいつでもできる。 */
function positionScreen(pass: Record<Gender, number>, back: () => void) {
  const result = h('p', { className: 'big', textContent: '?' });
  const actions = h('div', { className: 'choices' });
  const link = h('div', { className: 'choices' });
  let spinning = false;
  const spin = async () => {
    spinning = true;
    actions.replaceChildren();
    link.replaceChildren();
    for (let i = 0; i < 16; i++) {
      result.textContent = pick(positions);
      effect([600], 10);
      await wait(60 + i * 10);
      if (!result.isConnected) return;
    }
    effect([660, 880, 1100], [100, 50, 200]);
    spinning = false;
    if (REFERENCE_URL) link.replaceChildren(referenceLink(result.textContent!));
    actions.replaceChildren(
      ...(['m', 'f'] as const)
        .filter((g) => pass[g] > 0)
        .map((g) =>
          button(`${name(g)}のパスで回し直す(${pass[g]})`, () => {
            if (spinning) return;
            pass[g]--;
            void spin();
          }, 'sub'),
        ),
    );
  };
  const start = button('回す', () => {
    start.remove();
    void spin();
  });
  start.disabled = !positions.length;
  actions.append(start);
  screen(h('h2', { textContent: '体位ルーレット' }), result, link, actions, h('p', { className: 'note', textContent: '二人ともしたいときだけ。やめるのはいつでもOKです。' }), button('一覧を編集', () => positionEditor(() => positionScreen(pass, back)), 'sub'), button('やめる', back, 'sub'));
}

function positionEditor(back: () => void) {
  const input = h('textarea', { rows: 5, placeholder: '追加する名前(1行に1件)' });
  const update = (next: string[]) => {
    try {
      setPositions(next);
    } catch {
      alert('保存できませんでした。');
    }
    positionEditor(back);
  };
  screen(
    h('h2', { textContent: '体位の一覧' }),
    input,
    button('追加', () => {
      const added = input.value.split('\n').map((l) => l.trim()).filter(Boolean);
      if (added.length) update([...new Set([...positions, ...added])]);
    }),
    button('四十八手の一覧に戻す', () => {
      if (confirm('一覧を四十八手だけに戻します。追加した名前は消えます。よろしいですか?')) update([...POSITIONS]);
    }, 'sub'),
    h('ul', {}, ...positions.map((p) => h('li', {}, h('span', { textContent: p }), button('削除', () => update(positions.filter((x) => x !== p)), 'sub')))),
    button('もどる', back, 'sub'),
  );
}

// ---------- S8 お題の編集 ----------
interface Filter {
  kind: Kind;
  level: Level;
}

function persist(next: Record<string, Card | null>) {
  try {
    setOverrides(next);
    return true;
  } catch {
    alert('保存できませんでした。端末の空き容量やブラウザの設定を確認してください。');
    return false;
  }
}

const select = <T extends string | number>(options: [T, string][], value: T, onchange?: (v: string) => void) => {
  const el = h('select', {}, ...options.map(([v, t]) => h('option', { value: String(v), textContent: t })));
  el.value = String(value);
  if (onchange) el.onchange = () => onchange(el.value);
  return el;
};
const kindOptions = Object.entries(KINDS) as [Kind, string][];
const levelOptions: [Level, string][] = [[1, LEVELS[1]], [2, LEVELS[2]], [3, LEVELS[3]]];

function editorScreen(filter: Filter = { kind: 'odai', level: 1 }) {
  const cards = allCards(overrides).filter((c) => c.kind === filter.kind && c.level === filter.level);
  cards.sort((a, b) => Number(!!b.custom) - Number(!!a.custom));
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: () => void importFile(file, filter) });
  screen(
    h('h2', { textContent: 'お題の編集' }),
    h('div', { className: 'choices' }, select(kindOptions, filter.kind, (v) => editorScreen({ ...filter, kind: v as Kind })), select(levelOptions, filter.level, (v) => editorScreen({ ...filter, level: Number(v) as Level }))),
    h('div', { className: 'choices' }, button('1件追加', () => cardForm(filter)), button('まとめて貼り付け', () => bulkForm(filter))),
    h('div', { className: 'choices' }, button('書き出し', exportFile, 'sub'), button('読み込み', () => file.click(), 'sub'), button('もどる', homeScreen, 'sub')),
    file,
    button('お題を初期化', () => {
      if (!confirm('すべてのお題と罰を最初の状態に戻します。自作は削除され、元に戻せません。残したい場合は先に「書き出し」をしてください。初期化しますか?')) return;
      if (persist({})) editorScreen(filter);
    }, 'sub'),
    h('p', { className: 'note', textContent: `${cards.length}件(${name('m')}専用・${name('f')}専用を含む)。{you} は相手の名前になります。` }),
    h(
      'ul',
      {},
      ...cards.map((c) =>
        h(
          'li',
          {},
          h('span', { textContent: c.text }),
          h('small', { textContent: [c.custom && '自作', c.by !== 'a' && `${WHO[c.by]}専用`, tagLabels(c.tags), c.sec && `${c.sec}秒`].filter(Boolean).join(' / ') }),
          h('div', { className: 'choices' }, button('編集', () => cardForm(filter, c), 'sub'), button('削除', () => {
            if (!confirm('このカードを削除しますか?')) return;
            if (persist({ ...overrides, [c.id]: null })) editorScreen(filter);
          }, 'sub')),
        ),
      ),
    ),
  );
}

function tagChecks(selected: Set<Tag>) {
  return h(
    'fieldset',
    {},
    h('legend', { textContent: '当てはまるNGジャンル(選ぶとNG設定で除外されます)' }),
    h('div', { className: 'checks' }, ...(Object.entries(NG_TAGS) as [Tag, string][]).map(([tag, label]) =>
      h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: selected.has(tag), onchange: (e: Event) => ((e.target as HTMLInputElement).checked ? selected.add(tag) : selected.delete(tag)) }), label),
    )),
  );
}

const whoSelect = (v: Who) => select(Object.entries(WHO) as [Who, string][], v);

function cardForm(filter: Filter, card?: Card) {
  const tags = new Set(card?.tags);
  const text = h('textarea', { value: card?.text ?? '', rows: 3 });
  const kind = select(kindOptions, card?.kind ?? filter.kind);
  const level = select(levelOptions, card?.level ?? filter.level);
  const by = whoSelect(card?.by ?? 'a');
  const sec = h('input', { type: 'number', min: '0', max: '600', value: String(card?.sec ?? 0) });
  screen(
    h('h2', { textContent: card ? '編集' : '追加' }),
    h('label', {}, '本文({you} は相手の名前)', text),
    h('label', {}, '種類', kind),
    h('label', {}, '過激さ', level),
    h('label', {}, '実行する人', by),
    h('label', {}, 'タイマー(秒、0はなし)', sec),
    tagChecks(tags),
    button('保存', () => {
      if (!text.value.trim()) return alert('本文を入力してください。');
      const id = card?.id ?? newId();
      const next: Card = { id, text: text.value.trim(), kind: kind.value as Kind, level: Number(level.value) as Level, by: by.value as Who, sec: Math.max(0, Math.min(600, Math.floor(Number(sec.value) || 0))), tags: [...tags], custom: card ? card.custom : true };
      if (persist({ ...overrides, [id]: next })) editorScreen({ kind: next.kind, level: next.level });
    }),
    button('やめる', () => editorScreen(filter), 'sub'),
  );
}

function bulkForm(filter: Filter) {
  const tags = new Set<Tag>();
  const text = h('textarea', { rows: 8, placeholder: '1行に1件ずつ入力\n例: {you}の好きなところを3つ言う' });
  const by = whoSelect('a');
  screen(
    h('h2', { textContent: `まとめて貼り付け(${KINDS[filter.kind]}・${LEVELS[filter.level]})` }),
    h('label', {}, '本文', text),
    h('label', {}, '実行する人(全行共通)', by),
    tagChecks(tags),
    h('p', { className: 'note', textContent: 'NGジャンルは全行に付きます。ジャンルが違うものは分けて貼り付けてください。' }),
    button('登録', () => {
      const lines = text.value.split('\n').map((l) => l.trim()).filter(Boolean);
      if (!lines.length) return alert('本文を入力してください。');
      const next = { ...overrides };
      for (const line of lines) {
        const id = newId();
        next[id] = { id, text: line, ...filter, by: by.value as Who, sec: 0, tags: [...tags], custom: true };
      }
      if (persist(next)) editorScreen(filter);
    }),
    button('やめる', () => editorScreen(filter), 'sub'),
  );
}

function exportFile() {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ app: 'night-dice', overrides, positions }, null, 2)], { type: 'application/json' }));
  h('a', { href: url, download: 'night-dice-backup.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importFile(input: HTMLInputElement, filter: Filter) {
  const f = input.files?.[0];
  if (!f) return;
  try {
    const json = JSON.parse(await f.text());
    const data = validateOverrides(json);
    const list: unknown = (json as { positions?: unknown }).positions;
    if (Array.isArray(list) && list.every((v) => typeof v === 'string')) setPositions(upgradePositions(list));
    // 同じIDは読み込んだ内容で上書き
    if (persist({ ...overrides, ...data })) alert('読み込みました。');
  } catch (e) {
    alert(`読み込めませんでした: ${e instanceof Error ? e.message : e}`);
  }
  editorScreen(filter);
}

// 新しい版があれば読み込み直す
registerSW({ immediate: true });
passcodeScreen();
