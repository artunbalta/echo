import { useState, useEffect, useRef } from 'react';
import { Activity, ArrowRight, RotateCcw, PlayCircle, Check, LoaderCircle, Pause } from 'lucide-react';
import { type Item, type Profile, canPlay, neighbors, uid, lower } from './memory';
import { paths } from './forecast';
import { useMind, type Mind } from './useMind';
import { nextTurn, type Turn } from './scene';
import type { Speech } from './circle';

const connection = {
  demo: 'Örnek profil · kişisel köy kaydı kullanılmıyor',
  live: 'Köy ağı canlı',
  saved: 'Köy hafızası bağlı',
  off: 'Kişisel köy verisi kapalı',
  empty: 'Köyde henüz kayıt yok',
};
function MindInfo({
  model,
  turn,
  refresh,
}: {
  model: Mind | null | undefined;
  turn?: Turn;
  refresh: () => void;
}) {
  if (!model)
    return model === null ? (
      <p role="alert">
        Sinir ağı açılamadı.{' '}
        <button className="subtle" onClick={refresh}>
          Tekrar dene
        </button>
      </p>
    ) : (
      <small role="status">Kişisel ağ hazırlanıyor…</small>
    );
  const m = model;
  return (
    <details className="mindInfo">
      <summary>
        <Activity />
        <span>{connection[m.connection]}</span>
        <small>
          {m.documents} kayıt · {m.rehearsed + m.reported} seçim
        </small>
      </summary>
      <p>
        Köy ağı {m.version} · {m.moments} öğrenilmiş an · {m.ticks} gözlem. Bu provaya {m.rehearsed} kendi
        oyun seçimin ve {m.reported} gerçek kararın dahil.
      </p>
      {(m.connection === 'off' || m.connection === 'empty') && (
        <p>Köyde öğrenmeye izin verip oynadığında aynı tarayıcıdaki kayıtların bu anıya da katılır.</p>
      )}
      <p>Olayın yanında kullanılan kayıtlar</p>
      {m.context.length ? (
        m.context.map((d) => (
          <details key={d.id}>
            <summary>{d.title}</summary>
            <p>{d.excerpt}</p>
          </details>
        ))
      ) : (
        <small>Bu sahne için ek kayıt bulunamadı.</small>
      )}
      {turn && (
        <>
          <p>
            Köydeki {turn.axis === 'katki' ? 'katkı miktarı' : 'risk alma'} seçimi bu sahneye benzetilerek
            kullanıldı. {turn.evidence && 'Metindeki olası tercih · ' + turn.evidence}
          </p>
          {turn.p.map((p, i) => (
            <div key={i} className="mindScore">
              <span>{paths[i]}</span>
              <i className="meter">
                <i style={{ width: p * 100 + '%' }} />
              </i>
              {Math.round(p * 100)}%
            </div>
          ))}
          <small>Modelin bu turdaki seçenek ağırlıklarıdır. Doğruluk ölçümü yapılmadı.</small>
        </>
      )}
    </details>
  );
}
type Step = 'start' | 'writing' | 'watch' | 'select' | 'end' | 'saved' | 'error';
type Past = Turn & { by: 'Sen' | 'Forenod' };
const rounds = 3;
export function Play({
  profile,
  scene,
  sample,
  save,
  report,
  person,
  speak,
}: {
  profile: Profile;
  scene?: string;
  sample: boolean;
  person: string;
  speak: (s?: Speech) => void;
  save: (i: Item) => boolean;
  report: (i: Item) => void;
}) {
  const list = profile.items.filter(canPlay);
  const n = list.find((x) => x.id === scene) || list[0];
  const { model, refresh } = useMind(profile, n, sample);
  const [phase, set] = useState<Step>('start'),
    [turn, reveal] = useState<Turn>(),
    [history, remember] = useState<Past[]>([]);
  const [plan, edit] = useState(''),
    [saved, last] = useState<Item>(),
    [auto, delegate] = useState(false);
  const feed = useRef<HTMLElement>(null);
  useEffect(() => {
    if (phase !== 'start')
      feed.current?.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [phase, history.length]);
  const job = useRef<AbortController | null>(null);
  const near = n ? neighbors(profile, n).filter((x) => x.id !== 'me') : [];
  const first = (kind: Item['kind']) => profile.items.find((i) => i.kind === kind);
  const education = first('education'),
    career = first('career'),
    skill = first('skills');
  const location = near.find((x) => x.kind === 'places')?.title;
  const context = lower([n?.title, n?.text, location].join(' '));
  const academic =
    n?.kind === 'education' ||
    /bilkent|kampüs|okul|ders|üniversite|öğrenci|sınav|jüri|university|proje sunumu/.test(context);
  const place =
    location ||
    (n?.kind === 'education'
      ? n.title
      : n?.kind === 'career'
        ? n.title.split(' · ')[0]
        : academic
          ? education?.title
          : career?.title.split(' · ')[0]) ||
    (academic ? 'Kampüs' : 'Stüdyo');
  const other = person.split(' ')[0];
  const latest = history.at(-1);
  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => {
    let timer: number | undefined;
    if ((phase === 'select' || phase === 'watch') && turn) {
      speak({ by: 'friend', line: turn.question });
      if (phase === 'watch')
        timer = window.setTimeout(() => speak({ by: 'me', line: turn.lines[turn.choice] }), 2000);
    } else if (phase === 'end' && latest) speak({ by: 'friend', line: latest.outcomes[latest.choice] });
    else speak();
    return () => {
      clearTimeout(timer);
      speak();
    };
  }, [speak, phase, turn, latest]);
  function reset() {
    job.current?.abort();
    reveal(undefined);
    remember([]);
    set('start');
    edit('');
    last(undefined);
    delegate(false);
  }
  useEffect(() => {
    reset();
  }, [n?.id]);
  async function run(byAgent: boolean, previous = history) {
    if (!model || !n) return;
    job.current?.abort();
    const controller = (job.current = new AbortController());
    delegate(byAgent);
    set('writing');
    reveal(undefined);
    edit('');
    last(undefined);
    try {
      const t = await nextTurn(model, n, profile.name, other, place, previous, controller.signal);
      if (controller.signal.aborted) return;
      reveal(t);
      set(byAgent ? 'watch' : 'select');
    } catch {
      if (!controller.signal.aborted) set('error');
    }
  }
  function choose(t: Turn, choice: number, by: Past['by']) {
    remember([...history, { ...t, choice, by }]);
    set('end');
  }
  // The actor runs a whole episode. It never enters the human examples, even
  // when the viewer pauses or rewinds. Only an explicit manual save calls save().
  useEffect(() => {
    if (!auto || !turn) return;
    let timer: number | undefined;
    if (phase === 'watch') timer = window.setTimeout(() => choose(turn, turn.choice, 'Forenod'), 4800);
    else if (phase === 'end' && history.length < rounds)
      timer = window.setTimeout(() => void run(true), 3600);
    return () => clearTimeout(timer);
  }, [auto, phase, turn, history, model]);
  function takeBack() {
    delegate(false);
    if (phase === 'watch') set('select');
    if (phase === 'writing') {
      job.current?.abort();
      reveal(latest);
      set(latest ? 'end' : 'start');
    }
  }
  function branch(i: number) {
    job.current?.abort();
    delegate(false);
    reveal(history[i]);
    remember(history.slice(0, i));
    edit('');
    last(undefined);
    set('select');
  }
  if (!n) return null;
  function keep(t: Past) {
    if (t.by !== 'Sen' || !n) return;
    const count = profile.items.filter((x) => x.kind === 'plays' && x.links.includes(n.id)).length;
    const play: Item = {
      episode: n.id,
      axis: t.axis,
      id: 'u-' + uid(),
      src: 'Oyun',
      kind: 'plays',
      at: new Date().toISOString(),
      title: n.title.slice(0, 80) + ' · Prova ' + (count + 1),
      text: t.question + '\n' + t.lines[t.choice] + (plan ? '\nPlanım — ' + plan : ''),
      links: ['me', n.id],
      choice: t.choice,
    };
    if (save(play)) {
      last(play);
      set('saved');
    }
  }
  return (
    <section className="gamePane">
      {phase !== 'start' && (
        <div className="gameBar">
          <small>
            Tur {Math.min(rounds, history.length + (phase === 'end' || phase === 'saved' ? 0 : 1))} / {rounds}
          </small>
          {auto &&
            (phase === 'watch' || phase === 'writing' || (phase === 'end' && history.length < rounds)) && (
              <button className="subtle" onClick={takeBack}>
                <Pause />
                Kontrolü al
              </button>
            )}
          <button className="subtle end" onClick={reset}>
            <RotateCcw />
            Başa sar
          </button>
        </div>
      )}
      <article ref={feed} className="storyText" aria-live="polite">
        <small className="warm">
          {n.src} · {person} · Olası senaryo
        </small>
        {phase === 'start' && (
          <>
            <p>{(n.text || n.title).slice(0, 500)}</p>
            {n.kind === 'education' && skill && (
              <p>
                {place} · {skill.title}
              </p>
            )}
            {n.result && <p>Gerçek sonuç · {n.result}</p>}
            <div className="flexLine">
              <button className="solid" disabled={!model} onClick={() => void run(true)}>
                <PlayCircle />
                Benim yerime oyna
              </button>
              <button className="subtle" disabled={!model} onClick={() => void run(false)}>
                Kendim oyna
              </button>
            </div>
            <p>
              <small>
                3 turluk prova. Seçili olay ve ilgili kayıt parçaları bu bilgisayardaki dil modelinde işlenir.
                Otomatik seçimler hafızana yazılmaz.
              </small>
            </p>
          </>
        )}
        {history.map((t, i) => (
          <div className="round" key={i}>
            <small>
              {other} · {i + 1}. tur
            </small>
            <p>{t.question}</p>
            <strong>
              {t.by} · {t.lines[t.choice]}
            </strong>
            <p>{t.outcomes[t.choice]}</p>
            <button className="subtle" onClick={() => branch(i)}>
              Buradan farklı oyna
            </button>
          </div>
        ))}
        {phase === 'writing' && (
          <p role="status">
            <LoaderCircle className="spinner" />{' '}
            {history.length ? 'Sonucun devamı canlandırılıyor…' : 'Kayıtlarından sahne hazırlanıyor…'}
          </p>
        )}
        {phase === 'watch' && turn && (
          <>
            <h2>{turn.question}</h2>
            <p>Forenod · {turn.lines[turn.choice]}</p>
          </>
        )}
        {phase === 'select' && turn && (
          <>
            <h2>{turn.question}</h2>
            {turn.lines.map((s, i) => (
              <button className="rowItem" key={i} onClick={() => choose(turn, i, 'Sen')}>
                {s}
                <ArrowRight className="end" />
              </button>
            ))}
          </>
        )}
        {phase === 'error' && (
          <>
            <p role="alert">Yerel dil modeli sahneyi hazırlayamadı. Bu tur oynanmadı.</p>
            <button className="solid" onClick={() => void run(auto)}>
              Tekrar dene
            </button>
          </>
        )}
        {latest && (phase === 'end' || phase === 'saved') && (
          <>
            <p>Öneri · {latest.tip}</p>
            {latest.by === 'Forenod' && (
              <p>
                <small>
                  {latest.exploratory
                    ? 'Bu turda belirgin bir kişisel eğilim yok. Keşif turu.'
                    : 'Seçilen yol · ' + paths[latest.choice]}{' '}
                  {latest.evidence && 'Olası ipucu · ' + latest.evidence}
                </small>
              </p>
            )}
            {phase === 'end' && latest.by === 'Sen' && (
              <>
                <label>
                  Gerçekte ne yapmayı düşünüyorsun?
                  <input
                    maxLength={520}
                    value={plan}
                    placeholder="İsteğe bağlı"
                    onChange={(e) => edit(e.target.value)}
                  />
                </label>
                <button className="solid" onClick={() => keep(latest)}>
                  Seçimi hafızaya ekle
                </button>
              </>
            )}
            {phase === 'saved' && (
              <>
                <h2>
                  <Check />
                  Prova kaydedildi
                </h2>
                {saved && profile.items.some((x) => x.id === saved.id) && (
                  <button className="subtle" onClick={() => report(saved)}>
                    Gerçek sonucu ekle
                  </button>
                )}
              </>
            )}
            {history.length === rounds ? (
              <button className="subtle" onClick={reset}>
                Yeniden oyna
              </button>
            ) : (
              !auto && (
                <div className="flexLine">
                  <button className="subtle" disabled={!model} onClick={() => void run(false)}>
                    Sonraki tur
                  </button>
                  <button className="subtle" disabled={!model} onClick={() => void run(true)}>
                    Forenod devam etsin
                  </button>
                </div>
              )
            )}
          </>
        )}
        {auto &&
          (phase === 'watch' || phase === 'writing' || (phase === 'end' && history.length < rounds)) &&
          history.length > 0 && (
            <button className="subtle" onClick={takeBack}>
              Oyunu durdur
            </button>
          )}
      </article>
      <MindInfo model={model} refresh={refresh} turn={phase === 'select' ? undefined : turn} />
    </section>
  );
}
