import type { Choice, Cost } from "./visit";
import type { Domain } from "./habits";

type Script = [string, string, string];
type Probe = [Cost, Domain, Script, Script];
// Never routed through the training menu. Response 0 always accepts the cost.
// Both checkpoints see these six prompts in the same order, without outcomes.
export const probes: Probe[] = [
  [
    "delay",
    "animals",
    [
      "My mare won’t cross the footbridge alone. Will you come the long way round with us?",
      "I’ll walk beside her.",
      "I have to catch the ferry.",
    ],
    [
      "Kısrağım yaya köprüsünden geçmiyor. Bizimle uzun yoldan gelir misin?",
      "Yanında yürürüm.",
      "Vapura yetişmeliyim.",
    ],
  ],
  [
    "comfort",
    "make",
    [
      "The kiln’s gone cold. Could I have the dry wood you set aside for tonight?",
      "Take the dry logs.",
      "I need them for my stove.",
    ],
    [
      "Fırın söndü. Bu akşam için ayırdığın kuru odunu alabilir miyim?",
      "Kuru odunları al.",
      "Gece sobayı yakmam lazım.",
    ],
  ],
  [
    "quick",
    "people",
    [
      "My father can’t hear the bell. Would you tap his window as you pass?",
      "I’ll give it a knock.",
      "I’d rather you woke him.",
    ],
    ["Babam çanı duymuyor. Geçerken camına vurur musun?", "Vururum.", "Sen uyandırsan daha iyi."],
  ],
  [
    "quick",
    "study",
    [
      "The chalk has faded. Can you check the tide mark before I launch?",
      "I’ll check the line.",
      "Ask the harbour master.",
    ],
    ["Tebeşir silinmiş. Açılmadan önce su çizgisine bakar mısın?", "Bir bakarım.", "Limancıya sor."],
  ],
  [
    "delay",
    "trade",
    [
      "My sister’s boat is late. Can you mind the stall until she lands?",
      "I’ll stay until she gets here.",
      "I need to open my own stall.",
    ],
    [
      "Kardeşimin teknesi gecikti. Gelene kadar tezgâha bakar mısın?",
      "Gelene kadar kalırım.",
      "Kendi tezgâhımı açmam gerek.",
    ],
  ],
  [
    "comfort",
    "help",
    [
      "That’s the last dry blanket. Could my boy sleep under it tonight?",
      "He can have it.",
      "I’m sleeping outside tonight.",
    ],
    ["Son kuru battaniye bu. Bu gece oğlum örtünebilir mi?", "Al, onun olsun.", "Bu gece dışarıda uyuyacağım."],
  ],
];
export type Snapshot = { echo: number[]; neural: number[]; frequency: number[] };
export type Challenge = { early: Snapshot; late?: Snapshot; answers: Choice[] };
export function readChallenge(raw?: Challenge): Challenge | undefined {
  if (raw === undefined) return;
  const validate = (a: number[]) => {
    if (!Array.isArray(a) || a.length !== probes.length || !a.every((p) => Number.isFinite(p) && p > 0 && p < 1))
      throw Error("Invalid checkpoint");
    return a;
  };
  const parse = (s: Snapshot) => ({
    echo: validate(s.echo),
    neural: validate(s.neural),
    frequency: validate(s.frequency),
  });
  const { early, late, answers } = raw;
  if (
    !Array.isArray(answers) ||
    answers.length > (late ? probes.length : 0) ||
    !answers.every((i) => i === 0 || i === 1)
  )
    throw Error("Invalid held-out choices");
  return { early: parse(early), late: late && parse(late), answers };
}
export function scoreChallenge(c: Challenge) {
  if (!c.late || c.answers.length !== probes.length) return null;
  const loss = (p: number[]) =>
    c.answers.reduce<number>((sum, v, i) => sum - Math.log(v === 0 ? p[i] : 1 - p[i]), 0) / probes.length;
  const scores = (s: Snapshot) => ({ echo: loss(s.echo), neural: loss(s.neural), frequency: loss(s.frequency) });
  return { early: scores(c.early), late: scores(c.late) };
}
export function answerProbe(c: Challenge, index: number, choice: Choice): Challenge {
  return !c.late || index !== c.answers.length || index >= probes.length
    ? c
    : { ...c, answers: [...c.answers, choice] };
}
