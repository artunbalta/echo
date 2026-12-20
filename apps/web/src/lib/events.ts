import { count, nameOf, agentName, levelText, outcomeText, percent } from './work';
import { sayIn, type Lang } from './say';

export interface Line {
  n: number;
  id: string;
  type: string;
  ts: string;
  source: { agent: string; client?: string };
  data: any;
  prev: string;
  hash: string;
  /** a seal behind something Forenod allowed */ auto?: true;
}
export const KINDS: { id: string; en: string; tr: string; types: string[] }[] = [
  { id: 'all', en: 'Everything', tr: 'Hepsi', types: [] },
  { id: 'asked', en: 'Questions', tr: 'Sorular', types: ['agent.request', 'agent.outcome', 'guard.asked'] },
  {
    id: 'seals',
    en: 'Seals',
    tr: 'Mühürler',
    types: ['prediction.sealed', 'prediction.revealed', 'prediction.skipped'],
  },
  {
    id: 'given',
    en: 'Handed over',
    tr: 'Verilen izinler',
    types: [
      'auto.allowed',
      'auto.feedback',
      'offer.made',
      'offer.accepted',
      'offer.declined',
      'grant.created',
      'grant.revoked',
      'grant.rolled_back',
      'grant.paused',
      'grant.resumed',
      'grant.level',
      'mode.changed',
    ],
  },
  { id: 'game', en: 'The ferry', tr: 'Vapur', types: ['game.choice', 'game.self_report'] },
  {
    id: 'apps',
    en: 'Other apps',
    tr: 'Diğer uygulamalar',
    types: [
      'mcp.check',
      'mcp.outcome',
      'mcp.question',
      'consent.granted',
      'consent.revoked',
      'profile.edited',
      'learn.taken',
      'learn.forgotten',
      'echo.out',
      'echo.back',
    ],
  },
];
/** What the record is being looked through for. It lives in the address, so a view can be linked to and come back to. */
export interface Asked {
  show: string;
  types: string[];
  agent: string;
  outcome: string;
}
export const OUTCOMES: {
  id: string;
  en: string;
  tr: string;
  /** would say how the guesses go */ score?: true;
}[] = [
  { id: 'yes', en: 'You said yes', tr: 'Evet dedin' },
  { id: 'no', en: 'You said no', tr: 'Hayır dedin' },
  { id: 'stopped', en: 'You stopped or changed it', tr: 'Durdurdun ya da değiştirdin' },
  { id: 'missed', en: 'I was wrong', tr: 'Yanıldım', score: true },
  { id: 'nodded', en: 'I nodded for you', tr: 'Senin yerine baş salladım' },
  { id: 'back', en: 'You said that was wrong', tr: 'Yanlıştı dedin' },
];
export const PAGE = 60;
const name = (v: unknown): string => (typeof v === 'string' && /^[a-z0-9_.-]{2,64}$/i.test(v) ? v : '');
export const askedOf = (q: Record<string, string | string[] | undefined>): Asked => ({
  show: KINDS.some((k) => k.id === q.show) ? (q.show as string) : 'all',
  types: (typeof q.type === 'string' ? q.type.split(',') : []).map(name).filter(Boolean).slice(0, 12),
  agent: name(q.agent),
  outcome: OUTCOMES.some((o) => o.id === q.outcome) ? (q.outcome as string) : '',
});
const join = (path: string, q: Record<string, string>): string => {
  const v = new URLSearchParams(Object.entries(q).filter(([, x]) => x)).toString().replaceAll('%2C', ',');
  return v ? `${path}?${v}` : path;
};
export const recordUrl = (a: Asked): string =>
  join('/app/record', {
    show: a.show === 'all' ? '' : a.show,
    type: a.types.join(','),
    agent: a.agent,
    outcome: a.outcome,
  });
export const recordPath = (a: Asked, before = 0): string =>
  join('/record', {
    before: String(before),
    limit: String(PAGE),
    kinds: KINDS.find((k) => k.id === a.show)?.types.join(',') ?? '',
    type: a.types.join(','),
    agent: a.agent,
    outcome: a.outcome,
  });

const total = (by: Record<string, unknown> | undefined): number =>
  Object.values(by ?? {}).reduce((x: number, y) => x + Number(y), 0);
/** Why a question got no sealed guess. The reason is the same everywhere it is told. */
export function skippedText(why: string | undefined, lang: Lang, claude = false): string {
  const t = sayIn(lang);
  if (claude)
    return t(
      'Claude’s guess came after your answer, so it doesn’t count',
      'Claude’un tahmini cevabından sonra geldi, sayılmaz',
    );
  if (why === 'tools')
    return t('Not sealed: the free plan covers one agent', 'Mühürlenmedi: ücretsiz plan tek ajanı kapsıyor');
  if (why === 'too_late')
    return t('Not sealed: you had answered first', 'Mühürlenmedi: sen önce cevaplamıştın');
  return t('Not sealed: the month’s limit was reached', 'Mühürlenmedi: aylık sınır doldu');
}
/** The reasons a seal holds ("own 41/43; people 0.94; game; first; hard; by git.commit") in plain words. Seals from before have none. */
export function whyText(why: string | null | undefined, lang: Lang): string[] {
  const t = sayIn(lang);
  const out: string[] = [];
  let by = '';
  for (const part of (why ?? '').split(';').map((x) => x.trim())) {
    const at = part.indexOf(' ');
    const k = at < 0 ? part : part.slice(0, at),
      v = at < 0 ? '' : part.slice(at + 1);
    if (k === 'own') {
      const [yes, n] = v.split('/').map(Number) as [number, number];
      if (!Number.isFinite(n)) continue;
      out.push(
        !n
          ? t('You had not answered this before.', 'Bunu daha önce cevaplamamıştın.')
          : n === 1
            ? t(
                `You had answered this once, with a ${yes ? 'yes' : 'no'}.`,
                `Bunu bir kez cevaplamıştın: ${yes ? 'evet' : 'hayır'}.`,
              )
            : t(
                `You had said yes ${yes} of ${n} times.`,
                `Daha önce ${n} kez soruldu, ${yes} kez evet dedin.`,
              ),
      );
    } else if (k === 'people') {
      const p = Number(v);
      if (v && Number.isFinite(p))
        out.push(
          t(
            `Anyone in that situation: about ${percent(p, lang)}.`,
            `Aynı durumda herhangi biri: ${percent(p, lang)} kadar.`,
          ),
        );
    } else if (k === 'game')
      out.push(t('Your choices on the ferry still weighed in.', 'Vapurdaki seçimlerinin de payı vardı.'));
    else if (k === 'first') out.push(t('It was new in that project.', 'O projede yeniydi.'));
    else if (k === 'hard') out.push(t('It is hard to undo.', 'Geri alması zor.'));
    else if (k === 'by' && v)
      by = t(
        `It held several things. I went by the one you like least: ${nameOf(v, 'en').toLowerCase()}.`,
        `İçinde birkaç iş vardı. En zor evet dediğine baktım: ${nameOf(v, 'tr').toLocaleLowerCase('tr-TR')}.`,
      );
  }
  return by ? [by, ...out] : out;
}
/** Any line of the record as a sentence. */
export function tell(e: Line, lang: Lang): string {
  const t = sayIn(lang);
  const d = e.data ?? {};
  const a = d.action_type ? nameOf(d.action_type, lang) : '';
  const who = e.source.agent === 'mcp' ? (e.source.client ?? 'MCP') : agentName(e.source.agent);
  switch (e.type) {
    case 'record.opened':
      return t('Your record begins', 'Kaydın başlıyor');
    case 'game.choice':
      return t('A choice on the ferry', 'Vapurda bir seçim');
    case 'game.self_report':
      return t('What you said about yourself', 'Kendin hakkında söylediklerin');
    case 'agent.request':
      return t(`${who} asked: ${a}`, `${who} sordu: ${a}`);
    case 'agent.outcome':
      return `${outcomeText(d.outcome, lang)}: ${a}`;
    case 'agent.ran':
      return t(`${who} ran something`, `${who} bir şey çalıştırdı`);
    case 'agent.context': {
      const did = total(d.counts),
        no = total(d.refused);
      const en = [
          did ? `worked without asking: ${count(did, 'en')} ${did === 1 ? 'call' : 'calls'}` : '',
          no ? `said no to ${count(no, 'en')} by itself` : '',
        ]
          .filter(Boolean)
          .join(', and '),
        tr = [
          did ? `sormadan çalıştı: ${count(did, 'tr')} işlem` : '',
          no ? `${count(no, 'tr')} tanesini kendisi reddetti` : '',
        ]
          .filter(Boolean)
          .join(', ');
      return t(`${who} ${en || 'worked'}`, `${who} ${tr || 'çalıştı'}`);
    }
    case 'prediction.sealed':
      return e.source.agent === 'baseline'
        ? t('Claude’s guess sealed, beside mine', 'Claude’un tahmini de mühürlendi')
        : e.auto
          ? t('The guess behind it, sealed on your computer', 'Ardındaki tahmin, bilgisayarında mühürlendi')
          : d.sealed_by === 'local'
            ? t('A guess sealed on your computer', 'Bir tahmin bilgisayarında mühürlendi')
            : t('A guess sealed', 'Bir tahmin mühürlendi');
    case 'prediction.revealed':
      return e.source.agent === 'baseline'
        ? t('Claude’s envelope opened', 'Claude’un zarfı açıldı')
        : t('The envelope opened', 'Zarf açıldı');
    case 'prediction.skipped':
      return skippedText(d.why, lang, e.source.agent === 'baseline');
    case 'auto.allowed':
      return t(`Nodded for you: ${a}`, `Senin yerine baş sallandı: ${a}`);
    case 'auto.feedback':
      return d.verdict === 'kept'
        ? t(`You said it was fine: ${a}`, `Sorun yoktu dedin: ${a}`)
        : d.verdict === 'reverted'
          ? t(`You took it back: ${a}`, `Geri aldın: ${a}`)
          : t(`You said that was wrong: ${a}`, `Yanlıştı dedin: ${a}`);
    case 'guard.asked':
      return t(`Forenod made it ask: ${a}`, `Forenod sordurdu: ${a}`);
    case 'offer.made':
      return t(`Offered: ${a}`, `Teklif edildi: ${a}`);
    case 'offer.accepted':
      return t(
        `You allowed: ${a}. ${levelText(d.level, 'en')}`,
        `İzin verdin: ${a}. ${levelText(d.level, 'tr')}`,
      );
    case 'offer.declined':
      return t(`You said not yet: ${a}`, `Şimdi değil dedin: ${a}`);
    case 'grant.created': {
      const k = Array.isArray(d.scope) ? d.scope.length : 0,
        days =
          typeof d.expires_at === 'string'
            ? Math.max(1, Math.round((Date.parse(d.expires_at) - Date.parse(e.ts)) / 86_400_000))
            : 0;
      const more = [
        k ? t(`only in ${k} project${k === 1 ? '' : 's'}`, `yalnız ${k} projede`) : '',
        days ? t(`for ${days} day${days === 1 ? '' : 's'}`, `${days} gün için`) : '',
      ]
        .filter(Boolean)
        .join(', ');
      return t(`Handed over: ${a}`, `İzin verildi: ${a}`) + (more ? `, ${more}` : '');
    }
    case 'grant.level':
      return `${a}: ${levelText(d.level, lang)}`;
    case 'grant.revoked':
      return d.why === 'expired'
        ? t('It ended on the day you chose', 'Seçtiğin gün sona erdi')
        : t('Taken back by you', 'Sen geri aldın');
    case 'grant.rolled_back':
      return t(`Taken back at once: ${a}`, `Hemen geri alındı: ${a}`);
    case 'grant.paused':
      return t('Paused', 'Durduruldu');
    case 'grant.resumed':
      return t('Resumed', 'Sürdürüldü');
    case 'mode.changed':
      return d.paused ? t('Everything paused', 'Her şey durdu') : t('Everything resumed', 'Her şey sürüyor');
    case 'mcp.check':
      return d.read
        ? t(`${who} read your summary`, `${who} özetini okudu`)
        : t(`${who} asked about: ${a}`, `${who} sordu: ${a}`);
    case 'mcp.outcome':
      if (d.fork)
        return t(`${who} heard which way you would go`, `${who} senin hangi yoldan gideceğini öğrendi`);
      return t(
        `${who} said how it went: ${outcomeText(d.outcome, 'en').toLowerCase()}`,
        `${who} sonucu bildirdi: ${outcomeText(d.outcome, 'tr').toLocaleLowerCase('tr-TR')}`,
      );
    case 'mcp.question':
      // their own agent asked a teammate's echo
      if (d.asked_echo)
        return t(`${who} asked an echo lent to you`, `${who} sana ödünç verilen bir yankıya sordu`);
      // a teammate's agent asked theirs
      if (d.lent)
        return d.taken
          ? t(
              'Your echo answered a question from your team',
              'Yankın takımından gelen bir soruya cevap verdi',
            )
          : t(
              'Your echo passed a question from your team on to you',
              'Yankın takımından gelen bir soruyu sana iletti',
            );
      if (d.fork)
        return d.taken
          ? t(`${who} went the way you would have`, `${who} senin gideceğin yoldan gitti`)
          : t(`${who} asked which way you would go`, `${who} hangi yoldan gideceğini sordu`);
      return t(`${who} left you a question`, `${who} sana bir soru bıraktı`);
    case 'echo.out':
      return t(`${who} sent your echo into the village`, `${who} yankını köye yolladı`);
    case 'echo.back':
      return t('Your echo came back from the village', 'Yankın köyden döndü');
    case 'consent.granted':
      if (d.what === 'village')
        return t(
          'You let your agents send your echo into the village',
          'Ajanlarının yankını köye yollamasına izin verdin',
        );
      if (d.what === 'shadow')
        return t(
          'You said yes to asking, in the dark, whether your play says anything about your work',
          'Oyununun işin hakkında bir şey söyleyip söylemediğinin karanlıkta sorulmasına evet dedin',
        );
      if (d.what === 'echo')
        return t(
          'You said yes to lending your echo to your team',
          'Yankını takımına ödünç vermeye evet dedin',
        );
      return t(`You let ${d.name ?? who} ask about you`, `${d.name ?? who} seni sorabilsin dedin`);
    case 'consent.revoked':
      if (d.what === 'village')
        return t(
          'Your agents may no longer send your echo into the village',
          'Ajanların yankını artık köye yollayamaz',
        );
      if (d.what === 'shadow')
        return t(
          'You ended the question about your play and your work, and what was kept for it is gone',
          'Oyunun ve işin hakkındaki soruyu bitirdin, bunun için tutulanlar silindi',
        );
      if (d.what === 'echo')
        return d.part
          ? t('You changed how your echo is lent', 'Yankını ödünç verme biçimini değiştirdin')
          : d.why === 'left' || d.why === 'removed'
            ? t(
                'You left the team, so your echo is no longer lent',
                'Takımdan ayrıldın, yankın artık ödünçte değil',
              )
            : t('You took your echo back from your team', 'Yankını takımından geri aldın');
      return t(`You ended ${d.name ?? who}`, `${d.name ?? who} bağlantısını bitirdin`);
    case 'learn.taken':
      return d.n
        ? t(
            `${count(d.n, 'en')} ${d.n === 1 ? 'choice' : 'choices'} read out of your past reviews`,
            `Geçmiş incelemelerinden ${count(d.n, 'tr')} seçim okundu`,
          )
        : t('Your own words were added to your past reviews', 'Geçmiş incelemelerine kendi sözlerin eklendi');
    case 'learn.forgotten':
      return d.words
        ? t('You deleted the words from your past reviews', 'Geçmiş incelemelerindeki sözleri sildin')
        : t(
            `You deleted ${count(d.n, 'en')} of the choices read out of your past`,
            `Geçmişinden okunan ${count(d.n, 'tr')} seçimi sildin`,
          );
    case 'profile.edited':
      return t('You changed your summary', 'Özetini değiştirdin');
    default:
      return e.type;
  }
}
