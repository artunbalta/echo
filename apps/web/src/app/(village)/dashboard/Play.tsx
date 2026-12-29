import { useState, useEffect, useRef } from 'react';
import { Activity, ArrowRight, RotateCcw, PlayCircle, Check, LoaderCircle, Pause } from 'lucide-react';
import { type Item, type Profile, canPlay, neighbors, uid, lower } from './memory';
import { paths } from './forecast';
import { useMind, type Mind } from './useMind';
import { nextTurn, type Turn } from './scene';
import type { Speech } from './circle';
import { either } from './tongue';

const connection = {
  demo: either('Example profile · no personal village records used', 'Örnek profil · kişisel köy kaydı kullanılmıyor'),
  live: either('The village network is live', 'Köy ağı canlı'),
  saved: either('Village memory connected', 'Köy hafızası bağlı'),
  off: either('Personal village data is off', 'Kişisel köy verisi kapalı'),
  empty: either('No records in the village yet', 'Köyde henüz kayıt yok'),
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
        {either('The neural network could not be opened.', 'Sinir ağı açılamadı.')}{' '}
        <button className="subtle" onClick={refresh}>
          {either('Try again', 'Tekrar dene')}
        </button>
      </p>
    ) : (
      <small role="status">{either('Preparing the personal network…', 'Kişisel ağ hazırlanıyor…')}</small>
    );
  const m = model;
  return (
    <details className="mindInfo">
      <summary>
        <Activity />
        <span>{connection[m.connection]}</span>
        <small>
          {m.documents}{either(' records · ', ' kayıt · ')}{m.rehearsed + m.reported}{either(' choices', ' seçim')}
        </small>
      </summary>
      <p>
        {either('Village network ', 'Köy ağı ')}{m.version} · {m.moments}{either(' learned moments · ', ' öğrenilmiş an · ')}{m.ticks}{either(' observations. This rehearsal includes ', ' gözlem. Bu provaya ')}{m.rehearsed}{either(' of your own choices in the game and ', ' kendi oyun seçimin ve ')}{m.reported}{either(' of your real decisions.', ' gerçek kararın dahil.')}
      </p>
      {(m.connection === 'off' || m.connection === 'empty') && (
        <p>{either('When you allow learning in the village and play there, the records in the same browser join this memory too.', 'Köyde öğrenmeye izin verip oynadığında aynı tarayıcıdaki kayıtların bu anıya da katılır.')}</p>
      )}
      <p>{either('Records used beside the event', 'Olayın yanında kullanılan kayıtlar')}</p>
      {m.context.length ? (
        m.context.map((d) => (
          <details key={d.id}>
            <summary>{d.title}</summary>
            <p>{d.excerpt}</p>
          </details>
        ))
      ) : (
        <small>{either('No further record was found for this scene.', 'Bu sahne için ek kayıt bulunamadı.')}</small>
      )}
      {turn && (
        <>
          <p>
            {either('', 'Köydeki ')}{either(turn.axis === 'katki' ? 'How much was given:' : 'Taking a risk:', turn.axis === 'katki' ? 'katkı miktarı' : 'risk alma')}{either(' choices in the village were likened to this scene and used. ', ' seçimi bu sahneye benzetilerek kullanıldı. ')}{turn.evidence && either('A leaning in the text · ', 'Metindeki olası tercih · ') + turn.evidence}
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
          <small>{either('These are the weights the model gave the options in this round. They were not checked for being right.', 'Modelin bu turdaki seçenek ağırlıklarıdır. Doğruluk ölçümü yapılmadı.')}</small>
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
  person,
  speak,
}: {
  profile: Profile;
  scene?: string;
  sample: boolean;
  person: string;
  speak: (s?: Speech) => void;
  save: (i: Item) => boolean;
}) {
  const list = profile.items.filter(canPlay);
  const n = list.find((x) => x.id === scene) || list[0];
  const { model, refresh } = useMind(profile, n, sample);
  const [phase, set] = useState<Step>('start'),
    [turn, reveal] = useState<Turn>(),
    [history, remember] = useState<Past[]>([]);
  const [auto, delegate] = useState(false);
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
    (academic ? either('Campus', 'Kampüs') : either('Studio', 'Stüdyo'));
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
    const one = { ...t, choice, by };
    remember([...history, one]);
    // What they chose themselves is kept without being asked; what was played for them is not.
    if (!keep(one)) set('end');
  }
  // The actor runs a whole episode. It never enters the human examples, even
  // when the viewer pauses or rewinds. Only what they chose themselves is kept.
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
    set('select');
  }
  if (!n) return null;
  function keep(t: Past) {
    if (t.by !== 'Sen' || !n) return false;
    const count = profile.items.filter((x) => x.kind === 'plays' && x.links.includes(n.id)).length;
    const play: Item = {
      episode: n.id,
      axis: t.axis,
      id: 'u-' + uid(),
      src: 'Oyun',
      kind: 'plays',
      at: new Date().toISOString(),
      title: n.title.slice(0, 80) + either(' · Rehearsal ', ' · Prova ') + (count + 1),
      text: t.question + '\n' + t.lines[t.choice],
      links: ['me', n.id],
      choice: t.choice,
    };
    if (save(play)) {
      set('saved');
      return true;
    }
    return false;
  }
  return (
    <section className="gamePane">
      {phase !== 'start' && (
        <div className="gameBar">
          <small>
            {either('Round ', 'Tur ')}{Math.min(rounds, history.length + (phase === 'end' || phase === 'saved' ? 0 : 1))} / {rounds}
          </small>
          {auto &&
            (phase === 'watch' || phase === 'writing' || (phase === 'end' && history.length < rounds)) && (
              <button className="subtle" onClick={takeBack}>
                <Pause />
                {either('Take over', 'Kontrolü al')}
              </button>
            )}
          <button className="subtle end" onClick={reset}>
            <RotateCcw />
            {either('Back to the start', 'Başa sar')}
          </button>
        </div>
      )}
      <article ref={feed} className="storyText" aria-live="polite">
        <small className="warm">
          {n.src} · {person}{either(' · A possible scene', ' · Olası senaryo')}
        </small>
        {phase === 'start' && (
          <>
            <p>{(n.text || n.title).slice(0, 500)}</p>
            {n.kind === 'education' && skill && (
              <p>
                {place} · {skill.title}
              </p>
            )}
            {n.result && <p>{either('What really came of it · ', 'Gerçek sonuç · ')}{n.result}</p>}
            <div className="flexLine">
              <button className="solid" disabled={!model} onClick={() => void run(true)}>
                <PlayCircle />
                {either('Play for me', 'Benim yerime oyna')}
              </button>
              <button className="subtle" disabled={!model} onClick={() => void run(false)}>
                {either('Play myself', 'Kendim oyna')}
              </button>
            </div>
            <p>
              <small>
                {either('A rehearsal of 3 rounds. The chosen event and related records are read by the language model on this computer. Automatic choices are not written to your memory.', '3 turluk prova. Seçili olay ve ilgili kayıt parçaları bu bilgisayardaki dil modelinde işlenir. Otomatik seçimler hafızana yazılmaz.')}
              </small>
            </p>
          </>
        )}
        {history.map((t, i) => (
          <div className="round" key={i}>
            <small>
              {other} · {either('round ', '')}{i + 1}{either('', '. tur')}
            </small>
            <p>{t.question}</p>
            <strong>
              {t.by} · {t.lines[t.choice]}
            </strong>
            <p>{t.outcomes[t.choice]}</p>
            <button className="subtle" onClick={() => branch(i)}>
              {either('Play differently from here', 'Buradan farklı oyna')}
            </button>
          </div>
        ))}
        {phase === 'writing' && (
          <p role="status">
            <LoaderCircle className="spinner" />{' '}
            {history.length ? either('Bringing what follows to life…', 'Sonucun devamı canlandırılıyor…') : either('Preparing a scene from your records…', 'Kayıtlarından sahne hazırlanıyor…')}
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
            <p role="alert">{either('The local language model could not prepare the scene. This round was not played.', 'Yerel dil modeli sahneyi hazırlayamadı. Bu tur oynanmadı.')}</p>
            <button className="solid" onClick={() => void run(auto)}>
              {either('Try again', 'Tekrar dene')}
            </button>
          </>
        )}
        {latest && (phase === 'end' || phase === 'saved') && (
          <>
            <p>{either('Suggestion · ', 'Öneri · ')}{latest.tip}</p>
            {latest.by === 'Forenod' && (
              <p>
                <small>
                  {latest.exploratory
                    ? either('No clear personal leaning in this round. A round of exploring.', 'Bu turda belirgin bir kişisel eğilim yok. Keşif turu.')
                    : either('The way chosen · ', 'Seçilen yol · ') + paths[latest.choice]}{' '}
                  {latest.evidence && either('A possible clue · ', 'Olası ipucu · ') + latest.evidence}
                </small>
              </p>
            )}
            {phase === 'end' && latest.by === 'Sen' && (
              <button className="subtle" onClick={() => keep(latest)}>
                {either('Record again', 'Tekrar kaydet')}
              </button>
            )}
            {phase === 'saved' && (
              <>
                <h2>
                  <Check />
                  {either('Rehearsal recorded', 'Prova kaydedildi')}
                </h2>
                <p>{either('When you tell me what you really did, I put the two side by side.', 'Gerçekte ne yaptığını anlattığında ikisini yan yana koyarım.')}</p>
              </>
            )}
            {history.length === rounds ? (
              <button className="subtle" onClick={reset}>
                {either('Play again', 'Yeniden oyna')}
              </button>
            ) : (
              !auto && (
                <div className="flexLine">
                  <button className="subtle" disabled={!model} onClick={() => void run(false)}>
                    {either('Next round', 'Sonraki tur')}
                  </button>
                  <button className="subtle" disabled={!model} onClick={() => void run(true)}>
                    {either('Let Forenod go on', 'Forenod devam etsin')}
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
              {either('Stop the game', 'Oyunu durdur')}
            </button>
          )}
      </article>
      <MindInfo model={model} refresh={refresh} turn={phase === 'select' ? undefined : turn} />
    </section>
  );
}
