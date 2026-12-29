import { Live, Net, gameMoment, chances, fnv, rng, type Weights } from '@echo/brain';
import { choseGame, weighGame, type Weighed } from '@/lib/brain/games';
import { type Profile, type Item, canPlay, lower } from './memory';
import { either } from './tongue';

export const paths = [either('Take it on', 'Üstlen'), either('Hand it over or put it off', 'Devret veya ertele'), either('Try it together', 'Birlikte dene')];
export type Axis = 'katki' | 'risk';
export const axes: Axis[] = ['katki', 'risk'];
// The village sees *amount committed* or *risk taken*. These are analogies, not a
// claim that a fishing bet predicts what someone will say at work.
export const questions = {
  katki: gameMoment('hungry-stranger', ['give-all', 'give-one', 'give-two']),
  risk: gameMoment('tide-fisher', ['bet-long', 'bet-safe', 'bet-even']),
};
export type Readout = { scores: number[]; village: number[]; general: number[] };
export type Forecast = {
  voices: Record<Axis, Readout>;
  version: string;
  ticks: number;
  moments: number;
  reported: number;
  rehearsed: number;
  documents: number;
  context: { id: string; title: string; kind: Item['kind']; excerpt: string }[];
};
export type Signals = Partial<Record<Axis, Weighed | null>>;
function odds(weighed: Weighed, axis: Axis) {
  const p = chances(weighed.rate, weighed.total);
  return questions[axis].acts.map((a) => Math.log(Math.max(1e-7, p[weighed.acts.indexOf(a)] ?? 0)));
}
const diff = (a: number[], b: number[]) => a.map((v, i) => v - b[i]);
const dot = (x: Float32Array, y: Float32Array) => x.reduce((s, v, i) => s + v * y[i], 0);
function normalize(x: Float32Array) {
  const scale = Math.sqrt(dot(x, x)) || 1;
  return x.map((v) => v / scale);
}
function softmax(logits: number[]) {
  const m = Math.max(...logits),
    exp = logits.map((x) => Math.exp(x - m));
  const sum = exp.reduce((a, b) => a + b, 0);
  return exp.map((x) => x / sum);
}

// Titles, the complete approved text and the graph are features. Only an actual
// answer supplies a target. Never index generated dialogue as the person's words.
const width = 256;
function vector(strings: string[]) {
  const x = new Float32Array(width);
  for (const s of strings) {
    const h = fnv(s);
    x[h % width] += h >>> 31 ? 1 : -1;
  }
  return normalize(x);
}
function words(text: string) {
  return (
    lower(text)
      .match(/[\p{L}\d]{3,}/gu)
      ?.flatMap((w) => (w.length >= 6 ? [w, w.slice(0, 5)] : [w])) ?? []
  );
}
function makeIndex(profile: Profile) {
  const docs = profile.items.filter((n) => n.kind !== 'plays' && n.src !== 'Oyun');
  const vectors = new Map(
    docs.map((n) => [
      n.id,
      vector([...words(n.title), ...words(n.title), ...words(n.text + ' ' + (n.result || ''))]),
    ]),
  );
  const index = new Map(docs.map((n) => [n.id, n]));
  const corpus = new Float32Array(width);
  for (const x of vectors.values()) x.forEach((v, i) => (corpus[i] += v));
  const mean = normalize(corpus);
  function features(n: Item) {
    const x = vectors.get(n.id) ?? vector(words(n.title)),
      out = new Float32Array(width * 2);
    const linked = n.links.filter((id) => index.has(id));
    const tags = vector([
      'scene/' + n.id,
      'scene/' + n.id,
      'kind/' + n.kind,
      ...linked.map((id) => 'link/' + id),
    ]);
    for (let j = 0; j < width; j++) {
      out[j] = x[j] + 0.18 * mean[j];
      out[j + width] = tags[j];
    }
    for (const id of linked) vectors.get(id)!.forEach((v, j) => (out[j] += (0.5 * v) / linked.length));
    return normalize(out);
  }
  function context(n: Item) {
    const q = vectors.get(n.id)!;
    const terms = new Set(words(n.title + ' ' + n.text));
    const matches = docs
      .filter((d) => d.id !== n.id)
      .map((d) => {
        const linked = n.links.includes(d.id) || d.links.includes(n.id);
        const sim = words(d.title + ' ' + d.text).some((term) => terms.has(term))
          ? Math.max(0.08, dot(q, vectors.get(d.id)!))
          : 0;
        return {
          d,
          score:
            sim +
            Number(linked) +
            Number(
              d.kind === 'goals' || d.kind === 'skills' || d.kind === 'career' || d.kind === 'education',
            ) *
              0.1,
        };
      })
      .sort((a, b) => b.score - a.score);
    // Keep room for personal background even if an event has many attendees.
    const relevant = matches.filter((m) => m.score > 0.06).slice(0, 5);
    const background = matches
      .filter(
        (m) =>
          !relevant.includes(m) &&
          m.d.id.startsWith('u-') &&
          ['goals', 'career', 'education', 'skills', 'journal', 'decisions', 'notes'].includes(m.d.kind),
      )
      .slice(0, 3);
    return [...relevant, ...background].map(({ d }) => {
      const sentences = (d.text + ' ' + (d.result || '')).match(/[^.!?\n]{1,250}[.!?]?/gu) || [];
      let excerpt = sentences[0] || '',
        best = 0;
      for (const s of sentences) {
        const sim = dot(q, vector(words(s)));
        if (sim > best) {
          best = sim;
          excerpt = s;
        }
      }
      return { id: d.id, kind: d.kind, title: d.title.slice(0, 80), excerpt: excerpt.trim().slice(0, 210) };
    });
  }
  return { docs, index, features, context };
}

// A small personal classifier on top of Live's logits. Refit in chronological
// order from the current records so a deleted/corrected decision is reversible.
// No global training state, no network request and no synthetic observations.
class ContextHead {
  private random = rng(403);
  private hidden = Array.from({ length: 24 }, () =>
    Float32Array.from({ length: width * 2 }, () => this.random() - 0.5),
  );
  private out = paths.map(() => new Float32Array(this.hidden.length));
  private encode(x: Float32Array) {
    return Float32Array.from(this.hidden, (row) => Math.tanh(dot(x, row)));
  }
  scores(x: Float32Array, prior: number[]) {
    const h = this.encode(x);
    return this.out.map((w, i) => prior[i] + dot(w, h));
  }
  update(x: Float32Array, prior: number[], y: number, actual: boolean) {
    const h = this.encode(x),
      probs = softmax(this.out.map((w, i) => prior[i] + dot(w, h)));
    const errors = probs.map((p, i) => (Number(i === y) - p) * (actual ? 0.34 : 0.16));
    const grad = h.map((v, j) => (1 - v * v) * errors.reduce((s, e, i) => s + e * this.out[i][j], 0));
    this.out.forEach((w, i) => h.forEach((v, j) => (w[j] = 0.999 * w[j] + errors[i] * v)));
    this.hidden.forEach((w, i) => {
      if (grad[i]) for (let j = 0; j < w.length; j++) w[j] += grad[i] * x[j];
    });
  }
}

export function forecast(
  profile: Profile,
  scene: Item,
  weights: Weights,
  saved?: ArrayBuffer,
  signals: Signals = {},
): Forecast {
  const net = new Net(weights);
  // The saved point is only read. Training a temporary fork prevents rehearsals
  // from polluting the raw movement record or being counted twice on reload.
  const fork = new Live({ weights: net, saved, rand: rng(fnv(scene.id)) }),
    shared = new Live({ weights: net, learns: false });
  const initial = { ticks: fork.point.seen, moments: fork.point.n };
  const read = (live: Live, a: Axis) => odds(weighGame(live, questions[a].text)!, a);
  const start = (a: Axis) => {
    const base = read(fork, a);
    const village = diff(signals[a] ? odds(signals[a]!, a) : base, read(shared, a));
    return { base, village };
  };
  const prior = { katki: start('katki'), risk: start('risk') };
  function logits(a: Axis) {
    const learned = diff(read(fork, a), prior[a].base);
    return learned.map((delta, i) => delta + prior[a].village[i]);
  }
  const db = makeIndex(profile),
    head = new ContextHead();
  let reported = 0,
    rehearsed = 0;
  const labels = profile.items
    .filter((n) => n.actualChoice !== undefined || (n.kind === 'plays' && n.choice !== undefined))
    .reverse()
    .sort((a, b) => a.at.localeCompare(b.at));
  for (const play of labels) {
    const choice = play.actualChoice ?? play.choice!;
    if (!paths[choice]) continue;
    const origin =
      play.kind !== 'plays'
        ? play
        : play.episode
          ? db.index.get(play.episode)
          : play.links.map((id) => db.index.get(id)).find((n) => n && canPlay(n));
    if (!origin) continue;
    const a = play.axis ?? 'katki',
      q = questions[a];
    const actual = play.actualChoice !== undefined;
    head.update(db.features(origin), logits(a), choice, actual);
    if (choseGame(fork, q.text, q.acts[choice], 0)) {
      if (actual) reported++;
      else rehearsed++;
    }
  }
  const x = db.features(scene);
  const voice = (a: Axis) => ({
    scores: head.scores(x, logits(a)),
    village: prior[a].village,
    general: read(shared, a),
  });
  return {
    voices: { katki: voice('katki'), risk: voice('risk') },
    ...initial,
    version: net.version,
    reported,
    rehearsed,
    documents: db.docs.length,
    context: db.context(scene),
  };
}

export function decide(f: Forecast, axis: Axis, hint?: number) {
  const logits = f.voices[axis].scores.map((score, i) => score + (hint === i ? 0.65 : 0));
  const exploratory = Math.max(...logits) - Math.min(...logits) < 1e-6;
  const p = softmax(exploratory ? f.voices[axis].general : logits);
  // With no personal signal the runner explicitly labels this an exploration.
  return { choice: p.indexOf(Math.max(...p)), p, exploratory };
}
