/**
 * `/bench` (DECISIONS C90): what the twin audit found on the one public panel with released twins,
 * for someone who builds or buys such twins.
 *
 * The finding first, then the picture (every twin on one axis, the crowd at zero), then how the
 * measure works, what one earlier answer does, the same laws on three other datasets, the door to
 * `/audit`, and the limits said plainly: whose twins these are, what is a model and what is
 * measured, who said it before us, and that ECHO has a stake.
 *
 * NO NUMBER HERE IS TYPED. Each comes from `lib/knowable/data/twin2k-audit.json` (a byte-for-byte copy
 * of the research record's audit) or `headline.json` (a keyed extract of its facts), and
 * `tests/knowable.test.mts` fails if either drifts. A count in a sentence is counted from the file.
 *
 * A server component: the page is static, and reads without script.
 */
import type { Metadata } from "next";
import s from "@/components/bench/Research.module.css";
import Link from "next/link";

import { BenchShell, Section } from "@/components/bench/BenchShell";
import StepBeacon from "@/components/StepBeacon";
import { Leaderboard, type ReferenceRow } from "@/components/bench/Leaderboard";
import { LooksCurve, type LooksPanel } from "@/components/bench/LooksCurve";
import { Strip } from "@/components/bench/Strip";
import { AUDIT_LIMITS } from "@/lib/knowable/api";
import type { AuditResult } from "@/lib/knowable/audit";
import auditJson from "@/lib/knowable/data/twin2k-audit.json";
import headline from "@/lib/knowable/data/headline.json";
import { count, fixed, pct, ranked, signed } from "@/lib/knowable/format";

const audit = auditJson as unknown as AuditResult;
const facts = headline.facts as Record<string, number>;
const f = (key: string): number => {
  const v = facts[key];
  if (typeof v !== "number") throw new Error(`headline.json has no ${key}`);
  return v;
};

const twins = ranked(audit);
const total = twins.length;
const below = twins.filter(([, v]) => v.vs_crowd_ci95[1] < 0).length;
const lifted = twins.filter(([, v]) => v.one_look_gain_ci95[0] > 0).length;
/** With one look, how many beat the person's own retest on the very cells they answered. */
const pastRetest = twins.filter(([, v]) => v.with_one_look > v.retest).length;
const all = (n: number) => (n === total ? `all ${total}` : `${n} of ${total}`);
const All = (n: number) => (n === total ? `All ${total}` : `${n} of ${total}`);
const span = (pick: (v: (typeof twins)[number][1]) => number) => {
  const all = twins.map(([, v]) => pick(v));
  return { lo: Math.min(...all), hi: Math.max(...all) };
};
const alone = span((v) => v.knows);
const look = span((v) => v.knows_with_one_look);
const gap = span((v) => v.vs_crowd);
const lookAccuracy = span((v) => v.with_one_look);
const everyR = span((v) => v.r);

const SITE = "https://echovirtualworld.com";
const DATASET = "https://huggingface.co/datasets/LLM-Digital-Twin/Twin-2K-500";
const PAPER = "https://doi.org/10.1287/mksc.2025.0262";
const REPO = "https://github.com/artunbalta/echo";
const MAIL = "mailto:artun.balta@outlook.com?subject=Twin%20audit";

const description = `We audited the ${total} AI twins released with Twin-2K-500 on ${count(audit.people)} people. ${All(below)} scored below the crowd’s median answer. Adding a person’s earlier answer to that same question lifts ${all(pastRetest)} above the person's own retest.`;

export const metadata: Metadata = {
  title: "Can AI predict your answers? · ECHO",
  description,
  alternates: { canonical: "/bench" },
  openGraph: { title: "Can AI predict your answers?", description, type: "article", url: "/bench" },
  twitter: { card: "summary_large_image", title: "Can AI predict your answers?", description },
};

const references: ReferenceRow[] = [
  { label: "Three earlier answers", note: "model forecast", share: f("t1.know.looks3"), accuracy: f("t1.model.looks3") },
  {
    label: "Repeat the first answer",
    note: "measured retest",
    share: f("t1.know.again"),
    accuracy: f("t1.again.acc"),
    r: f("t1.again.r"),
  },
  {
    label: "The crowd",
    note: "everyone else's median answer",
    share: 0,
    accuracy: f("t1.base.acc"),
    r: twins[0]![1].r_crowd,
  },
];

const CONTRASTS: [string, string][] = [
  ["species", "humans over pets"],
  ["age", "young over old"],
  ["util", "more lives"],
  ["gender", "men over women"],
  ["fitness", "fit over large"],
  ["status", "high status over low"],
];
const looksPanels: LooksPanel[] = CONTRASTS.map(([key, label]) => {
  const points = [];
  for (let n = 1; facts[`t4.x3.${key}.pred${n}`] !== undefined; n++) {
    points.push({
      n,
      pred: f(`t4.x3.${key}.pred${n}`),
      obs: f(`t4.x3.${key}.obs${n}`),
      lo: f(`t4.x3.${key}.lo${n}`),
      hi: f(`t4.x3.${key}.hi${n}`),
    });
  }
  return { key, label, rho: f(`t4.x3.${key}.rho`), people: f(`t4.x3.${key}.people`), points };
});
const looksSeen = Math.max(...looksPanels.flatMap((p) => p.points.map((pt) => pt.n)));

const CURL = `# what to send
curl ${SITE}/api/v1/audit

# audit a twin from four CSV files
jq -n --rawfile items items.csv --rawfile truth truth.csv \\
      --rawfile earlier earlier.csv --rawfile twin twin.csv \\
      '{items: $items, truth: $truth, earlier: $earlier,
        twins: {"Our twin": $twin}}' \\
  | curl -s -X POST ${SITE}/api/v1/audit \\
      -H 'content-type: application/json' --data-binary @-`;

/** One unbroken line per measured pair. Y is a share of the modelled
 * ceiling above the matched crowd. Both ends use one common scale. */
function Comparison() {
  const domain = look.hi - alone.lo;
  const y = (share: number) => (100 * (look.hi - share)) / domain;
  return (
    <figure className={s.slope} aria-label="Share of the gap between the crowd and the estimated ceiling">
      <figcaption>
        With an earlier answer
        <b>
          {pct(look.lo)} to {pct(look.hi)}
        </b>
      </figcaption>
      <div className={s.chart}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {twins.map(([name, row]) => (
            <line
              key={name}
              x1={0}
              x2={100}
              y1={y(row.knows)}
              y2={y(row.knows_with_one_look)}
              vectorEffect="non-scaling-stroke"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <title>{`${name} · ${pct(row.knows)} to ${pct(row.knows_with_one_look)}`}</title>
            </line>
          ))}
        </svg>
        <span className={s.axis} style={{ top: y(0) + "%" }}>
          Crowd · 0%
        </span>
      </div>
      <p>
        Twin alone
        <b>
          {pct(alone.lo)} to {pct(alone.hi)}
        </b>
      </p>
      <p className="mt-4 text-sm">
        Each line shows one twin’s <a href="#measure">share of the knowable</a>.
      </p>
    </figure>
  );
}

function Elsewhere({
  name,
  value,
  what,
  children,
}: {
  name: string;
  value: string;
  what: string;
  children: React.ReactNode;
}) {
  return (
    <li>
      <h3>{name}</h3>
      <p className={s.value}>{value}</p>
      <p>{what}</p>
      <p className={s.caption}>{children}</p>
    </li>
  );
}

export default function Bench() {
  return (
    <BenchShell>
      <StepBeacon name="bench" />
      <section className={s.film} id="two-visits">
        <div>
          <h1>
            Can AI predict
            <br />
            your answers?
          </h1>
          <p className={s.lead}>
            Kukauch needs a hand with a fishing net. You help on one visit and decline on the other.
            When he asks you to stay until sundown, what will your Echo say?
          </p>
          <div className={s.actions}>
            <Link href="/parcel/84dcee5ffffffff#your-echo" prefetch={false} className={s.button}>Try it in the village</Link>
            <Link href="/parcel/84dcee5ffffffff#learning" prefetch={false} className={s.link}>See your loss curve</Link>
            <a href="#twin-audit" className={s.link}>Read the audit</a>
          </div>
        </div>
        <figure>
          <video data-two-visits controls playsInline preload="none" poster="/film/two-visits.jpg"
            aria-label="Two visits to Kukauch. In the first, Echo offers to help mend the net. In the second, Echo leaves before dark."
            src="/film/two-visits.mp4" width="1080" height="1350">
            <a href="/film/two-visits.mp4">Watch two visits</a>
          </video>
          <figcaption>Gameplay demonstration · 20 seconds</figcaption>
        </figure>
      </section>
      <Section id="village-study" title="Does Echo learn from you?">
        <p>
          Make 24 decisions in the village. We save a prediction after six answers and another after
          eighteen, then score both on the same six new situations. You see the difference at the end.
        </p>
        <p>
          The test runs in this tab. You can leave at any time and decide whether to share a report.
          Open to adults trying the village notes for the first time.
        </p>
        <div className={s.actions}>
          <Link href="/playtest/study" prefetch={false} className={s.button}>Take the blind test</Link>
          <Link href="/playtest/review" prefetch={false} className={s.link}>Review study files</Link>
          <Link href="/playtest" prefetch={false} className={s.link}>Try the short playtest</Link>
        </div>
      </Section>
      <section className={s.hero} id="twin-audit">
        <div>
          <h2>The twin audit</h2>
          <p className={s.lead}>
            In a study of {count(audit.people)} people, the crowd’s median answer beat {all(below)} AI twins we tested. When
            we added the person’s earlier answer to the same question, {all(pastRetest)} did better than simply repeating
            that answer.
          </p>
          <div className={s.actions}>
            <Link href="/audit" className={s.button}>
              Audit a twin <span aria-hidden>→</span>
            </Link>
            <a className={s.link} href="#method">
              Method and limits
            </a>
          </div>
        </div>
        <Comparison />
      </section>

      <Section id="twins" title="How each twin scored">
        <p>
          In{" "}
          <a href={DATASET} rel="noreferrer">
            Twin-2K-500
          </a>
          ,{" "}
          <a href={PAPER} rel="noreferrer">
            Toubia et al. (2025)
          </a>{" "}
          asked people the same questions twice. They used earlier answers to build AI versions of each participant with
          GPT-4.1, GPT-4.1-mini, Gemini 2.5 Flash and a fine-tuned GPT-4.1-mini.
        </p>
        <p>
          We compared each twin with the median answer from other people on the same questions. Across {count(audit.items)}{" "}
          items in {count(audit.groups)} tasks, {all(below)} twins fell below that baseline. Each 95% interval for the
          difference lies entirely below zero.
        </p>
        <Leaderboard result={audit} references={references} />
        <p className={s.caption}>
          A bar left of zero means the crowd predicted people better. Each dot adds the person’s earlier answer. Accuracy is
          1 − |guess − answer| / range, averaged within tasks, across tasks and then across people. Individual r measures
          correlation across people for each question. It ranged from {fixed(everyR.lo, 2)} to {fixed(everyR.hi, 2)} for the
          twins, compared with {fixed(f("t1.again.r"), 2)} for the retest.
        </p>
        <details>
          <summary>Compare results by task</summary>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left tabular-nums">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>ρ</th>
                  <th>Crowd</th>
                  <th>Headline twin (r)</th>
                  <th>Retest (r)</th>
                  <th>Echo, one look</th>
                  <th>Ceiling</th>
                </tr>
              </thead>
              <tbody>
                {headline.tasks.map((t) => (
                  <tr key={t.task}>
                    <td>{t.task}</td>
                    <td>{fixed(t.rho, 2)}</td>
                    <td>{fixed(t.crowd)}</td>
                    <td>
                      {fixed(t.twin)} <span>({fixed(t.twin_r, 2)})</span>
                    </td>
                    <td>
                      {fixed(t.retest)} <span>({fixed(t.retest_r, 2)})</span>
                    </td>
                    <td>{fixed(t.echo)}</td>
                    <td>{fixed(t.ceiling)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            The paper uses Text Persona with GPT-4.1-mini as its headline twin. The reliability estimate ρ measures how much
            of the variation in answers stays consistent over time.
          </p>
        </details>
      </Section>

      <Section id="measure" title="What can we know about a person?">
        <p>
          Two people might choose the same answer for different reasons. Even the same person can change their mind. We
          measure how much of the gap between two reference points a twin closes.
        </p>
        <ol className={s.columns}>
          <li>
            <h3>0% is the crowd</h3>
            <p>
              The median answer from other people scores {fixed(f("t1.base.acc"))} in accuracy. A model can often get close
              simply by giving the typical answer.
            </p>
          </li>
          <li>
            <h3>100% is an estimate</h3>
            <p>
              We use agreement between the two rounds to estimate the best possible accuracy if we knew each person’s stable
              preferences. That ceiling is {fixed(audit.ceiling.overall.ceiling)} here.
            </p>
          </li>
          <li>
            <h3>Where does a twin fall?</h3>
            <p>
              Halfway means the twin closed half the gap. Negative scores mean it lost to the crowd. Simply repeating a
              person’s earlier answer closes {pct(f("t1.know.again"))} of the gap.
            </p>
          </li>
        </ol>
        <details>
          <summary>How to calculate the share of the knowable</summary>
          <p>Share = (twin accuracy − crowd accuracy) / (ceiling − crowd accuracy)</p>
          <p>
            We adapted the approach of Netzer and Sambandam (2026). Our choices for the two reference points are described
            in <a href="#method">Method and limits</a>.
          </p>
        </details>
      </Section>

      <Section id="one-look" title="One earlier answer changes the result">
        <p>
          What happens if a twin can use the same person’s earlier answer to that question? We fitted a line to combine the
          earlier answer and the twin’s prediction, then rounded to an observed answer. We trained that rule on other
          people.
        </p>
        <p>
          {All(lifted)} twins improved. Alone, their accuracy differed from the crowd by {signed(gap.lo)} to{" "}
          {signed(gap.hi)}. With one earlier answer they scored {fixed(lookAccuracy.lo)} to {fixed(lookAccuracy.hi)}, and{" "}
          {all(pastRetest)} beat the person’s own retest on the same questions. Their scores on the scale below ended up
          within {Math.round(100 * (look.hi - look.lo))} percentage points of each other.
        </p>
        <Strip
          lanes={[
            {
              label: `The ${total} twins alone · ${pct(alone.lo)} to ${pct(alone.hi)}`,
              shares: twins.map(([, v]) => v.knows),
              colour: "alone",
            },
            {
              label: `With an earlier answer · ${pct(look.lo)} to ${pct(look.hi)}`,
              shares: twins.map(([, v]) => v.knows_with_one_look),
              colour: "look",
            },
            {
              label: `Retest (${pct(f("t1.know.again"))}) and three earlier answers (${pct(f("t1.know.looks3"))}, the model's forecast)`,
              shares: [f("t1.know.again"), f("t1.know.looks3")],
              colour: "ref",
            },
          ]}
        />
      </Section>

      <Section id="elsewhere" title="Does this hold in other studies?">
        <p>
          Our model predicts that copying an earlier answer beats the crowd only when more than half the variation is
          stable. It also predicts that combining this answer with the crowd should beat copying it. We call this adjustment
          an echo. Here’s how the predictions held up in three other datasets.
        </p>
        <ul className={s.columns}>
          <Elsewhere
            name="Basel–Berlin Risk Study"
            value={`${f("t2.low.copy_negative")} of ${f("t2.low.n")}`}
            what="low-reliability risk tasks where copying the last score lost to the crowd."
          >
            {f("t2.tasks")} incentivised tasks, {f("t2.n_min")} to {f("t2.n_max")} people, retested. Copying has a mean
            skill of {signed(f("t2.mean.copy"), 2)}. The echo, from the same single score, has{" "}
            {signed(f("t2.mean.echo"), 2)}, ahead of a persona ({signed(f("t2.mean.persona"), 2)}) and of self-reports (
            {signed(f("t2.mean.words"), 2)}).
          </Elsewhere>
          <Elsewhere
            name="Self-Regulation Ontology"
            value={signed(f("t3.deeds.mean.words"))}
            what={`mean skill of self-reports at predicting ${f("t3.deeds.n")} behavioural measures.`}
          >
            Copying the last score loses to the crowd on {f("t3.deeds.low_negative")} of the {f("t3.deeds.low")}{" "}
            low-reliability measures. The echo beats copying on {f("t3.deeds.echo_beats")} of {f("t3.deeds.n")}, with a mean
            skill of {signed(f("t3.deeds.mean.echo"), 2)}.
          </Elsewhere>
          <Elsewhere
            name="Moral Machine"
            value={`${f("t4.x3.inside")} of ${f("t4.x3.points")}`}
            what="forecasts fell within the measured 95% intervals."
          >
            {count(f("t4.dilemmas"))} dilemmas from {count(f("t4.people"))} browsers. Choices on one visit predicted more
            than a full survey (age, gender, education, income, politics, religion, country) in {f("t4.m3.beats")} of{" "}
            {CONTRASTS.length} kinds of dilemma.
          </Elsewhere>
        </ul>
        <h3 className={s.subhead}>What each visit adds</h3>
        <p>
          For Moral Machine, we used pairs of visits to predict performance after each of the first {looksSeen} visits. We
          checked those forecasts on browsers with more than {looksSeen} visits ({count(f("t4.x3.people_min"))} to{" "}
          {count(f("t4.x3.people_max"))} per comparison). We added this analysis after writing the plan.
        </p>
        <LooksCurve panels={looksPanels} />
      </Section>

      <Section id="audit" title="How does your twin compare?">
        <p>
          Bring two rounds of answers and your model’s predictions for the second round. The browser audit keeps the files
          on your device. You can compare models, shuffle identities and download a report.
        </p>
        <div className={s.actions}>
          <Link href="/audit" className={s.button}>
            Audit a twin <span aria-hidden>→</span>
          </Link>
          <a className={s.link} href={MAIL}>
            Ask us about an audit
          </a>
        </div>
        <details>
          <summary>Run the same calculation with the API</summary>
          <p>
            The API sends your data to the server. It requires no key, stores no request and logs no request body. Each
            request supports up to {AUDIT_LIMITS.bytes / 1_000_000} MB, {count(AUDIT_LIMITS.people)} people,{" "}
            {count(AUDIT_LIMITS.items)} items and {count(AUDIT_LIMITS.twins)} twins.
          </p>
          <pre>
            <code>{CURL}</code>
          </pre>
        </details>
      </Section>

      <Section id="method" title="Method and limits">
        <ul className={s.notes}>
          <li>
            <b>Scope.</b> We tested only the {total} twins released with Twin-2K-500. Our finding concerns individual
            predictions and says nothing against population-level accuracy. We cannot generalize to other products.
          </li>
          <li>
            <b>Matched comparisons.</b> We scored each twin only where it made a prediction. We used the same answers to
            score the crowd. Training and evaluation split by person, so each person’s baseline and fitted rules come from
            other people. For twins with partial coverage the normalized share is approximate because the ceiling uses the
            whole panel.
          </li>
          <li>
            <b>How we estimate the ceiling.</b> An ordered latent model uses each question’s response frequencies and
            test–retest agreement. The ceiling was {fixed(audit.ceiling.overall.ceiling)}, with a 95% interval from{" "}
            {fixed(f("t1.model.ceiling.lo"))} to {fixed(f("t1.model.ceiling.hi"))} over {f("t1.boot.draws")} bootstrap draws
            of people. Changing the model may move the ceiling. The measured comparison with the crowd stays the same.
          </li>
          <li>
            <b>Our interest.</b> ECHO builds twins from observed behaviour, so we have a stake in this result. We looked for
            a public browser tool that scores individual predictions against both a crowd baseline and a reliability
            ceiling. We found none.
          </li>
          <li>
            <b>Reproduce the analysis.</b> Analysis plans were committed before each analysis. We identify later additions
            where they appear. Find the code and tests in{" "}
            <a href={REPO} rel="noreferrer">
              github.com/artunbalta/echo
            </a>{" "}
            under <code>research/deeds/audit.py</code>. The paper is a manuscript under review. We use Twin-2K-500 under its
            authors’ licence.
          </li>
        </ul>
        <details>
          <summary>Prior work and references</summary>
          <p>
            Netzer and Sambandam,{" "}
            <a href="https://arxiv.org/abs/2609.13995" rel="noreferrer">
              arXiv:2609.13995
            </a>
            , use (accuracy − chance) / (retest − chance) and recommend the modal answer as a baseline. We use the median
            from other people and a reliability-based ceiling.
          </p>
          <p>
            <a href="https://arxiv.org/abs/2411.10109" rel="noreferrer">
              Park et al.
            </a>{" "}
            and{" "}
            <a href="https://arxiv.org/abs/2505.17479" rel="noreferrer">
              Toubia et al.
            </a>{" "}
            divide model accuracy by the person’s own replication accuracy.{" "}
            <a href="https://arxiv.org/abs/2509.19088" rel="noreferrer">
              Peng, Toubia et al.
            </a>{" "}
            and{" "}
            <a href="https://arxiv.org/abs/2607.26348" rel="noreferrer">
              Chen, Zhu and Zheng
            </a>{" "}
            also find simple baselines can match or beat language-model twins on individual predictions.
          </p>
        </details>
      </Section>
    </BenchShell>
  );
}
