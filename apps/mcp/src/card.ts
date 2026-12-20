// The answer as a card, for chat apps that can show one (MCP Apps, extension io.modelcontextprotocol/ui, 2026-01-26).
// An app that cannot show cards leaves this out, and the words in the tool result say the same.
//
// The card never allows anything. A press on it is the person speaking: it goes into the chat as their own words,
// and their app's own permission prompt still comes after it.

export const CARD_URI = 'ui://forenod/envelope.html';
export const CARD_TYPE = 'text/html;profile=mcp-app';
/** On a tool, so that the app knows which card belongs to its answer. The second key is for apps that read the older one. */
export const cardMeta = { ui: { resourceUri: CARD_URI }, 'ui/resourceUri': CARD_URI };

const HEAD =
  'M140 7C57 33 0 107 0 200c0 91 59 170 151 194l-15-61c-3-13 1-19 13-19h19c11 0 18-9 18-21v-27l-26-5 26-9v-24h13c7 0 9-5 6-12l-35-70c0-55-9-99-30-139Z';
const eye = (x: number) =>
  `<circle cx="${x}" cy="158" r="23" fill="#fff"/><circle cx="${x + (x < 200 ? 2 : -2)}" cy="158" r="11.5"/>`;
/** The two heads from the front page: Forenod on the left, the person on the right. */
const FACES = `<svg class="faces" viewBox="0 0 400 400" aria-hidden="true"><g class="head" data-side="them"><path d="${HEAD}" transform="scale(.92 1)"/>${eye(117)}</g><g class="head" data-side="you"><path d="${HEAD}" transform="translate(400 0) scale(-.92 1)"/>${eye(283)}</g></svg>`;
const CLOSED =
  '<svg viewBox="0 0 24 19" width="22" height="17" aria-hidden="true"><path d="M0 1h24v17H0Z"/><path d="m1 2 11 9L23 2" fill="none" stroke="#fff" stroke-width="1.7"/></svg>';
const OPENED =
  '<svg viewBox="0 0 24 19" width="22" height="17" aria-hidden="true"><path d="M0 8.5 12 0l12 8.5V19H0Zm3.2 1L12 15.2l8.8-5.7L12 3.2Z" fill-rule="evenodd"/></svg>';
const ARROW =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M2 12h19M13 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';

const STYLE = `
:root { color-scheme: light }
* { box-sizing: border-box; margin: 0; border-radius: 0 }
body { background: #fff; color: #000; font: 400 16px/1.4 "Helvetica Neue", Helvetica, Arial, sans-serif; letter-spacing: -.018em; padding: 16px 18px 18px; -webkit-font-smoothing: antialiased }
button { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: 54px; padding: 8px 16px; font-size: 18px }
button:focus-visible { outline: 2px solid #000; outline-offset: -5px }
svg { display: block; flex: none }
.top { display: grid; grid-template-columns: 96px 1fr; gap: 20px; align-items: center; min-height: 96px }
.faces { width: 96px; height: 96px; overflow: visible }
h1 { font: 400 clamp(23px, 6vw, 31px)/1.08 "Times New Roman", Times, serif; letter-spacing: -.028em; text-wrap: balance; overflow-wrap: anywhere }
.slip { display: flex; align-items: center; gap: 10px; margin-top: 10px; font-size: 15px; min-height: 21px }
.slip code { font: inherit; font-size: 14px; color: #444; font-variant-numeric: tabular-nums }
.small { font-size: 14px; color: #555; margin-top: 12px; text-wrap: pretty }
.pair { display: grid; grid-template-columns: 1fr 1fr; border: 1px solid #000; margin-top: 16px }
.pair button + button { border-left: 1px solid #000 }
.pair [data-chosen] { background: #000; color: #fff }
.pair [disabled] { cursor: default }
ol { list-style: none; padding: 0; margin-top: 14px; border-top: 1px solid #000 }
li { display: flex; align-items: baseline; gap: 12px; border-bottom: 1px solid #000; padding: 9px 0 }
li > :first-child { width: 1.2em; flex: none; color: #555; font-variant-numeric: tabular-nums }
li > :nth-child(2) { flex: 1; min-width: 0; overflow-wrap: anywhere }
li > :last-child { color: #555; white-space: nowrap }
li[data-stop] > * { color: #000 !important; font-weight: 600 }
.go { width: 100%; background: #000; color: #fff; margin-top: 16px }
@media (max-width: 420px) { .top { grid-template-columns: 70px 1fr; gap: 14px; min-height: 70px } .faces { width: 70px; height: 70px } }
@media (hover: hover) { .pair button:not([disabled]):hover { background: #000; color: #fff } .go:hover svg { transform: translateX(5px) } }
@media (prefers-reduced-motion: no-preference) {
  h1, .slip, ol { animation: ask .34s ease-out both }
  .wait .slip svg { animation: wait 1.5s ease-in-out infinite }
  .go svg { transition: transform .16s ease-out }
  .head { transform-box: view-box }
  .head[data-side=them] { transform-origin: 120px 392px }
  .head[data-side=you] { transform-origin: 280px 392px }
  .head[data-do=yes][data-side=them] { animation: nodRight .62s cubic-bezier(.4, 0, .3, 1) both }
  .head[data-do=yes][data-side=you] { animation: nodLeft .62s .4s cubic-bezier(.4, 0, .3, 1) both }
  .head[data-do=no][data-side=them] { animation: backLeft .66s cubic-bezier(.4, 0, .3, 1) both }
  .head[data-do=no][data-side=you] { animation: backRight .66s .4s cubic-bezier(.4, 0, .3, 1) both }
}
@keyframes ask { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
@keyframes wait { 50% { opacity: .3 } }
@keyframes nodRight { 0%, 100% { transform: none } 30% { transform: rotate(8deg) translateY(5px) } 55% { transform: rotate(1deg) } 78% { transform: rotate(5deg) translateY(3px) } }
@keyframes nodLeft { 0%, 100% { transform: none } 30% { transform: rotate(-8deg) translateY(5px) } 55% { transform: rotate(-1deg) } 78% { transform: rotate(-5deg) translateY(3px) } }
@keyframes backLeft { 0%, 100% { transform: none } 22% { transform: rotate(-6deg) translateX(-6px) } 46% { transform: rotate(-3deg) translateX(5px) } 70% { transform: rotate(-5deg) translateX(-4px) } }
@keyframes backRight { 0%, 100% { transform: none } 22% { transform: rotate(6deg) translateX(6px) } 46% { transform: rotate(3deg) translateX(-5px) } 70% { transform: rotate(5deg) translateX(4px) } }
`;

const WORDS = {
  en: {
    sealing: 'Writing my guess down.',
    planning: 'Looking for where to stop.',
    opening: 'Opening the envelope.',
    sealed: 'My guess is sealed.',
    yes: 'Yes',
    no: 'No',
    saidYes: 'Yes, go ahead: ',
    saidNo: 'No, don’t do this: ',
    hitYes: 'I guessed yes, too.',
    hitNo: 'I guessed no, too.',
    missYes: 'I guessed yes. Wrong.',
    missNo: 'I guessed no. Wrong.',
    wasYes: 'I guessed yes.',
    wasNo: 'I guessed no.',
    later: 'It opens once your answer is in your record.',
    study: 'It stays sealed until your study ends.',
    typeIt: 'Now type it in the chat as well. This app does not let me pass it on.',
    told: 'The person has answered in the Forenod card. It is already reported for this seal, so do not report it again:',
    tells: 'You have handed this over. It goes on and tells you.',
    quiet: 'You have handed this over. It goes on.',
    stops0: 'Nowhere to stop.',
    stops1: 'One stop.',
    stopsN: '# stops.',
    every: 'It asks before every step.',
    asks: 'asks you',
    on: 'goes on',
    seals: '# guesses sealed.',
    go: 'Start, and ask me there',
    goAll: 'Start',
    goSaid: 'Go ahead.',
    ask1: ' Stop and ask me before step #.',
    askN: ' Stop and ask me before steps #.',
    and: ' and ',
    sent: 'It is in the chat. At each stop it still has to ask you.',
    sentAll: 'It is in the chat.',
    score: '# of % right.',
  },
  tr: {
    sealing: 'Tahminimi yazıyorum.',
    planning: 'Nerede duracağına bakıyorum.',
    opening: 'Zarfı açıyorum.',
    sealed: 'Tahminim mühürlendi.',
    yes: 'Evet',
    no: 'Hayır',
    saidYes: 'Evet, yap: ',
    saidNo: 'Hayır, bunu yapma: ',
    hitYes: 'Ben de evet demiştim.',
    hitNo: 'Ben de hayır demiştim.',
    missYes: 'Evet diyeceksin sanmıştım. Yanıldım.',
    missNo: 'Hayır diyeceksin sanmıştım. Yanıldım.',
    wasYes: 'Evet demiştim.',
    wasNo: 'Hayır demiştim.',
    later: 'Cevabın kaydına geçince açılır.',
    study: 'Çalışman bitene kadar mühürlü kalır.',
    typeIt: 'Şimdi bunu sohbete de yaz. Bu uygulama iletmeme izin vermiyor.',
    told: 'Kişi Forenod kartında cevap verdi. Bu mühür için zaten bildirildi, tekrar bildirme:',
    tells: 'Bunu devretmiştin. Devam eder, sana söyler.',
    quiet: 'Bunu devretmiştin. Devam eder.',
    stops0: 'Durulacak bir yer yok.',
    stops1: 'Bir durak var.',
    stopsN: '# durak var.',
    every: 'Her adımdan önce soruyor.',
    asks: 'sana sorar',
    on: 'devam eder',
    seals: '# tahmin mühürlendi.',
    go: 'Başla, orada bana sor',
    goAll: 'Başla',
    goSaid: 'Başla.',
    ask1: ' #. adımdan önce dur ve bana sor.',
    askN: ' #. adımlardan önce dur ve bana sor.',
    and: ' ve ',
    sent: 'Sohbete yazıldı. Her durakta yine sana sormak zorunda.',
    sentAll: 'Sohbete yazıldı.',
    score: '% tahminin # tanesi doğru.',
  },
};
type Any = Record<string, any>;

/** Runs inside the card. It is sent there as text, so it may use nothing that is not handed to it. */
function inside(
  t: (typeof WORDS)['en'],
  art: { faces: string; closed: string; opened: string; arrow: string },
): void {
  const root = document.querySelector('main')!;
  const tr = document.documentElement.lang === 'tr';
  const waiting = new Map<number, (r: Any) => void>();
  let last = 0;
  let can: Any = {};
  let asked: Any = {};
  let saved: Any | null = null;
  let done = false;

  // The line to the app: JSON-RPC over postMessage, and only the window that holds this card is listened to.
  const send = (m: Any) => parent.postMessage({ jsonrpc: '2.0', ...m }, '*');
  const tell = (method: string, params: Any = {}) => send({ method, params });
  const ask = (method: string, params: Any = {}): Promise<Any> =>
    new Promise((ok) => {
      const id = ++last;
      waiting.set(id, ok);
      send({ id, method, params });
      setTimeout(() => {
        if (waiting.delete(id)) ok({ error: { message: 'late' } });
      }, 15_000);
    });
  /** Say something in the chat as the person. An app that will not pass it on gets a line that asks them to type it. */
  const say = async (text: string) => {
    const r = await ask('ui/message', { role: 'user', content: [{ type: 'text', text }] });
    if (r.error || r.result?.isError) root.append(el('p', 'small', t.typeIt));
  };
  const keep = (state: Any) => {
    if (can.viewState && !can.viewState.readOnly) void ask('ui/set-view-state', { state });
  };
  const read = (x: Any): Any | null => {
    if (x.structuredContent) return x.structuredContent;
    try {
      return JSON.parse(x.content?.[0]?.text ?? '');
    } catch {
      return null;
    }
  };

  const el = (tag: string, cls = '', text = ''): HTMLElement => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  const pic = (svg: string): Element => {
    const b = document.createElement('div');
    b.innerHTML = svg;
    return b.firstElementChild!;
  };
  const slip = (svg: string, text: string, code = '') => {
    const s = el('p', 'slip');
    s.append(pic(svg), el('span', '', text));
    if (code) s.append(el('code', '', code));
    return s;
  };
  const button = (text: string, press: (b: HTMLElement) => void, arrow = false) => {
    const b = el('button');
    b.setAttribute('type', 'button');
    b.append(el('span', '', text));
    if (arrow) b.append(pic(art.arrow));
    b.addEventListener('click', () => press(b));
    return b;
  };
  const question = (a: unknown): string => {
    if (typeof a !== 'string') return '';
    const s = a.trim().replace(/[.?!\s]+$/, '');
    return s
      ? `${s[0]!.toLocaleUpperCase(/[ğışçöü]/i.test(s) || (tr && !/^i/.test(s)) ? 'tr' : 'en')}${s.slice(1)}?`
      : '';
  };
  /** Two heads, a line in the larger letters, and the envelope under it. */
  const top = (
    title: string,
    under: Element,
    moves: { them?: boolean | null; you?: boolean | null } = {},
  ) => {
    const b = el('div', 'top');
    const f = pic(art.faces);
    const d = el('div');
    if (title) d.append(el('h1', '', title));
    d.append(under);
    b.append(f, d);
    for (const side of ['them', 'you'] as const)
      if (typeof moves[side] === 'boolean')
        f.querySelector(`[data-side=${side}]`)!.setAttribute('data-do', moves[side] ? 'yes' : 'no');
    return b;
  };
  const show = (...e: Element[]) => {
    document.body.className = '';
    root.replaceChildren(...e);
  };
  const wrote = (yes: boolean, right: boolean | null) =>
    right === null
      ? yes
        ? t.wasYes
        : t.wasNo
      : right
        ? yes
          ? t.hitYes
          : t.hitNo
        : yes
          ? t.missYes
          : t.missNo;

  function wait(): void {
    show(
      top(
        question(asked.action),
        slip(art.closed, Array.isArray(asked.steps) ? t.planning : asked.outcome ? t.opening : t.sealing),
      ),
    );
    document.body.className = 'wait';
  }

  function check(r: Any): void {
    const title = question(asked.action);
    const sealed = () => slip(art.closed, t.sealed, r.sealed);
    if (r.recommendation !== 'ask')
      return show(
        top(title, slip(art.opened, r.recommendation === 'act' ? t.quiet : t.tells), { them: true }),
      );
    const pair = el('div', 'pair');
    const yes = button(t.yes, () => void answer(true));
    const no = button(t.no, () => void answer(false));
    pair.append(yes, no);
    const open = (said: boolean, guess: boolean | null, right: boolean | null, study = false) => {
      for (const b of [yes, no]) b.setAttribute('disabled', '');
      (said ? yes : no).setAttribute('data-chosen', '');
      show(
        top(
          title,
          guess === null
            ? slip(art.closed, study ? t.study : t.later, r.sealed)
            : slip(art.opened, wrote(guess, right)),
          { them: guess, you: said },
        ),
        pair,
      );
    };
    async function answer(said: boolean): Promise<void> {
      if (done) return;
      done = true;
      let guess: boolean | null = null;
      let right: boolean | null = null;
      let told = false;
      let study = false;
      for (const b of [yes, no]) b.setAttribute('disabled', '');
      (said ? yes : no).setAttribute('data-chosen', '');
      // Where the app lets a card use the server, the answer is in the record before the agent hears it.
      if (can.serverTools) {
        const x = (
          await ask('tools/call', {
            name: 'forenod_report_outcome',
            arguments: { seal_id: r.seal_id, outcome: said ? 'approved' : 'rejected' },
          })
        ).result;
        const got = x && !x.isError ? read(x) : null;
        const g = got?.guesses?.[0];
        if (got?.ok) {
          told = true;
          study = !g;
        }
        if (g) {
          guess = g.guess === 'approve';
          right = g.right;
        }
      }
      if (guess === null && typeof r.p_approve === 'number') {
        guess = r.p_approve >= 0.5;
        right = guess === said;
      }
      open(said, guess, right, study);
      keep({ seal: r.seal_id, said, guess, right, study });
      if (told)
        await ask('ui/update-model-context', { content: [{ type: 'text', text: `${t.told} ${r.seal_id}` }] });
      await say((said ? t.saidYes : t.saidNo) + String(asked.action ?? ''));
    }
    if (saved?.seal === r.seal_id) return open(saved!.said, saved!.guess, saved!.right, saved!.study);
    show(top(title, sealed()), pair);
  }

  function plan(r: Any): void {
    const steps: Any[] = r.steps;
    const at: number[] = steps.filter((x) => x.stop).map((x) => x.step);
    const all = at.length === steps.length;
    const names =
      at.length < 2 ? String(at[0] ?? '') : at.slice(0, -1).join(', ') + t.and + at[at.length - 1];
    const ol = el('ol');
    for (const x of steps) {
      const li = el('li');
      const own = asked.steps?.[x.step - 1]?.action;
      if (x.stop) li.setAttribute('data-stop', '');
      li.append(
        el('span', '', String(x.step)),
        el('span', '', typeof own === 'string' ? own : x.action),
        el('span', '', x.stop ? t.asks : t.on),
      );
      ol.append(li);
    }
    const sent = () => el('p', 'small', at.length ? t.sent : t.sentAll);
    const go = button(
      at.length ? t.go : t.goAll,
      () => {
        go.replaceWith(sent());
        keep({ plan: steps[0]?.seal_id });
        void say(t.goSaid + (at.length ? (at.length > 1 ? t.askN : t.ask1).replace('#', names) : ''));
      },
      true,
    );
    go.className = 'go';
    show(
      top(
        all
          ? t.every
          : at.length > 1
            ? t.stopsN.replace('#', String(at.length))
            : at.length
              ? t.stops1
              : t.stops0,
        slip(art.closed, t.seals.replace('#', String(steps.length))),
      ),
      ol,
      saved?.plan && saved.plan === steps[0]?.seal_id ? sent() : go,
    );
  }

  function outcome(r: Any): void {
    const g: Any[] = r.guesses;
    const said = asked.outcome === 'approved' ? true : asked.outcome === 'rejected' ? false : null;
    if (!g.length) return show(top('', slip(art.closed, t.study), { you: said }));
    if (g.length === 1)
      return show(
        top('', slip(art.opened, wrote(g[0]!.guess === 'approve', g[0]!.right)), {
          them: g[0]!.guess === 'approve',
          you: said,
        }),
      );
    const known = g.filter((x) => typeof x.right === 'boolean');
    const ol = el('ol');
    g.forEach((x, i) => {
      const li = el('li');
      li.append(
        el('span', '', String(i + 1)),
        el('span', '', wrote(x.guess === 'approve', x.right)),
        el('span'),
      );
      ol.append(li);
    });
    show(
      top(
        t.score.replace('#', String(known.filter((x) => x.right).length)).replace('%', String(known.length)),
        el('span'),
        { them: true, you: said },
      ),
      ol,
    );
  }

  function result(x: Any): void {
    const r = x.isError ? null : read(x);
    if (done && r?.seal_id) return;
    if (Array.isArray(r?.steps)) plan(r!);
    else if (Array.isArray(r?.guesses)) outcome(r!);
    else if (r?.seal_id) check(r);
    else show(el('p', '', x.content?.[0]?.text ?? ''));
  }

  addEventListener('message', (e) => {
    const m = e.data as Any;
    if (e.source !== parent || m?.jsonrpc !== '2.0') return;
    if (m.method === undefined) {
      const ok = waiting.get(m.id);
      waiting.delete(m.id);
      return ok?.(m);
    }
    if (/^ui\/notifications\/tool-input(-partial)?$/.test(m.method)) {
      asked = m.params?.arguments ?? {};
      wait();
    } else if (m.method === 'ui/notifications/tool-result') result(m.params ?? {});
    else if (m.method === 'ui/notifications/tool-cancelled') show();
    else if (m.id !== undefined)
      send(
        m.method === 'ui/resource-teardown' || m.method === 'ping'
          ? { id: m.id, result: {} }
          : { id: m.id, error: { code: -32601, message: 'Not here.' } },
      );
  });
  let tall = 0;
  new ResizeObserver(() => {
    const height = Math.ceil(document.body.getBoundingClientRect().height);
    if (height !== tall) {
      tall = height;
      tell('ui/notifications/size-changed', {
        width: Math.ceil(document.documentElement.clientWidth),
        height,
      });
    }
  }).observe(document.body);
  void ask('ui/initialize', {
    protocolVersion: '2026-01-26',
    appInfo: { name: 'forenod', version: '0.1.0' },
    appCapabilities: { availableDisplayModes: ['inline'] },
  }).then((r) => {
    can = r.result?.hostCapabilities ?? {};
    saved = r.result?.hostContext?.viewState ?? null;
    tell('ui/notifications/initialized');
  });
}

/** One page with everything in it: it asks nobody for anything. */
export function cardHtml(lang: 'en' | 'tr'): string {
  const safe = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Forenod</title><style>${STYLE}</style></head>
<body><main aria-live="polite"></main><script>(${inside.toString()})(${safe(WORDS[lang])},${safe({ faces: FACES, closed: CLOSED, opened: OPENED, arrow: ARROW })})</script></body></html>`;
}
