"use client";

/**
 * What stands over a game of "Who's human?" (DECISIONS C140): the way in and who has come, the breath before a round, the
 * time, the points and the errand while it lasts, the finger, and the table after it.
 *
 * IT SAYS NOTHING THE ROOM HAS NOT. Which body is whose is not on this page until the table is, so nothing here could give
 * it away: whoever is near can be pointed at, and the room says what came of it.
 *
 * Paper for what is read (the way in, the table), a black line for what is glanced at while walking. Buttons do not take
 * the focus: Space is a jump here, and the keys are the body's.
 */
import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Vector3 } from "three";

import { HUMAN, humanHonours, type ErrandKind, type HumanRow } from "@echo/shared";

import { useSound } from "@/components/world/SoundToggle";
import { nearestToTalk } from "@/game/world/othersLayer";
import type { PlanetWorld } from "@/game/world/PlanetWorld";
import type { PlayerLayer } from "@/game/world/playerLayer";
import type { VillagersLayer } from "@/game/world/villagersLayer";
import { useLang } from "@/lib/lang";
import { humanView, joinHuman, leaveRoom, pointAt, roomSelfLook, startHuman, useHumanView, useRoomView, type HumanNews } from "@/lib/villageRoom";
import s from "./HumanPanel.module.css";

type Say = (en: string, tr: string) => string;
const GO: Record<ErrandKind, [string, string, string, string]> = {
  well: ["Go to the well", "Kuyuya git", "The well", "Kuyu"],
  bench: ["Go to the bench", "Banka git", "The bench", "Bank"],
  ruin: ["Go to the old stones", "Eski taşlara git", "The old stones", "Eski taşlar"],
  house: ["Go to the house", "Eve git", "The house", "Ev"],
  dock: ["Go to the jetty", "İskeleye git", "The jetty", "İskele"],
  field: ["Go to the field", "Tarlaya git", "The field", "Tarla"],
  boat: ["Go to the boat", "Sandala git", "The boat", "Sandal"],
};
const time = (ms: number) => {
  const n = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
};
/** A press that leaves the focus, and so the keys, with the body. */
const press = (go: () => void) => ({ onMouseDown: (e: MouseEvent) => e.preventDefault(), onClick: go });
/** A refusal that may be over by itself is asked again this often, ms. */
const AGAIN_MS = 3000;

/** The village's bell, three strokes: two partials and their going. */
function ringBell(): void {
  try {
    const a = new AudioContext(), out = a.createGain();
    out.gain.value = 0.16;
    out.connect(a.destination);
    for (let k = 0; k < 3; k++)
      for (const [hz, loud, s] of [[392, 1, 2.6], [1046, 0.35, 1.4], [2140, 0.12, 0.6]] as const) {
        const o = a.createOscillator(), g = a.createGain(), at = a.currentTime + k * 1.1;
        o.frequency.value = hz;
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(loud, at + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, at + s);
        o.connect(g).connect(out);
        o.start(at);
        o.stop(at + s);
      }
    setTimeout(() => void a.close(), 6000);
  } catch {
    // a browser with no sound has the words
  }
}

export default function HumanPanel({ world, cell, code, ticket, host, link, ready, coarse }: { world: () => PlanetWorld | null; cell: string; code: string; ticket: string; host: boolean; link: string; ready: boolean; coarse: boolean }) {
  const tr = useLang() === "tr", say: Say = useCallback((en, t) => (tr ? t : en), [tr]);
  const room = useRoomView(), { game, mine, offset, news, replaced } = useHumanView();
  const sound = useSound(world);
  const [now, setNow] = useState(() => Date.now());
  const [rules, setRules] = useState(false);
  const [aside, setAside] = useState(false);
  const [tries, setTries] = useState(0);

  // In once the village stands: before that this body would be there with nobody in it.
  useEffect(() => {
    if (!ready) return;
    void joinHuman(cell, code, ticket, host);
    return () => leaveRoom();
  }, [ready, cell, code, ticket, host, tries]);
  // A friend may be here before whoever opened it.
  const waits = room.error === "human_none" && !host;
  useEffect(() => {
    if (!waits) return;
    const id = setTimeout(() => setTries((n) => n + 1), AGAIN_MS);
    return () => clearTimeout(id);
  }, [waits, tries]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);

  const at = now + offset, left = game?.until ? game.until - at : 0;
  const phase = room.status === "in" ? game?.phase : undefined;
  const bell = phase === "round" && left <= HUMAN.bellS * 1000 && mine?.errand?.kind === "well";
  useEffect(() => {
    if (bell && !sound.muted) ringBell();
    // rung once, when it begins: the sound turned on later does not ring it again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bell]);
  useEffect(() => setAside(false), [phase]);

  const people = world()?.context().layer<VillagersLayer>("villagers");
  const called = (seed: string) => people?.visitor(seed)?.name ?? null;

  const problem = replaced
    ? { text: say("You are playing on another page.", "Başka bir sayfada oynuyorsun."), again: say("Play here", "Burada oyna") }
    : room.status === "lost"
      ? { text: say("The connection went. Coming back…", "Bağlantı koptu. Geri dönülüyor…") }
      : room.error
        ? refusal(room.error, host, say)
        : null;

  return (
    <div className={s.all} data-human={phase ?? room.status} data-coarse={coarse || undefined}>
      <div className={s.corner}>
        <button type="button" aria-pressed={!sound.muted} {...press(sound.toggle)}>
          {sound.muted ? say("Sound off", "Ses kapalı") : say("Sound on", "Ses açık")}
        </button>
        {phase && phase !== "lobby" ? (
          <button type="button" aria-expanded={rules} {...press(() => setRules((r) => !r))}>
            {say("Rules", "Kurallar")}
          </button>
        ) : null}
        <a href="/human" onMouseDown={(e) => e.preventDefault()}>
          {say("Leave", "Çık")}
        </a>
      </div>

      {problem ? (
        <Card>
          <h2>{problem.text}</h2>
          {"more" in problem && problem.more ? <p>{problem.more}</p> : null}
          <div className={s.does}>
            {problem.again ? (
              <button type="button" className={s.main} {...press(() => (room.error === "human_ticket" ? window.location.reload() : setTries((n) => n + 1)))}>
                {problem.again}
              </button>
            ) : null}
            <a href="/human">{say("Another game", "Başka bir oyun")}</a>
          </div>
        </Card>
      ) : !game || !mine ? null : phase === "lobby" ? (
        <Card aside={aside} onAside={() => setAside((a) => !a)} say={say}>
          <h2>{say("Who’s human?", "Kim insan?")}</h2>
          <Rules say={say} coarse={coarse} />
          <Invite link={link} coarse={coarse} say={say} />
          <Mates say={say} />
          <Begin say={say} host={host} />
        </Card>
      ) : phase === "ready" ? (
        <Morning left={left} round={game.round} called={called} say={say} />
      ) : phase === "round" ? (
        <>
          <div className={s.line}>
            <b data-human-left={Math.ceil(left / 1000)}>{time(left)}</b>
            <span>{say(`Round ${game.round} of ${HUMAN.rounds}`, `${game.round}/${HUMAN.rounds}. tur`)}</span>
            <span data-human-points={mine.points}>{points(mine.points, say)}</span>
          </div>
          <Errand world={world} say={say} bell={bell} />
          <Finger world={world} wait={Math.max(0, mine.waitUntil - at)} coarse={coarse} say={say} />
        </>
      ) : game.table ? (
        <Card wide aside={aside} onAside={() => setAside((a) => !a)} say={say}>
          <Table rows={game.table} you={game.you} over={phase === "over"} left={left} called={called} say={say} />
          {phase === "over" ? <End rows={game.table} link={link} seats={game.seats} host={host} say={say} /> : null}
        </Card>
      ) : null}

      {rules && phase !== "lobby" ? (
        <Card onAside={() => setRules(false)} say={say} shut>
          <Rules say={say} coarse={coarse} />
        </Card>
      ) : null}
      {phase === "round" ? <Told news={news} say={say} /> : null}
    </div>
  );
}

function refusal(error: string, host: boolean, say: Say): { text: string; more?: string; again?: string } {
  const again = say("Try again", "Tekrar dene");
  if (error === "human_none" && !host) return { text: say("Waiting for whoever opened it.", "Oyunu açan kişi bekleniyor."), more: say("You are in as soon as they are.", "O girdiği an sen de içeridesin.") };
  if (error === "human_full") return { text: say("This game is full.", "Bu oyun dolu."), more: say("Whoever opened it can make it larger.", "Açan kişi oyunu büyütebilir."), again };
  if (error === "human_busy") return { text: say("Every village is taken right now.", "Şu an bütün köyler dolu."), more: say("A game ends every few minutes.", "Birkaç dakikada bir oyun biter."), again };
  if (error === "human_rooms") return { text: say("Your pass has its games open already.", "Geçişinle açılabilecek oyunların hepsi açık."), more: say("When one of them ends, this one opens.", "Biri bitince bu açılır."), again };
  if (error === "human_ticket" || error === "human_none") return { text: say("This way in has run out.", "Bu girişin süresi doldu."), again };
  return { text: say("The village does not answer.", "Köy cevap vermiyor."), more: say("It may be waking up. Try in half a minute.", "Uyanıyor olabilir. Yarım dakika sonra dene."), again };
}

const points = (n: number, say: Say) => `${n < 0 ? "−" : ""}${Math.abs(n)} ${say(Math.abs(n) === 1 ? "point" : "points", "puan")}`;
const signed = (n: number) => `${n < 0 ? "−" : n ? "+" : ""}${Math.abs(n)}`;

function Card({ children, wide, aside, onAside, shut, say }: { children: ReactNode; wide?: boolean; aside?: boolean; onAside?: () => void; shut?: boolean; say?: Say }) {
  return (
    <section className={s.card} data-wide={wide || undefined} data-aside={aside || undefined}>
      {onAside && say ? (
        <button type="button" className={s.aside} {...press(onAside)}>
          {shut ? say("Close", "Kapat") : aside ? say("Show", "Göster") : say("Look around", "Etrafa bak")}
        </button>
      ) : null}
      {aside ? null : children}
    </section>
  );
}

function Rules({ say, coarse }: { say: Say; coarse: boolean }) {
  return (
    <ol className={s.rules}>
      <li>
        {say("Some of the people here are your friends. A computer moves the rest. They all look alike.", "Buradakilerin bir kısmı arkadaşın. Gerisini bilgisayar yürütüyor. Hepsi birbirine benziyor.")}
      </li>
      <li>
        {coarse ? say("Find your friends: walk up to somebody and point.", "Arkadaşlarını bul: birine yaklaş ve göster.") : say("Find your friends: walk up to somebody and press F.", "Arkadaşlarını bul: birine yaklaş ve F’ye bas.")}{" "}
        <b>{say(`${signed(HUMAN.found)} if you are right, ${signed(HUMAN.wrong)} if you are not.`, `Bilirsen ${signed(HUMAN.found)}, bilemezsen ${signed(HUMAN.wrong)}.`)}</b>
      </li>
      <li>
        {say("Do not be found: walk like nobody at all, and run your errands.", "Bulunma: sıradan biri gibi yürü, işlerini gör.")} <b>{say(`${signed(HUMAN.errand)} each.`, `Her iş ${signed(HUMAN.errand)}.`)}</b>
      </li>
      <li>{coarse ? say("Drag the stick to walk, the picture to look.", "Yürümek için kolu, bakmak için ekranı sürükle.") : say("W A S D to walk, drag to look.", "Yürümek için W A S D, bakmak için sürükle.")}</li>
    </ol>
  );
}

function Invite({ link, coarse, say }: { link: string; coarse: boolean; say: Say }) {
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const copy = async () => {
    if (coarse && typeof navigator.share === "function") {
      try {
        await navigator.share({ url: link, text: say("Who’s human? Come in.", "Kim insan? İçeri gel.") });
      } catch {
        // closed without sending
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      field.current?.select();
      document.execCommand("copy");
      field.current?.blur();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className={s.invite}>
      <input ref={field} readOnly value={link.replace(/^https?:\/\//, "")} aria-label={say("The link", "Bağlantı")} tabIndex={-1} onFocus={(e) => e.target.select()} />
      <button type="button" data-human-copy {...press(() => void copy())}>
        {copied ? say("Copied", "Kopyalandı") : coarse ? say("Send", "Gönder") : say("Copy", "Kopyala")}
      </button>
    </div>
  );
}

function Mates({ say }: { say: Say }) {
  const { game } = useHumanView();
  if (!game) return null;
  const here = game.mates.filter((m) => m.here);
  return (
    <p className={s.mates} data-human-mates={here.length}>
      <b>{say(`${here.length} of ${game.seats}`, `${here.length}/${game.seats}`)}</b>{" "}
      {here.map((m) => (m.n === game.you ? say(`${m.name} (you)`, `${m.name} (sen)`) : m.name)).join(", ")}
      {game.host === game.you && here.length >= game.seats && game.seats < HUMAN.most ? (
        <>
          {" "}
          <a href="/human#passes">{say("Make it larger", "Büyüt")}</a>
        </>
      ) : null}
    </p>
  );
}

function Begin({ say, again = false }: { say: Say; host?: boolean; again?: boolean }) {
  const { game } = useHumanView();
  if (!game) return null;
  const here = game.mates.filter((m) => m.here), mine = game.host === game.you, who = game.mates.find((m) => m.n === game.host)?.name ?? "";
  if (here.length < 2)
    return (
      <p className={s.foot}>
        {say("Send the link to a friend. It begins with two of you; with three it is a game.", "Bağlantıyı bir arkadaşına gönder. İki kişiyle başlar, üç kişiyle asıl oyun olur.")}
      </p>
    );
  return (
    <>
      {mine ? (
        <button type="button" className={s.main} data-human-start {...press(startHuman)}>
          {again ? say("Play again", "Tekrar oyna") : say("Begin", "Başlat")}
        </button>
      ) : (
        <p className={s.foot}>{say(`${who} begins it.`, `Oyunu ${who} başlatır.`)}</p>
      )}
      {again ? null : <p className={s.foot}>{say("Nobody can talk in here. Be on a call, or in one room.", "Burada konuşulmaz. Telefonda ya da aynı odada olun.")}</p>}
    </>
  );
}

/** The breath before a round: who this player is now. */
function Morning({ left, round, called, say }: { left: number; round: number; called: (seed: string) => string | null; say: Say }) {
  const look = roomSelfLook(), name = look && called(look.seed);
  return (
    <div className={s.morning} role="status">
      <p>{say(`Round ${round} of ${HUMAN.rounds}`, `${round}/${HUMAN.rounds}. tur`)}</p>
      <h2>{name ? say(`You are ${name} now.`, `Artık ${name} sensin.`) : say("You are somebody else now.", "Artık başka birisin.")}</h2>
      <p>{say("Only you know.", "Bunu yalnız sen biliyorsun.")}</p>
      <b>{Math.max(1, Math.ceil(left / 1000))}</b>
    </div>
  );
}

/** Where to go, over the place itself while it is in sight and at the edge of the screen while it is not. */
function Errand({ world, say, bell }: { world: () => PlanetWorld | null; say: Say; bell: boolean }) {
  const { mine } = useHumanView(), to = mine?.errand ?? null;
  const pin = useRef<HTMLSpanElement>(null), far = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!to) return setNear(false);
    let ticket = 0;
    const p = new Vector3();
    const draw = () => {
      ticket = requestAnimationFrame(draw);
      const el = pin.current, ctx = world()?.context(), player = ctx?.layer<PlayerLayer>("player");
      if (!el || !ctx || !player) return;
      const [x, y] = ctx.frame.fromLocalM(to.x, to.y), me = player.position(), d = Math.hypot(me.x - x, me.y - y) * ctx.frame.tileM;
      ctx.frame.toScene(x, y, 2.4, p);
      p.project(ctx.camera);
      // behind the eye everything is the other way round
      const back = p.z > 1, cut = (v: number, m: number) => Math.max(-m, Math.min(m, v));
      const left = cut(back ? -p.x * 9 : p.x, 0.86), top = back ? -0.55 : cut(p.y, 0.62);
      const half = el.offsetWidth / 2 + 10;
      el.style.left = `clamp(${half}px, ${50 + 50 * left}%, 100% - ${half}px)`;
      el.style.top = `${50 - 50 * top}%`;
      if (far.current) far.current.textContent = `${Math.round(d)} m`;
      setNear(d <= (bell ? HUMAN.bellM : HUMAN.errandM));
    };
    draw();
    return () => cancelAnimationFrame(ticket);
  }, [to, world, bell]);
  if (!to) return null;
  const go = GO[to.kind];
  return (
    <>
      <p className={s.errand} data-bell={bell || undefined}>
        {bell
          ? near
            ? say(`The bell. Stay here till it ends: ${signed(HUMAN.bell)}`, `Çan çalıyor. Bitene kadar burada kal: ${signed(HUMAN.bell)}`)
            : say(`The bell. Be at the well when it ends: ${signed(HUMAN.bell)}`, `Çan çalıyor. Bittiğinde kuyuda ol: ${signed(HUMAN.bell)}`)
          : near
            ? say("Stand still a moment", "Biraz kıpırdamadan dur")
            : `${say(go[0], go[1])}: ${signed(HUMAN.errand)}`}
      </p>
      <span ref={pin} aria-hidden className={s.pin}>
        {say(go[2], go[3])} <span ref={far} />
      </span>
    </>
  );
}

/** Whoever is near enough, and the finger. */
function Finger({ world, wait, coarse, say }: { world: () => PlanetWorld | null; wait: number; coarse: boolean; say: Say }) {
  const [who, setWho] = useState<{ id: string; name: string } | null>(null);
  const find = useCallback(() => {
    const n = nearestToTalk(world()?.context(), false);
    return n && n.distanceM <= HUMAN.pointM ? { id: n.id, name: n.name } : null;
  }, [world]);
  useEffect(() => {
    const id = setInterval(() => {
      const n = find();
      setWho((was) => (was?.id === n?.id ? was : n));
    }, 100);
    return () => clearInterval(id);
  }, [find]);
  const point = useCallback(() => {
    const n = find();
    if (n) pointAt(n.id);
  }, [find]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code !== "KeyF" || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      point();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [point]);
  const waits = wait > 1200;
  if (!who && !waits) return null;
  return (
    <button type="button" className={s.finger} data-human-point={who?.id ?? ""} disabled={waits} onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => (e.preventDefault(), point())}>
      {waits ? (
        say(`Wait ${Math.ceil(wait / 1000)} s`, `${Math.ceil(wait / 1000)} sn bekle`)
      ) : (
        <>
          {coarse ? null : <kbd>F</kbd>}
          <span>
            {say("Point at", "Göster:")} <b>{who?.name}</b>
          </span>
        </>
      )}
    </button>
  );
}

/** What has just happened, for a few seconds. */
function Told({ news, say }: { news: HumanNews | null; say: Say }) {
  const [shown, setShown] = useState<HumanNews | null>(null);
  const first = useRef(humanView().news?.n ?? 0);
  useEffect(() => {
    if (!news || news.n === first.current) return;
    setShown(news);
    const id = setTimeout(() => setShown(null), 4200);
    return () => clearTimeout(id);
  }, [news]);
  if (!shown) return null;
  return (
    <p key={shown.n} className={s.told} role="status" data-human-told={shown.kind}>
      {shown.kind === "found" ? (
        <>
          {say("That was", "O kişi:")} <b>{shown.name}</b>. {signed(HUMAN.found)}
        </>
      ) : shown.kind === "caught" ? (
        <>
          <b>{shown.by}</b> {say("found you. You are somebody else now.", "seni buldu. Artık başka birisin.")} {signed(HUMAN.caught)}
        </>
      ) : (
        `${say("Nobody you know.", "Tanıdığın biri değil.")} ${signed(HUMAN.wrong)}`
      )}
    </p>
  );
}

function Table({ rows, you, over, left, called, say }: { rows: HumanRow[]; you: number; over: boolean; left: number; called: (seed: string) => string | null; say: Say }) {
  const top = rows[0], tied = rows.filter((r) => r.points === top?.points).length > 1;
  return (
    <>
      <h2>{over ? (tied || !top ? say("A tie.", "Berabere.") : say(`${top.name} wins.`, `${top.name} kazandı.`)) : say("Who was who", "Kim kimdi")}</h2>
      <ol className={s.table} data-human-table>
        {rows.map((r) => (
          <li key={r.n} data-you={r.n === you || undefined}>
            <span>
              <b>{r.name}</b>
              <small>
                {say("was", "kılığı:")} {r.looks.map((l) => called(l.seed) ?? "?").join(say(", then ", ", sonra "))}
              </small>
              <small>
                {r.found || r.wrong ? `${say(`${r.found} right, ${r.wrong} wrong`, `${r.found} doğru, ${r.wrong} yanlış`)} · ` : ""}
                {r.caught ? say(r.caught === 1 ? "caught once" : `caught ${r.caught} times`, `${r.caught} kez yakalandı`) : say("never caught", "hiç yakalanmadı")}
              </small>
            </span>
            <span className={s.sum}>
              <b>{r.points < 0 ? `−${-r.points}` : r.points}</b>
              <small>{signed(r.round)}</small>
            </span>
          </li>
        ))}
      </ol>
      {over ? null : <p className={s.foot}>{say(`The next round in ${Math.max(0, Math.ceil(left / 1000))} s`, `Sonraki tur ${Math.max(0, Math.ceil(left / 1000))} sn sonra`)}</p>}
    </>
  );
}

function End({ rows, link, seats, host, say }: { rows: HumanRow[]; link: string; seats: number; host: boolean; say: Say }) {
  const { hidden, eye } = humanHonours(rows);
  const [sent, setSent] = useState(false);
  const site = link.replace(/^https?:\/\//, "").replace(/\/human\/.*$/, "/human");
  const share = async () => {
    const text = [
      say("Who’s human?", "Kim insan?"),
      rows.map((r) => `${r.name} ${r.points}`).join(" · "),
      hidden ? say(`${hidden.name} hid best: friends walked past ${hidden.passed} times.`, `En iyi ${hidden.name} saklandı: arkadaşları yanından ${hidden.passed} kez geçti.`) : "",
      site,
    ]
      .filter(Boolean)
      .join("\n");
    try {
      if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setSent(true);
        setTimeout(() => setSent(false), 2000);
      }
    } catch {
      // closed without sending
    }
  };
  return (
    <>
      <dl className={s.honours}>
        {hidden ? (
          <div>
            <dt>{say("Hid best", "En iyi saklanan")}</dt>
            <dd>
              <b>{hidden.name}</b> {say(`Friends walked past them ${hidden.passed === 1 ? "once" : `${hidden.passed} times`}.`, `Arkadaşları yanından ${hidden.passed} kez geçti.`)}
            </dd>
          </div>
        ) : null}
        {eye ? (
          <div>
            <dt>{say("Best eye", "En keskin göz")}</dt>
            <dd>
              <b>{eye.name}</b> {say(`${eye.found} right, ${eye.wrong} wrong.`, `${eye.found} doğru, ${eye.wrong} yanlış.`)}
            </dd>
          </div>
        ) : null}
      </dl>
      <div className={s.does}>
        <Begin say={say} again />
        <button type="button" {...press(() => void share())}>
          {sent ? say("Copied", "Kopyalandı") : say("Share the table", "Tabloyu paylaş")}
        </button>
        {host && seats < HUMAN.most ? <a href="/human#passes">{say("More of you?", "Daha kalabalık mısınız?")}</a> : null}
      </div>
    </>
  );
}
