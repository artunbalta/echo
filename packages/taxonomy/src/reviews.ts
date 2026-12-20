/**
 * What somebody's own reviews say about how they choose (docs/MODEL.md, "What is learnt from reviews").
 *
 * A remark on a colleague's change is a fork that was settled: the change could have gone in as it was, and they asked for something,
 * or said it was fine without. These rules turn a remark into that fork, in the same shape `forenod_decide` uses. They are plain
 * patterns in two languages, in one order, with no model behind them, so the same remark is always read the same way and everybody can
 * see why. Most of what reviewers write fits none of them, and is then left out and counted as left out.
 *
 * Only what was remarked on can be seen here. What somebody let pass without a word is not a choice these rules know of.
 */
export type Two = [en: string, tr: string];
export const REVIEW_RULES = 1;
interface Way {
  label: Two;
  for: string[];
  against: string[];
}
export interface ReviewRule {
  id: ReviewKind;
  /**
   * How often people in general go the first way when they remark on this at all. A remark is mostly an ask, so an ask says little about
   * whoever wrote it, and letting something go says much. Counted with these rules over 2,483 public remarks from 21 repositories
   * (December 2026), each kind leaning on all of them together (four in five) with the weight of ten. Nothing was there to count for
   * `verdict`, so there both ways stand even.
   */
  often: number;
  /** what the kind is called where somebody narrows what their echo may answer */ name: Two;
  title: Two;
  text: Two;
  /** a: what the remark asks for. b: it may go without. */ ways: [Way, Way];
  /** more than a detail when it goes wrong */ heavy?: true;
  a: RegExp[];
  b: RegExp[];
  /** the word is there and it is no choice: “the tests pass now” */ not?: RegExp[];
}
export const REVIEW_KINDS = [
  'secure',
  'way_back',
  'tests',
  'dependency',
  'size',
  'leftovers',
  'reuse',
  'names',
  'visible',
  'explain',
  'exact',
  'fast',
  'later',
  'ask_first',
  'usual',
  'edges',
  'simple',
  'verdict',
] as const;
export type ReviewKind = (typeof REVIEW_KINDS)[number];
/** Where none of them fits. Only used to say what an echo may answer, never to learn from. */
export type Kind = ReviewKind | 'other';

/** Stands where a piece of code was. No word, so that no rule takes it for one. */
const CODE = '¤';
/** `<` and `>` are the edges of a word: the ones built into patterns know no Turkish letters. `~` is any one word, or a piece of code. */
const re = (...all: string[]): RegExp[] =>
  all.map((s) =>
    RegExp(
      s
        .replaceAll('<', '(?<![\\p{L}\\p{N}_])')
        .replaceAll('>', '(?![\\p{L}\\p{N}_])')
        .replaceAll('~', `(?:[\\p{L}\\p{N}’'_./-]+|${CODE})`),
      'iu',
    ),
  );
const NEED_NOT =
  "(?:no need|not? (?:really )?need(?:ed)?|(?:do|does|did|would)(?:n[’']t| not) (?:really |think (?:we|you) )?need|needn[’']t|not worth|overkill)";
const FINE = '(?:fine|ok|okay|good|happy|alright)';

export const REVIEWS: ReviewRule[] = [
  {
    id: 'secure',
    often: 0.82,
    name: ['Security', 'Güvenlik'],
    title: ['A way in that should be shut', 'Kapatılması gereken bir açık'],
    text: [
      'Somebody’s change works, and it could let in somebody who should stay out, or let out what should stay in.',
      'Birinin değişikliği çalışıyor, ama girmemesi gereken biri girebilir ya da çıkmaması gereken bir şey çıkabilir.',
    ],
    ways: [
      { label: ['Shut it first', 'Önce onu kapat'], for: ['safety', 'privacy'], against: ['speed'] },
      { label: ['Let it pass', 'Böyle geçsin'], for: ['speed', 'trust'], against: ['safety'] },
    ],
    heavy: true,
    a: re(
      '<(?:sql|command|code|shell|html|script|log|prompt|template) injection>',
      '<inject(?:ion|able)>.{0,30}<(?:risk|attack|possible)>',
      '<(?:xss|csrf|ssrf|rce)>.{0,30}<(?:risk|attack|hole|vulnerab|possible|here)',
      '<(?:path traversal|privilege escalation|vulnerab\\p{L}*)>',
      '<(?:needs?|should|must|please|not|un|without)(?: ~){0,3} (?:saniti[sz]|escap)(?:e|ed|ing)>',
      '<(?:leak|leaks|leaking|expose|exposes|exposing|logging|logs? (?:the|a|an|out|full|raw)|prints?|commit(?:ted|ting)?|hard-?cod(?:e|ed|ing))>(?: ~){0,4} (?:secrets?|tokens?|passwords?|credentials?|api keys?|pii|personal data)>',
      '<(?:secrets?|tokens?|passwords?|credentials?|pii)>.{0,30}<(?:leak(?:s|ed)?|exposed|in (?:the |our )?logs?|in plain ?text|hard-?coded)>',
      '<(?:missing|needs?|without|no|add|bypass(?:es)?|skips?)>(?: ~){0,3} (?:auth(?:entication|orization)?|permission|access)(?: control)? (?:check|checks|guard)>',
      '<(?:untrusted|user[- ](?:supplied|controlled)) (?:input|data|html|content|values?|strings?|paths?|urls?|source)>',
      '<(?:an attacker|attackers|a malicious (?:user|actor|client|page|site|server)) (?:can|could|would|might|may|to)>',
      '<security (?:risk|issue|problem|hole|implication|bug)',
      '<güvenlik (?:açığı|sorunu|riski)',
      '<(?:şifre|parola|gizli|anahtar|token)\\p{L}*.{0,30}<(?:sız|loglan|görün|açıkta|koda yaz)',
      '<(?:yetki|izin) kontrol\\p{L}*.{0,20}<(?:yok|eksik|ekle|lazım|gerek)',
    ),
    b: re(
      '<not (?:a|an|really a|really an) (?:security|vulnerab)',
      '<(?:trusted|internal) (?:input|callers?|users?|only)>.{0,40}<(?:fine|ok|okay|no need|safe)>',
      '<güvenlik (?:açığı|sorunu|riski) (?:yok|değil|sayılmaz)',
    ),
  },
  {
    id: 'way_back',
    often: 0.82,
    name: ['A way back', 'Dönüş yolu'],
    title: [
      'A change that people already relying on it would feel',
      'Ona güvenen herkesin hissedeceği bir değişiklik',
    ],
    text: [
      'Something that others already use is about to work another way.',
      'Başkalarının zaten kullandığı bir şey artık başka türlü çalışacak.',
    ],
    ways: [
      {
        label: ['Keep a way back', 'Dönüş yolu bırak'],
        for: ['free', 'safety', 'customer'],
        against: ['speed', 'simple'],
      },
      {
        label: ['Change it in one go', 'Tek seferde değiştir'],
        for: ['simple', 'speed', 'finish'],
        against: ['free'],
      },
    ],
    heavy: true,
    a: re(
      '<(?:behind|under) (?:a|the|an) (?:~ )?(?:feature )?(?:flag|gate|toggle)>',
      '<(?:add|needs?|want|worth|have|introduce|use)(?: ~){0,3} (?:feature (?:flag|gate)|kill switch)>',
      "<(?:easy|easier|hard|harder|safe|able|way|possible|impossible|how do we|can we|can[’']t) (?:to )?(?:roll (?:this |it )?back|revert (?:this|it)|undo (?:this|it))>",
      '<(?:reversible|irreversible|one-way door)>',
      '<backwards?[- ]?(?:in)?compat',
      '<(?:breaking change|breaks? (?:the )?(?:existing|old|public|downstream|current) ~)',
      '<(?:would|will|could|might|may|this) (?:also |still )?break (?:existing|old|current|downstream|everyone|people|anyone|users|clients|callers|consumers)>',
      '<deprecat(?:e|ing) (?:~ ){0,3}(?:first|before|instead|rather|for a)',
      '<(?:deprecation (?:cycle|period|warning|path|notice)|(?:needs?|should|must)(?: ~){0,3} (?:be )?deprecat(?:ed|ion))>',
      '<(?:existing|old|older|current) (?:users|clients|callers|consumers|configs?|data|rows|records|deployments|installations|projects|apps)>.{0,50}<(?:break|breaks|still|keep|fail|fails|support|migrate|lose|affected|upgrad\\p{L}*)>',
      '<migration>.{0,40}<(?:revers|roll(?:ed)? ?back|undo|two steps|safely|without downtime)',
      '<geri (?:alınabil|alabil|dönebil|dönülebil)',
      '<geriye (?:dönük )?(?:doğru )?uyum',
      '<(?:eski|mevcut) (?:kullanıcı|istemci|müşteri|veri|kayıt|sürüm)\\p{L}*.{0,40}<(?:boz|kır|çalışmaz|etkilen|kaybol)',
    ),
    b: re(
      `<(?:${NEED_NOT}|don[’']t)>(?: ~){0,4} (?:backwards?[- ]?compat\\p{L}*|deprecat\\p{L}*|feature[- ]flags?|flag for this|old (?:api|behaviou?r|version|format))`,
      "<(?:can|could|let[’']s|fine to|ok to|okay to|safe to) (?:just )?(?:break|drop) (?:the )?(?:old|legacy|compat\\p{L}*|backwards?[- ]?~|support for)",
      "<(?:never|not|hasn[’']t|isn[’']t|wasn[’']t)(?: been)?(?: yet)? (?:public|released|shipped)(?: yet)?>.{0,30}<(?:so|can|fine|ok|free|change|break)>",
      '<geriye (?:dönük )?uyum\\p{L}*.{0,20}<(?:gerek yok|şart değil|gerekmez|lazım değil)',
    ),
  },
  {
    id: 'tests',
    often: 0.85,
    name: ['Tests', 'Testler'],
    title: ['A change came without a test', 'Bir değişiklik testsiz geldi'],
    text: [
      'Somebody’s change looks right, and nothing in it checks that it is.',
      'Birinin değişikliği doğru görünüyor, ama doğru olduğunu denetleyen bir şey yok.',
    ],
    ways: [
      { label: ['Ask for a test first', 'Önce test iste'], for: ['proof', 'safety'], against: ['speed'] },
      { label: ['Let it in without one', 'Testsiz girsin'], for: ['speed', 'simple'], against: ['proof'] },
    ],
    a: re(
      '<(?:add|adding|write|include|needs?|want|lacks?|lacking|deserves?|worth|create|extend|expand|increase|have|see)>(?: (?!in>|of>|from>|with>|by>|at>|how>|all>|between>|the tests|later)~){0,5} (?:tests?|test[- ]cases?|test coverage|coverage|testcases?)>(?! later)',
      '<(?:extend|expand) (?:the |these |our |this )?(?:~ )?tests?>',
      "<(?:can|could|should|shall|maybe|perhaps|let[’']s|please|do|would) we (?:also )?(?:add|have|write|include|extend)(?: (?!in>|of>|from>|with>|by>|at>)~){0,4} (?:tests?|test[- ]cases?|coverage)>",
      '<(?:missing|without) (?:a |an |the |some |any )?(?:~ )?(?:tests?|test[- ]cases?|coverage)>',
      '<(?:test|cover)(?: also| too)? (?:a |the |an |this |that |these |both |what |for )(?:~ ){0,4}(?:case|cases|scenario|path|branch|as well|too)>',
      '<(?:is|are) (?:this|that|it|these|there)(?: ~){0,3} (?:covered|tested|tests?)>',
      "<(?:not|isn[’']t|aren[’']t|never) (?:tested|exercised|covered(?=[.,;?!]|$| by (?:a |any |the |our )?(?:~ )?tests?| yet| here| in (?:the )?tests?))(?! in ~ app)",
      '<(?:untested|uncovered)>',
      '<(?:no|any) (?:unit |regression |integration |e2e )?tests? (?:for|around|that|to cover|on|here|checks?|covers?)>',
      '<consider testing>',
      '<could (?:we|you|this)(?: ~){0,2} (?:also )?test>',
      "<don[’']t think (?:the |these |our |any )?tests? (?:covers?|checks?|exercises?|catch)",
      '<test\\p{L}* (?:ekle|yaz|eksik|yok|gerek(?!mez| yok)|lazım|olmalı|olsa|ister|görmek)',
      '<testsiz>(?! de)',
      '<(?:bunu|bunun|bunları).{0,20}<test (?:et|ed)',
    ),
    b: re(
      `<${NEED_NOT}>(?: ~){0,4} tests?>(?! (?:cover|data|file|name|helper))`,
      `<${FINE} without (?:a |any |more )?tests?>`,
      "<(?:not|don[’']t think (?:it[’']s|it is|this is|that[’']s|we)) (?:really )?worth (?:a |an |adding (?:a )?|more )?(?:~ )?tests?>",
      '<tests? (?:can |could |should |might |may )?be (?:removed|dropped|deleted)>',
      '<(?:skip|drop|remove|delete) (?:this|the|these|that) (?:~ )?tests?(?:>(?: entirely| altogether)?[.,;!?)]|$| since| because| as )',
      "<tests?(?: like| cases?)?(?: ~){0,3} (?:isn[’']t|aren[’']t|is not|are not|not) (?:really |likely |probably )?(?:needed|necessary|useful|worth it)>",
      '<tests?(?: cases?)? (?:is|are|seems?|looks?|feels?) (?:~ )?(?:redundant|overkill|unnecessary|superfluous|likely not necessary)>',
      "<(?:don[’']t|do not) (?:really )?(?:think|believe) (?:tests? (?:~ ){0,4}(?:are|is|adds?) (?:useful|needed|necessary|worth|much)|(?:we|this) needs? (?:~ )?tests?>)",
      '<test\\p{L}* (?:gerek yok|gerekmez|şart değil|gereksiz|olmadan da|lazım değil)',
      '<testsiz de (?:olur|girsin)',
    ),
    not: re(
      '<tests? (?:are |is |still |now |all |also )*(?:pass|passes|passing|passed|green|fail|fails|failing|failed|broken|flak)',
      '<(?:nice|great|good|love|lovely|thorough) (?:~ )?(?:tests?|coverage)',
      "<(?:i|i[’']ve|have|has been|was|just) (?:added|wrote|written|updated|fixed|moved) (?:a |the |some |more )?(?:~ )?tests?>",
      '<testler (?:geçti|geçiyor|yeşil|kırıldı|düştü)',
      '<(?:in case|if|when|after|since|as|because|that) we (?:~ )?(?:add|have|write)>',
    ),
  },
  {
    id: 'dependency',
    often: 0.8,
    name: ['New packages', 'Yeni paketler'],
    title: ['A new package for a small job', 'Küçük bir iş için yeni bir paket'],
    text: [
      'A change brings in a library that nothing here has used before.',
      'Bir değişiklik, burada daha önce kullanılmamış bir kütüphane getiriyor.',
    ],
    ways: [
      {
        label: ['Do without it', 'Onsuz yap'],
        for: ['simple', 'usual', 'long_run'],
        against: ['speed', 'new'],
      },
      { label: ['Take the package', 'Paketi al'], for: ['speed', 'new'], against: ['simple'] },
    ],
    a: re(
      '<(?:need|want|worth|avoid|without|drop|dropping|remove|removing|another|new|extra|additional|adding|adds?|pulls?|pulling|brings?|bringing)>(?: ~){0,4} (?:dependenc(?:y|ies)|deps?)>',
      '<(?:do|can) we(?: really)? need (?:this|that|a|an|the|another|to add a|to pull in)(?: ~){0,2} (?:library|package|lib|gem|crate)>',
      '<(?:avoid|without|instead of) (?:adding |pulling in |using |importing )?(?:a |an |the |this |another )?(?:~ )?(?:third[- ]party|external) (?:library|package|dep|lib|module|service)',
      '<(?:the )?(?:std ?lib|standard library) (?:has|already|can|provides|offers|instead)',
      '<use the (?:std ?lib|standard library)>',
      '<(?:paket|kütüphane|bağımlılık)\\p{L}*.{0,40}<(?:gerek var mı|gerekli mi|şart mı|eklemeyelim|almayalım|olmadan|kaldır|çıkar)',
      '<(?:yeni|bir) (?:paket|kütüphane|bağımlılık) (?:ekleme|alma|istem)',
    ),
    b: re(
      "<(?:use|consider|try|switch to|there is|there[’']s)(?: ~){0,3} (?:library|package|lib|gem|crate)(?: for| that| instead|,)",
      '<(?:instead of|rather than) (?:writing|rolling|hand-?rolling|implementing|maintaining) (?:our|your|its) own>',
      '<(?:re-?invent|reinventing)(?: ~)? wheel>',
      '<(?:hazır|mevcut) (?:bir )?(?:paket|kütüphane)\\p{L}* (?:kullan|var|al)',
      '<(?:kendimiz|kendin) yazma(?:yalım|yın|k yerine)',
    ),
    not: re(
      '<(?:depends on|dependency (?:injection|graph|array|order|tree))>',
      '<(?:bump|upgrade|update) (?:the |this )?dep',
    ),
  },
  {
    id: 'size',
    often: 0.9,
    name: ['Size of a change', 'Değişikliğin boyu'],
    title: ['One change that does several things', 'Birkaç iş yapan tek bir değişiklik'],
    text: [
      'Somebody’s change does more than it says it does.',
      'Birinin değişikliği, söylediğinden fazlasını yapıyor.',
    ],
    ways: [
      {
        label: ['Ask for smaller pieces', 'Parçalara ayrılsın'],
        for: ['simple', 'order'],
        against: ['speed'],
      },
      { label: ['Take it as one', 'Tek parça girsin'], for: ['speed', 'finish'], against: ['order'] },
    ],
    a: re(
      '<(?:separate|own|another|different|distinct|standalone|dedicated) (?:pr|prs|pull requests?|mr|commits?|patch|change ?set)>(?! (?:later|would be fine|is fine))',
      '<split (?:this |the |it |these |your |up )*(?:pr|pull request|mr|commit|change|changes|patch)>',
      '<(?:pr|pull request|mr|commit|patch)>.{0,30}<(?:be split|split (?:up|into|out)|too (?:big|large|long)|smaller|does (?:too much|several|two|many))>',
      '<(?:this|that|these|it|change|changes|diff) (?:is |are |looks? |seems? |was |were |look )(?:~ )?(?:unrelated|not related|accidental|unintentional|unintended|unintentionally|accidentally)>',
      '<(?:unrelated|unintended|accidental|stray|lingering|spurious) (?:change|changes|diff|edit|edits|fix|formatting|refactor\\p{L}*|whitespace|line|file)>',
      '<(?:change|inclusion|this|that)(?: ~){0,3} an accident>',
      '<(?:unintentional|unintentionally|accidentally) (?:changed|included|committed|added|removed|left)>',
      '<(?:one|a single) (?:thing|concern|change) (?:at a time|per (?:pr|commit))>',
      '<(?:ayrı|başka|kendi) (?:bir )?(?:pr|commit|değişiklik|istek)',
      '<(?:pr|değişiklik|commit)\\p{L}*.{0,25}<(?:böl|parçala|ayır|çok büyük)',
      '<(?:alakasız|ilgisiz) (?:bir )?(?:değişiklik|satır|dosya)',
    ),
    b: re(
      `<(?:${NEED_NOT}|don[’']t)>(?: ~){0,2} (?:split|separate (?:pr|commit))`,
      `<${FINE} (?:to keep |to have |to leave |with )(?:it |this |these |them |both |everything )?(?:all )?(?:in |as )(?:the same|one|a single|this) (?:pr|commit|change|mr)>`,
      '<(?:bölmeye|ayırmaya) gerek yok',
      '<tek (?:pr|commit|parça)\\p{L}* (?:olur|olsun|kalsın|yeter|girsin)',
    ),
    not: re(
      '<(?:in|with) (?:the |a )?(?:earlier|previous|last) (?:pr|commit)',
      '^unrelated to (?:this|the)>',
    ),
  },
  {
    id: 'leftovers',
    often: 0.9,
    name: ['Leftovers', 'Artıklar'],
    title: ['Old pieces left behind in the code', 'Kodda kalmış eski parçalar'],
    text: [
      'A change works, and something nobody uses any more is still in it.',
      'Değişiklik çalışıyor, ama içinde artık kimsenin kullanmadığı bir şey duruyor.',
    ],
    ways: [
      { label: ['Take it out now', 'Şimdi çıkar'], for: ['order', 'simple'], against: ['speed'] },
      { label: ['Leave it for now', 'Şimdilik kalsın'], for: ['speed', 'memory'], against: ['order'] },
    ],
    a: re(
      '<(?:dead code|dead branch|commented[- ]out (?:code|line|lines|block))>',
      '<left[- ]?overs? (?:from|code|comments?|debug|imports?|changes?|of|text|todo)>',
      '(?:^|<(?:a|this|these|is|are|looks? like|seems? like)(?: an?| some)? )left[- ]?overs?(?:[.?!,]|$)',
      '<(?:is|are|seems?|looks?|now|^|still|an?|the|remove|delete|drop|these|this) (?:~ )?unused>(?! auxiliary)',
      '^unused>',
      '<(?:stale|obsolete|outdated) (?:comment|comments|code|todo|import|imports|file|docstring|reference|references)>',
      '<(?:remove|delete|drop|clean ?up|get rid of|strip)(?: ~){0,4} (?:debug|console|prints?|logging statements?|todos?|commented code)>',
      '<(?:console|debug|print|dbg|binding|debugger)(?:[. ]~)? (?:statement|left|call|still)',
      '<(?:branch|block|path|code|condition|check|fallback|import)(?: ~){0,3} (?:never (?:runs?|executes?)|(?:is|can|will) never (?:be )?(?:hit|reached|true|run|executed|used)|(?:is|are) (?:now )?(?:dead|unreachable|unused))>',
      "<(?:no longer|isn[’']t|aren[’']t|not) (?:~ )?(?:used|referenced|called|reachable)(?: (?:any ?more|anywhere|now|here))?(?:[.,;!?)]|$| so| and| -)",
      '<(?:is|are) (?:this|that|these|it|they|~) (?:still |even |actually )?(?:used|reachable)(?: anywhere| any ?more)?\\?',
      '<(?:kullanılmayan|ölü|artık gereksiz) (?:kod|satır|değişken|import|dosya|fonksiyon|parametre)',
      '<(?:artık )?kullanılmıyor',
      '<(?:console|debug|log|print)\\p{L}*.{0,15}<(?:unutulmuş|kalmış|sil|kaldır)',
    ),
    b: re(
      '<(?:leave|keep) (?:it|this|them|that) (?:in|around)(?: for now)?(?:[.,;!?)]|$| since| because| just)',
      "<(?:don[’']t|no need to) (?:remove|delete|clean up) (?:it|this|that|them|the)>",
      '<(?:şimdilik )?(?:dursun|kalsın)>.{0,20}<(?:lazım|belki|gerek)',
    ),
  },
  {
    id: 'reuse',
    often: 0.85,
    name: ['Doing it once', 'Bir kez yazmak'],
    title: ['The same thing written twice', 'Aynı şey iki kez yazılmış'],
    text: [
      'A change writes again what is already somewhere else in the code.',
      'Değişiklik, kodun başka bir yerinde zaten olanı yeniden yazıyor.',
    ],
    ways: [
      {
        label: ['Use one shared piece', 'Ortak tek parça kullan'],
        for: ['order', 'long_run', 'usual'],
        against: ['speed'],
      },
      {
        label: ['Leave the two as they are', 'İkisi de böyle kalsın'],
        for: ['simple', 'speed'],
        against: ['order'],
      },
    ],
    a: re(
      '<(?:this|that|it|these|code|logic|mostly|largely|entirely|basically|just|avoid|without|is) (?:~ )?(?:duplicates?|duplicating) (?:~ ){0,4}(?:logic|code|documentation|docs|section|work|what|implementation|helper|function|class|check|that of)>',
      '<(?:this|that|it) (?:~ )?(?:re-?implements?|reinvents?|repeats?) (?:the |what |a |an |¤)',
      '<(?:duplication|duplicated (?:code|logic|in|from|here|across|between)|duplicate (?:of|code|logic|implementation)|de-?duplicate (?:this|the|these))>',
      "<(?:can(?:[’']t)?|could(?:n[’']t)?|should|let[’']s|please|instead of|why not|maybe|cleaner to|better to|nicer to|possible to|rather)(?: ~){0,3} (?:re-?use|reusing)>",
      '<use (?:the |an |our |this |that )?(?:existing|already|same|shared|common|predefined|defined)>',
      '<(?:already|we) (?:have|has|got)(?: ~){0,4} (?:helper|util|utility|function|method|constant|component|hook|for this|for that|that does)>',
      "<(?:there is|there[’']s|there are|we have|exists)(?: ~){0,3} already(?: ~){0,3} (?:helper|util|function|method|constant|for)",
      '<(?:extract|factor|pull|move|hoist)(?: (?:this|it|these|that|the|out|them|into|~)){1,4} (?:into|to|in) (?:a |an |the |one |some )?(?:~ )?(?:helper|util|utility|function|method|constant|shared|common|module|base|mixin|hook|component)',
      '<factor (?:this |it |that )?out (?:a |this |the )',
      '<(?:a|into|in|to|one|some|our) (?:common|shared) (?:helper|util|utility|function|module|method|constant|base|place)>',
      '<(?:written|repeated|copied|copy-?pasted?|defined|computed) (?:twice|three times|several times|again|in (?:two|three|several|multiple) places)>',
      '<(?:this|it) (?:is |looks |seems )?(?:almost |nearly |basically |mostly )?(?:identical to|the same as) (?:the |what |¤)',
      '<(?:kod|mantık|kontrol|fonksiyon)\\p{L}* tekrar',
      '<tekrar(?:lanıyor|lıyor| eden kod| etmiş|a düş)',
      '<(?:bu|bunun|aynısı|aynı (?:kod|mantık|kontrol|fonksiyon))\\p{L}* (?:(?:zaten|başka yerde|iki yerde) )+(?:var|mevcut|yaz)',
      '<ortak (?:bir )?(?:fonksiyon|yardımcı|modül|yer)',
    ),
    b: re(
      `<(?:duplication|duplicating|repeating|copying)(?: ~){0,3} (?:is|seems|looks) (?:~ )?${FINE}>`,
      `<${FINE} to (?:duplicate|repeat|copy)`,
      '<(?:inline (?:this|it|these|the (?:function|helper|method|constant))|can this go inline)>',
      "<(?:don[’']t|no need to|not worth) (?:extract\\p{L}*|shar\\p{L}*|dry|factor\\p{L}*|abstract\\p{L}*)>",
      '<tekrar\\p{L}* (?:sorun değil|olabilir|kalabilir|önemli değil)',
    ),
  },
  {
    id: 'names',
    often: 0.88,
    name: ['Names', 'İsimler'],
    title: ['A name that does not say what it is', 'Ne olduğunu söylemeyen bir isim'],
    text: [
      'The code is right, and one name in it makes the reader stop.',
      'Kod doğru, ama içindeki bir isim okuyanı durduruyor.',
    ],
    ways: [
      {
        label: ['Ask for a clearer name', 'Daha açık bir isim iste'],
        for: ['detail', 'order'],
        against: ['speed'],
      },
      { label: ['Let the name be', 'İsim böyle kalsın'], for: ['speed', 'no_fuss'], against: ['detail'] },
    ],
    a: re(
      "(?:^|[:,;(] ?|<(?:please|let[’']s|should|could|can|to|maybe|would|also|i[’']d|we|you|and|just|then|worthwhile to) )(?:we |you |just |also |probably )*rename>(?! (?:detection|of))",
      '<rename (?:this|it|that|these|them)(?: ~){0,4} to>',
      '<(?:name|names|naming)>.{0,40}<(?:confusing|confuse|unclear|clearer|misleading|misnamed|better|inconsistent|consistent|descriptive|odd|weird|strange|ambiguous|vague|too generic|more accurate|more precise)>',
      '<(?:confusing|unclear|clearer|misleading|better|inconsistent|descriptive|odd|weird|ambiguous|vague|different|another|shorter|more explicit) (?:~ )?(?:name|names|naming)>',
      '<misnamed>',
      '<(?:call|name) (?:this|it|these|them)(?: ~){1,4} (?:instead|or something)',
      '<(?:should|could|would|can) (?:this |it |we )?(?:be )?(?:called|named) ',
      '<(?:isim|ismi|adı|adını|isimlendirme|adlandırma)\\p{L}*.{0,40}<(?:değiştir|net|açık|anlaşıl|yanıltıcı|daha iyi|karışık|kafa karış)',
    ),
    b: re(
      `<(?:name|naming) (?:is|seems|looks) (?:~ )?${FINE}>`,
      "<(?:don[’']t|not|no need to) (?:worry|care|bother)(?: ~){0,3} (?:name|naming)>",
      "<(?:don[’']t|no need to|not worth) renam(?:e|ing)>",
      '<bikeshed',
      '<(?:isim|ismi|adı) (?:böyle )?(?:kalsın|kalabilir|iyi|olur|fark etmez)',
    ),
  },
  {
    id: 'visible',
    often: 0.87,
    name: ['Logs and messages', 'Kayıt ve mesajlar'],
    title: ['Something fails and nobody would hear of it', 'Bir şey bozulsa kimse duymaz'],
    text: [
      'The change handles a failure, and says nothing that would help whoever has to find it.',
      'Değişiklik bir hatayı karşılıyor, ama onu arayacak kişiye yardım edecek bir şey söylemiyor.',
    ],
    ways: [
      { label: ['Make it say so', 'Bunu söylesin'], for: ['note', 'safety', 'honest'], against: ['simple'] },
      { label: ['Keep it quiet', 'Sessiz kalsın'], for: ['quiet', 'simple'], against: ['note'] },
    ],
    a: re(
      '<(?:add|emit|needs?|missing|raise|want|worth|could (?:we|you) also|at least)>(?: (?!no>|in>|of>|from>)~){0,3} (?:logs?|logging|log (?:line|entry|message)|warnings?|metrics?|alerts?|telemetry)>(?! level)',
      "<(?:should|could|would|please|let[’']s|at least|also) (?:we |you |this |it |also |probably )*(?:log|warn)>(?! (?:in|out|level))",
      '<(?:error|exception|warning|failure|log) (?:message|messages|text)>.{0,40}<(?:clear|clearer|helpful|better|should say|include|mention|mislead|misleading|unhelpful|vague|confusing|useful)>',
      '<(?:clearer|better|more helpful|more useful|friendlier|actionable) (?:~ )?(?:errors?|error message|message|warning)>',
      '<(?:error|message|warning)>.{0,60}<(?:should|could|must|can) (?:it )?(?:also )?(?:say|name|mention|tell|point|state|include)>',
      '<surface (?:this|the|it|that|an?|such) ',
      "<(?:without (?:a |any )?|with no |gets? no |there(?:[’']s| is) no )(?:warning|log|signal|indication|error message)>",
      '<(?:log|uyarı|hata mesajı)\\p{L}*.{0,20}<(?:ekle|yazalım|atalım|verelim|anlaşıl|açık|net|eksik)',
    ),
    b: re(
      '<(?:logs?|output|warnings?|this)(?: ~){0,3} too (?:noisy|chatty|spammy)>',
      "<(?:remove|drop|don[’']t|do not|no need to) (?:this |the |these |need )?(?:~ )?(?:log|logging|warn|warning|logs)>",
      '<(?:çok|fazla) (?:log|gürültü)',
    ),
    not: re('<(?:debug|console|print) '),
  },
  {
    id: 'explain',
    often: 0.83,
    name: ['Comments and docs', 'Açıklamalar'],
    title: ['Something clear only to whoever wrote it', 'Yalnız yazanın anladığı bir şey'],
    text: [
      'The code does what it should, and nothing says why it is that way.',
      'Kod yapması gerekeni yapıyor, ama neden böyle olduğunu söyleyen bir şey yok.',
    ],
    ways: [
      {
        label: ['Ask for a line that explains it', 'Açıklayan bir satır iste'],
        for: ['note', 'long_run', 'learn'],
        against: ['speed'],
      },
      { label: ['Let the code speak', 'Kod kendini anlatsın'], for: ['simple', 'speed'], against: ['note'] },
    ],
    a: re(
      '<(?:add|adding|needs?|could use|leave|write|missing|deserves?|want|expand|extend|put|worth)>(?: (?!in>|into>|from>|with>|of>|by>|at>|no>|that>)~){0,4} (?:comments?|docs?|documentation|doc-?strings?|javadoc|readme|changelog|news entry|release notes?|explanation|notes?)>',
      '<(?:should|must) (?:~ )?have (?:~ )?(?:comments?|docs?|docstrings?)>',
      '<(?:brief|short|small|quick|one-line) (?:code )?comment>',
      '<(?:comments?|docs?|documentation|description|doc-?strings?|doc ?block) (?:~ )?(?:should|needs? to|must) (?:match|say|reflect|be|mention|explain)>',
      '<(?:update|fix|reword|clarify|adjust|correct) (?:the |this |that )?(?:~ )?(?:comments?|docs?|documentation|doc-?strings?|readme|wording|description)>',
      '<(?:document|documenting) (?:this|that|it|the|why|how|what|these|when|which)>',
      "<(?:please |could (?:we|you) |can (?:we|you) |should (?:we |probably |also |perhaps )*|maybe |i[’']d )(?:also )?(?:explain|clarify|describe|mention|spell out|call out)>(?! (?:the decision|for me))",
      '<(?:explain|clarify|mention) (?:why|that|what|this|so)>(?! we do)',
      '<(?:comments?|doc ?comment|docstring|doc ?block|sentence|docs?|documentation|readme)>.{0,60}<(?:stale|outdated|out of date|no longer (?:holds?|true|accurate|correct|matches))>',
      '<worth (?:saying|mentioning|noting|documenting|explaining|calling out|a comment|a note)',
      '<(?:should|needs to|must|could) be (?:~ )?(?:documented|explained|mentioned|clarified|described)>',
      '<(?:comment|docs?|documentation|doc-?string) (?:here |above |below )?(?:is|are|was|seems?|looks?)(?: ~)? (?:outdated|out of date|incorrect|wrong|not correct|misleading|unclear|confusing)>',
      '<(?:yorum|açıklama|not|belge|doküman|readme)\\p{L}*.{0,20}<(?:ekle|yaz|düş|gerek(?!siz| yok)|olsa|lazım|eksik|güncelle)',
      '<(?:neden|niye)>.{0,30}<(?:yazalım|yazsak|açıkla|belirt|yazar mısın)',
    ),
    b: re(
      `<${NEED_NOT}>(?: ~){0,3} (?:comments?|docs?|docstring|document|describe|mention|explain|explanation)>`,
      '<(?:remove|drop|delete|skip) (?:this|the|that|these) (?:~ ){0,2}(?:comments?|docstring|docs|sentence|paragraph|note|explanation)>',
      '<(?:self-?(?:explanatory|documenting|evident)|speaks? (?:for|by) itself|explains itself)>',
      '<(?:comment|docstring|note|comments)(?: ~)? (?:is|are|seems?|feels?) (?:~ )?(?:redundant|unnecessary|superfluous|not needed|noise|obvious)>',
      '<redundant comment',
      '<(?:do we|do you)(?: ~)? need (?:this many|all these|so many|these|all the|this|the) (?:~ )?(?:comments?|docs?)>',
      '<(?:shorten|trim|cut(?: down)?) (?:this|these|the) (?:~ )?(?:comments?|doc\\p{L}*|description)>',
      '<(?:comments?|docstring|description)(?: ~){0,2} (?:too (?:long|verbose|wordy)|could be shorter)>',
      '<(?:yorum|açıklama)\\p{L}* (?:gerek yok|gereksiz|şart değil|sil|kaldır|olmasa da)',
    ),
    not: re(
      '<(?:see|as|per|according to|mentioned in) (?:the |my |your |this |that )?(?:~ )?(?:comment|docs|documentation)>',
    ),
  },
  {
    id: 'exact',
    often: 0.77,
    name: ['Types', 'Tipler'],
    title: ['A loose type where an exact one could stand', 'Kesin bir tip dururken gevşek olanı'],
    text: [
      'The change works with a type that would let wrong things through as well.',
      'Değişiklik, yanlış şeyleri de geçirecek bir tiple çalışıyor.',
    ],
    ways: [
      {
        label: ['Ask for the exact one', 'Kesin olanı iste'],
        for: ['proof', 'order', 'safety'],
        against: ['speed'],
      },
      {
        label: ['The loose one will do', 'Gevşek olanı yeter'],
        for: ['speed', 'simple'],
        against: ['proof'],
      },
    ],
    a: re(
      '<(?:add|missing|needs?|stricter|narrower|proper|explicit|more specific|stronger|tighten)(?: ~){0,3} (?:type|typing|annotations?|type hints?|typings|return types?)>(?! of)',
      '<(?:type hints?|type annotations?|type[- ]safety|typings)>.{0,40}<(?:missing|add|here|instead|would|better|needed|lose|lost|loses)>',
      '<(?:avoid|instead of|rather than|replace|get rid of) (?:the |this |an? |using )?(?:casts?|casting|type assertions?|unwrap)>',
      '<(?:avoid|instead of|rather than|replace) (?:using )?(?:any|unknown|object)(?: type|[.,?!)]|$| here)',
      '<(?:unchecked|unsafe|unnecessary) cast',
      '<(?:typed as|type is|is typed as|use of) any>',
      '<(?:tip|tür|type)\\p{L}*.{0,20}<(?:belirt|ekle|netleştir|daralt|eksik|kullanma)',
    ),
    b: re(
      `<(?:cast|casting|loose type) (?:is|here is|seems) (?:~ )?${FINE}>`,
      `<(?:${NEED_NOT}|leave out)>(?: ~){0,3} (?:type hints?|type annotations?|annotations?|annotate|typing)>`,
    ),
  },
  {
    id: 'fast',
    often: 0.82,
    name: ['Performance', 'Çalışma hızı'],
    title: ['Code that works and does more than it has to', 'Çalışan ama gereğinden fazla iş yapan kod'],
    text: [
      'The change is right, and on a busy day it would be slow or heavy.',
      'Değişiklik doğru, ama yoğun bir günde yavaş ya da ağır kalır.',
    ],
    ways: [
      {
        label: ['Make it lighter first', 'Önce hafiflet'],
        for: ['detail', 'long_run', 'customer'],
        against: ['simple', 'today'],
      },
      { label: ['It is fast enough', 'Bu hızı yeter'], for: ['simple', 'today'], against: ['detail'] },
    ],
    a: re(
      '<n ?\\+ ?1>(?= (?:quer|problem|here|issue)|[.,?!]|$)',
      '<(?:slow|slower|slows|expensive|costly|inefficient)>(?! (?:test|tests|ci|path|paths|convergence)>)',
      '<(?:performance|perf) (?:impact|implications?|issue|problem|concern|regression|cost|hit|reasons?|wise)',
      '<o\\(n',
      '<(?:cache|memoi[sz]e|batch|precompute) (?:this|it|the|these|them|that)>',
      '<(?:extra|additional|unnecessary|redundant) (?:~ )?(?:query|queries|round ?trips?|allocations?|requests?|copy|copies|lookups?|renders?|re-?renders?|network calls?)>',
      '<(?:on|for|runs?|per) (?:each|every) (?:~ )?(?:call|request|iteration|render|row|frame|check|access|loop|invocation)>',
      '<(?:hot path|hot loop|memory (?:usage|footprint|overhead|pressure)|bundle size)>(?! being)',
      '<(?:quadratic|linear scan|full (?:table )?scan)>',
      '<(?:yavaş|performans)\\p{L}*.{0,30}<(?:kal|ol|sorun|etki|düş|olur)',
      '<her (?:istekte|seferinde|satırda|döngüde|çağrıda)',
      '<önbelle',
    ),
    b: re(
      '<premature(?:ly)? ?(?:optimi[sz])?',
      `<(?:${NEED_NOT}|don[’']t|really worth|not worth)>(?: ~){0,3} (?:optimi[sz]\\p{L}*|cach(?:e|ing)|micro-?optimi\\p{L}*)`,
      "<(?:performance|perf|speed) (?:is|does|isn[’']t|doesn[’']t)(?: not| n[’']t)?(?: ~)? (?:matter|critical|important|a concern|an issue|relevant)>",
      '<(?:fast|quick|cheap) enough>',
      "<(?:slow|slower|slows|expensive|costly)>.{0,50}<(?:worth it|is fine|acceptable|good enough|doesn[’']t matter)>",
      '<(?:not|far from) (?:a|any|on the|in the|on a) (?:hot|critical) (?:path|loop)',
      '<(?:erken|gereksiz) (?:optimizasyon|iyileştirme)',
      '<(?:yeterince|gayet) hızlı',
    ),
    not: re('<(?:tests?|ci|timeout)>.{0,60}<(?:took|takes|slow|slower|under load|timeout)>'),
  },
  {
    id: 'later',
    often: 0.23,
    name: ['Now or later', 'Şimdi mi, sonra mı'],
    title: ['Something is still open when the rest is ready', 'Gerisi hazırken bir şey hâlâ açık'],
    text: [
      'A change is good to go, except for one thing that could also be done afterwards.',
      'Bir değişiklik girmeye hazır, sonradan da yapılabilecek tek bir şey dışında.',
    ],
    ways: [
      {
        label: ['Finish it before it goes in', 'Girmeden önce bitir'],
        for: ['finish', 'detail'],
        against: ['today'],
      },
      {
        label: ['Let it in and do the rest later', 'Girsin, gerisi sonra yapılır'],
        for: ['today', 'speed', 'trust'],
        against: ['finish', 'detail'],
      },
    ],
    a: re(
      '<(?:before|until) (?:we |this |it |you )?(?:can |is |gets? )?(?:merg|land|ship)(?:e|ed|ing|s|ping|ped)?>',
      '<(?:do|fix|handle|address|finish|solve|resolve|change)(?: ~){0,3} (?:now|in this (?:pr|change|patch|mr))>(?! or)',
      "<(?:don[’']t|no|avoid|please don[’']t) (?:leave|leaving|add|adding|merge)(?: ~){0,4} (?:todo|todos|fixme)",
      '<(?:must|has to|have to|needs to) be (?:fixed|done|addressed|resolved|changed|removed) (?:before|first|now)',
      '^[\\[(*]*(?:blocker|blocking)[\\])*:]',
      '<(?:birleştirmeden|merge etmeden|mergelemeden|yayına almadan|girmeden) önce',
      "<(?:şimdi|bu pr[’']?(?:da|de)) (?:yapalım|düzeltelim|halledelim|çözelim|bitirelim)",
    ),
    b: re(
      '<(?:as a |in a |in |for a |separate |as )follow(?:ing)?[- ]?ups?>(?! (?:message|mail|e-?mail|question|request|call))',
      '<follow[- ]?up (?:pr|issue|ticket|change|patch|commit)>',
      '<(?:non|not)(?:[- ]an?)?[- ]?(?:blocker|blocking)>',
      "<(?:won[’']t|don[’']t want to|not going to|shouldn[’']t|doesn[’']t) (?:need to )?(?:hold|block) (?:this|the|it|up|merg)",
      "<(?:can|could|fine to|ok to|okay to|happy to|maybe|perhaps|let[’']s)(?: ~){0,5} (?:later|another time|in the future|in a (?:later|future|subsequent) (?:pr|change|patch|release|version|step))>",
      '<(?:later|future|subsequent|next) (?:pr|prs|pull request|patch|iteration)>',
      '<out of scope>',
      "<(?:don[’']t|do not|not|rather not|wouldn[’']t)(?: ~){0,6} in this (?:pr|change|mr|patch)>",
      `<(?:${FINE}|good enough|leave (?:it|this|that)(?: as is)?) for now>`,
      "<for now,? (?:it[’']s|this is|that[’']s|i think it[’']s)? ?(?:fine|ok|okay|good|enough)>",
      "<(?:sonra|sonraki|ayrı|başka) (?:bir )?(?:pr|iş|adım|sürüm)[’']?(?:da|de|ta|te)>.{0,20}<(?:bak|yap|hallet|düzelt|olur|kal|bırak)",
      '<(?:sonra|daha sonra|ileride) (?:bakarız|yaparız|hallederiz|düzeltiriz|bakılabilir|yapılabilir|da olur)',
      '<(?:engel|blocker|bloklayıcı) değil',
      '<şimdilik (?:kalsın|olur|iyi|yeter|böyle)',
    ),
    not: re('<(?:is|are) (?:that|this|it|these|those) (?:coming|planned|going|something)>'),
  },
  {
    id: 'ask_first',
    often: 0.25,
    name: ['Asking first', 'Önce sormak'],
    title: ['A step others may want a say in', 'Başkalarının da söz isteyebileceği bir adım'],
    text: [
      'There is more than one good way on, and somebody else may know more or have a wish.',
      'Birden çok iyi yol var, ve başka biri daha çok biliyor ya da bir şey istiyor olabilir.',
    ],
    ways: [
      {
        label: ['Talk it over first', 'Önce konuşulsun'],
        for: ['ask_who_knows', 'agreed', 'owner'],
        against: ['speed'],
      },
      {
        label: ['Leave it to whoever is doing it', 'Yapan kişiye bırak'],
        for: ['trust', 'by_oneself', 'speed'],
        against: ['agreed'],
      },
    ],
    a: re(
      '<(?:discuss|agree|align|decide|talk|settle)(?: ~){0,5} (?:first|before)>',
      '<(?:check|ask|confirm|sync|talk|coordinate|verify|align|double[- ]check(?:ing)?|checking|raise (?:this|it)) with (?:the |our |your |some )?(?:~ )?(?:team|owners?|maintainers?|others|design|security|infra|platform|product|group|sig|folks)>',
      '<(?:design doc|rfc|proposal|adr|discussion|an issue)>.{0,15}<(?:first|before)>',
      '<what do (?:others|people|we|folks|the others|the team)(?: all)? think',
      '<(?:see|hear|know) what (?:others|the team|the maintainers|people) (?:think|say|prefer)',
      "<(?:would|i[’']d) (?:like|love|want|appreciate|prefer)(?: ~){0,3} (?:second opinion|input from|to hear from|sign-?off)>",
      '<(?:opinions\\?|any thoughts from)',
      '<(?:önce|evvela) (?:konuş|sor|danış|tartış|karar)',
      '<(?:ekibe|takıma|sahibine|onlara) (?:soralım|danışalım|sorsak)',
      '<(?:siz|diğerleri|ekip) ne (?:der|düşünüyor)',
    ),
    b: re(
      "<(?:up to you|your call|your choice|your decision|i[’']ll leave (?:it|that|this) (?:up )?to you|leave (?:it|that) (?:up )?to you|i defer to|feel free to|whatever you (?:prefer|think)|as you (?:prefer|like|wish))>",
      "<if you(?:[’']d)? (?:prefer|want|like|wish)(?: to)?(?=[.,:;!?)]|$)",
      '<either (?:way|one|is) (?:is |works? |would be )?(?:fine|ok|okay|good|works|for me)',
      "<(?:don[’']t|no) (?:have )?(?:a |any )?(?:strong|hard) (?:opinions?|feelings?|preferences?)>",
      '<(?:sana|size) (?:bırak|kalmış)',
      '<(?:sen|siz) (?:bilirsin|karar ver|nasıl istersen)',
      '<(?:bana )?fark etmez',
    ),
  },
  {
    id: 'usual',
    often: 0.94,
    name: ['The usual way', 'Alışılmış yol'],
    title: [
      'A new way of doing what the rest already does',
      'Kalanının zaten yaptığını yeni bir yolla yapmak',
    ],
    text: [
      'A change is right in itself, and it does its job another way than the code around it.',
      'Değişiklik kendi başına doğru, ama işini çevresindeki koddan başka bir yolla yapıyor.',
    ],
    ways: [
      {
        label: ['Do it the way the rest does', 'Kalanı gibi yap'],
        for: ['usual', 'agreed', 'order'],
        against: ['new'],
      },
      { label: ['Let the new way in', 'Yeni yol girsin'], for: ['new', 'curious'], against: ['usual'] },
    ],
    a: re(
      "<(?:be|more|stay|for|keep (?:~ )?|isn[’']t|not|make (?:~ ){1,3}|use (?:~ )?) ?(?:consistent|consistency|consistently)>(?! (?:read|snapshot|state|hash))",
      '<(?:is|are|looks?|seems?|feels?|a bit|slightly|now) inconsistent>',
      '<inconsistent with>',
      '<(?:our|the|your|this|follow|usual|naming|repo|project|per|against|existing|code) (?:~ )?(?:conventions?|style ?guide)>',
      '<(?:follow|per|against|violates?|match) (?:the |our )?(?:~ )?guidelines?>',
      '<(?:more |not |un|un-)?idiomatic>',
      '<(?:we|this repo|this project|elsewhere|other (?:files|places|modules|tests|guides)) (?:(?:do|also|already|would|try to|use|have) )?(?:usually|always|normally|generally|typically|tend to|prefer(?: to)?) (?!happens)',
      '<(?:like|as|same as|match|matches|matching|mirror|mirrors|follow|following|similar to) (?:we do |is done |it is |in |how |what |the |all |other |our )+(?:others?|elsewhere|rest|surrounding|existing|sibling|neighbou?ring|everywhere else)>',
      '<(?:same|existing|usual|common|established|standard|similar) (?:pattern|style|approach|structure|format|ordering|convention)(?: ~)?(?: as| we| used| here| in|[.,?]|$)',
      '<(?:the )?same way (?:as|we)>',
      '<(?:in line|aligned?|aligning) with (?:the |our |other |how |what )',
      '<(?:diğer|öteki|kalan|öbür) (?:yer|dosya|kod|modül|test)\\p{L}*.{0,30}<(?:gibi|aynı|tutarlı|uysun)',
      '<(?:tutarlı|tutarsız)',
      '<(?:her zaman|genelde|genellikle|hep) (?:böyle|şöyle|bunu) ',
      '<aynı (?:kalıp|desen|yapı|düzen|biçim)\\p{L}* (?:kullan|olsun|izle|uy)',
    ),
    b: re(
      '<(?:like|prefer|love) (?:this|the|your) (?:new |other )(?:pattern|approach|way|style)',
      "<(?:no need|doesn[’']t (?:need|have)|not necessary) to (?:be consistent|match|follow|mirror)",
      '<(?:move|migrate|convert|switch) (?:the rest|everything|the others|all of them) (?:over )?to (?:this|the new)>',
      '<yeni (?:yol|yöntem|kalıp|yaklaşım)\\p{L}* (?:daha iyi|olsun|kalsın|geçelim)',
    ),
  },
  {
    id: 'edges',
    often: 0.95,
    name: ['What can go wrong', 'Ters gidebilecekler'],
    title: ['A case that may go wrong one day', 'Bir gün ters gidebilecek bir durum'],
    text: [
      'Somebody’s change works for what they thought of, and there is a case they did not think of.',
      'Birinin değişikliği düşündüğü durumlarda çalışıyor, ama düşünmediği bir durum var.',
    ],
    ways: [
      {
        label: ['Close the gap first', 'Önce o boşluğu kapat'],
        for: ['safety', 'proof', 'detail'],
        against: ['speed'],
      },
      {
        label: ['Leave it until it happens', 'Olana kadar kalsın'],
        for: ['speed', 'simple'],
        against: ['safety'],
      },
    ],
    a: re(
      '<what (?:happens|should happen|would happen|if|about (?:when|if|the case))>',
      '<(?:handles?|covers?|considers?|considering|miss(?:es|ing)?|about|an|this|these|one|another|for the|in the)(?: ~){0,3} (?:edge|corner)[- ]?cases?>',
      '<(?:can|could|will|would|may|might) (?:this |it |that |also |still |now |silently |never |the ~ )*(?:fail|fails|crash|throw|throws|raise|panic|break|race|leak|hang|deadlock|overflow|miss|be (?:null|nil|none|undefined|empty|missing|negative|zero|lost|stale|skipped|dropped))>',
      '<(?:fails|crashes|throws|panics|breaks|hangs|leaks|deadlocks|overflows|regresses|blows up|returns? (?:the )?(?:wrong|stale|nothing)|is lost|gets lost|never (?:runs|fires|returns|happens))>(?: (?:if|when|on|for|with|because|here|as|after|whenever|in)>|[.,:;]|$)',
      '<(?:race condition|data race|a race|memory leak|deadlock|off[- ]by[- ]one|undefined behaviou?r|not (?:atomic|thread[- ]safe|idempotent))>',
      '<(?:silently|swallow(?:s|ed|ing)?)>',
      '<(?:handle|handling|guard against|guard for|check for|checking if|account for|consider) (?:the |this |that |an? |any |also |¤ )*(?:case|cases|errors?|failures?|exceptions?|null|nil|none|is empty|empty|missing|timeouts?|situation)>',
      '<(?:when|if) (?:~ ){1,6}(?:is|are|be|becomes?|returns?) (?:null|nil|none|undefined|empty|missing|negative|zero|unset|blank|not (?:set|present|found|available|there))>',
      '<fail(?:s|ing)? (?:fast|early|loud(?:ly)?|right away)>',
      "<(?:i think |pretty sure |looks like )?(?:there(?:[’']s| is)|this is|this has|it[’']s) (?:a |an )?(?:~ )?(?:bug|regression|race|leak)>(?! (?:fix|report|tracker))",
      '<(?:null|boş|hata|eksik|sıfır|negatif)\\p{L}* (?:olursa|gelirse|dönerse|kalırsa)',
      '<ne olur(?:\\?| |$)',
      '<(?:patlar|patlıyor|çöker|çöküyor|kırılır|bozulur|takılır|sızdırır)>',
      '<(?:uç durum|yarış (?:durumu|koşulu))',
      '<hata\\p{L}* (?:yutul|yutuyor|yakalan|ele al)',
    ),
    b: re(
      "<(?:can[’']t|cannot|can never|should never|will never|won[’']t ever) (?:really |actually )?happen>",
      '<(?:too|so|very|extremely|quite|fairly) (?:rare|unlikely|improbable)>',
      `<(?:${NEED_NOT}|don[’']t)>(?: to)? (?:handle|guard|check for|worry about|defend|protect)`,
      '<let it (?:crash|fail|throw|blow up|raise|panic)>',
      '<(?:small|tiny|rare|unlikely|obscure|narrow|hypothetical) (?:edge|corner)[- ]?case>',
      '<(?:over|than) (?:supporting |handling )?(?:edge|corner)[- ]?cases>',
      '<(?:çok nadir|olması (?:çok )?zor|olmaz zaten|imkansız)',
    ),
    not: re(
      '<tests? (?:fail|fails|failing|failed)',
      '<(?:ci|build|lint|pipeline|check) (?:is |was )?(?:fail|broken|red)',
    ),
  },
  {
    id: 'simple',
    often: 0.94,
    name: ['How simple it is', 'Sadelik'],
    title: ['More machinery than the job needs today', 'İşin bugün gerektirdiğinden fazla düzenek'],
    text: [
      'A change does its job, with more parts than the job has.',
      'Değişiklik işini yapıyor, ama işin kendisinden çok parçası var.',
    ],
    ways: [
      {
        label: ['Take the simpler way', 'Daha sade yolu seç'],
        for: ['simple', 'speed'],
        against: ['long_run'],
      },
      {
        label: ['Keep the more general one', 'Daha genel olan kalsın'],
        for: ['long_run', 'free'],
        against: ['simple'],
      },
    ],
    a: re(
      '<(?:simplif(?:y|ied|ies|ication|ying)|simpler|yagni|over-?(?:engineer|complicat|abstract)\\p{L}*|overkill|convoluted|more concise)>',
      '<too (?:complex|complicated|clever|verbose|much (?:magic|indirection|abstraction)|generic|abstract)>',
      '<(?:keep|keeps|keeping) (?:it|this|things|the ~(?: ~){0,2}) (?:as )?simple',
      '<(?:do|did) (?:we|you)(?: ~)? need (?:this|that|these|the|both|all|another)>',
      '<why (?:do |are |is |does )?(?:we |you |there |it |this )?(?:~ )?(?:need|needs|needed|necessary|required)>(?! to (?:be|handle|check))',
      '<(?:is|are|was|were) (?:this|that|it|these|they|the ~|¤)(?: ~)? (?:needed|necessary|required|worth it)(?: anymore| any more| at all| here)?\\?',
      "<(?:not|isn[’']t|aren[’']t|no longer|shouldn[’']t be) (?:~ )?(?:needed|necessary|required)(?: anymore| any more| at all| here| now)?(?:[.,;!?)]|$| since| because| as| if| -)",
      '<(?:is|are|seems?|looks?|feels?) (?:~ )?(?:unnecessary|redundant|superfluous)>',
      '<unnecessary (?:~ )?(?:abstraction|layer|indirection|wrapper|complexity|class|variable|check|condition|step|parameter|function|import|change|code)>',
      '<avoid (?:the |this |an? )?(?:extra|additional|unnecessary|intermediate) (?:~ )?(?:function|layer|class|abstraction|variable|wrapper|step|parameter|indirection)>',
      '<(?:can|could) (?:(?:we|this|it) (?:just|simply|be (?:just|simply))|you just) (?!need)',
      '<(?:why not|maybe|could|can|should|would it be)(?: ~)? (?:just|simply) (?:use|return|call|do|pass|remove|drop|be|have|inline|make)>',
      '<(?:basitleştir|sadeleştir)',
      '<(?:daha|çok daha) (?:basit|sade)',
      '<(?:fazla|gereksiz|aşırı) (?:karmaşık|karışık|soyut|katman)',
      '<(?:buna|bu) .{0,20}<gerek (?:var mı|yok)',
    ),
    b: re(
      '<(?:make|making) (?:this|it|the ~)(?: ~)? (?:generic|general|configurable|extensible|flexible|reusable)>',
      '<(?:more|bit more) (?:generic|flexible|extensible|future[- ]proof|reusable)>',
      "<(?:we[’']ll|we will|we might|we may) (?:~ )?(?:need|want) (?:this|it|that|to)(?: ~){0,4} (?:later|soon|future|next)>",
      '<(?:daha )?(?:genel|esnek|ayarlanabilir) (?:yap|ol|hale)',
    ),
  },
  {
    id: 'verdict',
    often: 0.5,
    name: ['Letting a change in', 'Değişikliği içeri almak'],
    title: ['A change that is good and not quite finished', 'İyi ama tam bitmemiş bir değişiklik'],
    text: [
      'You have something to say about a colleague’s change, and it is yours to hold or to let in.',
      'Bir arkadaşının değişikliği hakkında söyleyeceğin var, ve onu bekletmek de içeri almak da senin elinde.',
    ],
    ways: [
      {
        label: ['Hold it until it is changed', 'Değişene kadar beklet'],
        for: ['detail', 'proof', 'finish'],
        against: ['speed', 'trust'],
      },
      {
        label: ['Let it in with a remark', 'Bir not düş, girsin'],
        for: ['speed', 'trust', 'today'],
        against: ['detail'],
      },
    ],
    a: [],
    b: [],
  },
];
export const reviewRule: ReadonlyMap<string, ReviewRule> = new Map(REVIEWS.map((r) => [r.id, r]));
const LATER = reviewRule.get('later')!;
export const kindName = (k: string, l: 'en' | 'tr'): string =>
  (reviewRule.get(k)?.name ?? ['Everything else', 'Kalan her şey'])[l === 'tr' ? 1 : 0];

const IN_CODE = ` ${CODE} `;
/**
 * A remark without what is not the writer's own words: code, suggestions, quotes, links, names of people. Nothing of those is looked at
 * again after this, and nothing of them can be sent, because it is gone.
 */
export function wordsOf(body: string): string {
  return body
    .normalize('NFC')
    .slice(0, 8000)
    .replace(/\r/g, '')
    .replace(/(```|~~~)[\s\S]*?(\1|$)/g, '\n')
    .replace(/<!--[\s\S]*?(-->|$)/g, ' ')
    .replace(/^(?: {4}|\t)(?![-*\d]).*$/gm, '')
    .replace(/^\s*>.*$/gm, '')
    .replace(/<details>[\s\S]*?(<\/details>|$)/gi, ' ')
    .replace(/\*?\[View changes since[^\]]*\]\([^)]*\)\*?/gi, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/``[^\n]*?``|`[^`\n]*`/g, IN_CODE)
    .replace(/\bhttps?:\/\/\S+/gi, ' ')
    .replace(/<[^>\n]{1,80}>/g, ' ')
    .replace(/(^|[\s(,])@[\w-]+(?:\/[\w-]+)?/g, '$1')
    .replace(/\*\*|__|~~/g, '');
}
/** One remark, a sentence at a time. */
export const sentencesOf = (words: string): string[] =>
  words
    .split(/\n+|(?<=[.!?…])\s+(?=[\p{Lu}"“(])/u)
    .map((s) =>
      s
        .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter((s) => /\p{L}{2}/u.test(s));
const PRAISE = re(
  '^(?:nice|great|good (?:catch|idea|point|call|work|job|stuff|one)|love|lovely|cool|awesome|lgtm|thanks|thank you|thx|ty|neat|perfect|excellent|well done|sgtm|makes sense|agreed|ack|\\+1|eline sağlık|güzel|harika|teşekkür\\p{L}*|süper)>[^?]{0,60}$',
  // these begin an ordinary sentence as well (“no need for a test”), so here they have to stand alone
  '^(?:i agree|agree|done|fixed|yes|yep|yeah|no|nope|ok|okay|sure|right|sorry|ah|oh|tamam|evet|hayır|olur|anladım)(?:$|[.,!;:](?! ?(?:but|so|then|ama|o zaman)>)[^?]{0,60}$| (?:thanks|thank you|problem|worries|sounds good|done)>)',
);
const ASKS = re(
  '[?]',
  "<(?:can|could|should|please|let[’']s|maybe|perhaps|consider|would|prefer|suggest|needs?|worth|rather|instead|i[’']d|nit|lütfen|belki|bence|olsa|olmalı|gerek|lazım)>",
);
/** A long sentence that asks for nothing tells how something works, and the words of a rule are in it by chance. How something breaks is told at length. */
const asks = (s: string): boolean => ASKS.some((p) => p.test(s));
const rambles = (s: string): boolean => s.split(' ').length > 18 && !asks(s);
export type Left =
  | /** only code, a suggestion or a quote */ 'no_words'
    /** thanks, agreement, an answer */
  | 'no_choice'
  /** about something these rules do not know */
  | 'not_understood'
  /** it asks for a thing and waves it through in one breath */
  | 'both_ways';
export interface Reading {
  kind: ReviewKind;
  /** a: they asked for it. b: they let it go without. */ way: 'a' | 'b';
  because?: string;
}
/** What one remark was about and which way they went, or why it could not be told. */
export function readRemark(body: string): Reading | { left: Left } {
  const words = wordsOf(body);
  const all = sentencesOf(words);
  if (!all.length) return { left: 'no_words' };
  const said = all.filter((s) => !PRAISE.some((p) => p.test(s)));
  if (!said.length) return { left: 'no_choice' };
  // a long remark is mostly the story of a bug, and every rule has words that stand in one by chance. So a long one counts for how it
  // begins and for what it asks at the end, and only a gap may be told of further on
  const long = words.split(/\s+/).length > 45;
  const at = (i: number): boolean => !long || !i || (i === said.length - 1 && asks(said[i]!));
  const says = said.length > 4 ? [...said.slice(0, 3), said.at(-1)!] : said;
  const because = becauseOf(words);
  const read = (kind: ReviewKind, way: 'a' | 'b'): Reading => ({
    kind,
    way,
    ...(because ? { because } : {}),
  });
  // whatever was asked for, the same remark says it can wait
  const waits = says.some((s) => LATER.b.some((p) => p.test(s)) && !LATER.not!.some((p) => p.test(s)));
  for (const s of says)
    for (const r of REVIEWS) {
      if (r.id === 'verdict' || r.not?.some((p) => p.test(s))) continue;
      if (r.id !== 'edges' && (!at(said.indexOf(s)) || (r.id !== 'later' && rambles(s)))) continue;
      const b = r.b.some((p) => p.test(s));
      // a rule's second way is worded narrowly (“no need for a test”), and its first would match the same words, so the second is asked first
      if (!b && !r.a.some((p) => p.test(s))) continue;
      if (!b && waits) return read('later', 'b');
      if (!b && says.some((x) => x !== s && r.b.some((p) => p.test(x)))) return { left: 'both_ways' };
      return read(r.id, b ? 'b' : 'a');
    }
  return { left: 'not_understood' };
}
const WHY =
  /(?<![\p{L}\p{N}_])(because(?! of (?:that|this)\b)|otherwise|so that|since (?=we|it|this|the|they|you|that|there|our|these|most|every|all|some|people|users)|or else|to avoid|in case|çünkü|yoksa|aksi (?:halde|takdirde))(?![\p{L}\p{N}_])[\s,:]*([^\n]+)/iu;
/** The reason they gave, if they gave one: the rest of the sentence after “because”, short, with the code taken out. */
export function becauseOf(words: string): string | undefined {
  for (const s of sentencesOf(words)) {
    const m = WHY.exec(s);
    if (!m) continue;
    let rest = m[2]!
      .replaceAll(CODE, '…')
      // names out of the code stay behind too, also where nobody marked them as code
      .replace(/\S*(?:\p{Ll}\p{Lu}|_|\(\)|::|->|=>|\p{L}\.\p{L})\S*/gu, '…')
      .replace(/(?:…\s*)+/g, '… ')
      .replace(/\s+/g, ' ')
      .trim();
    rest = rest.split(/(?<=[.!?;])\s/)[0]!.replace(/[\s.,;:!?*_)\]]+$/, '');
    if (rest.length > 140) rest = rest.slice(0, 140).replace(/\s+\S*$/, '') + ' …';
    // what is mostly code or too short to say anything is no reason in their words
    if ((rest.match(/\p{L}{2,}/gu) ?? []).length < 3) continue;
    return `${m[1]!.toLowerCase().trim()} ${rest}`;
  }
  return undefined;
}

export interface ReviewIn {
  /** what GitHub calls it, so that the same one is never learnt from twice */ id: string;
  state: 'APPROVED' | 'CHANGES_REQUESTED' | 'COMMENTED' | 'DISMISSED' | 'PENDING';
  body: string;
  at: string;
  repo: string;
  on: string;
  /** which change it was on, so that remarks on the same one are known to belong together. It stays on their computer. */ change?: string;
  remarks: { id: string; body: string; at: string }[];
}
export interface Learnt {
  /** what it came from, as it is called where it came from */ from: string;
  kind: ReviewKind;
  way: 'a' | 'b';
  at: string;
  project: string;
  on: string;
  change?: string;
  because?: string;
}
export interface ReadCounts {
  reviews: number;
  remarks: number;
  /** choices in all, and how many of them are a change held or let in, which no single remark stands for */ understood: number;
  verdicts: number;
  left: Record<Left | 'silent' | 'no_verdict', number>;
}
/**
 * Reviews in, settled forks out. A remark gives at most one, and a review one more when it held the change or let it in with something
 * said: both ways were open then. An approval without a word gives none, because nothing in it says what else there was to choose.
 */
export function readReviews(all: ReviewIn[]): { learnt: Learnt[]; counts: ReadCounts } {
  const learnt: Learnt[] = [];
  const counts: ReadCounts = {
    reviews: all.length,
    remarks: 0,
    understood: 0,
    verdicts: 0,
    left: { no_words: 0, no_choice: 0, not_understood: 0, both_ways: 0, silent: 0, no_verdict: 0 },
  };
  for (const r of all) {
    const head = { project: r.repo, on: r.on, ...(r.change ? { change: r.change } : {}) };
    const said = [...(r.body.trim() ? [{ id: `${r.id}:body`, body: r.body, at: r.at }] : []), ...r.remarks];
    let asked = 0;
    for (const x of said) {
      counts.remarks++;
      const got = readRemark(x.body);
      if ('left' in got) {
        counts.left[got.left]++;
        // a suggestion with no words around it still asks for something to be changed
        if (got.left !== 'no_choice') asked++;
        continue;
      }
      asked++;
      learnt.push({
        from: x.id,
        kind: got.kind,
        way: got.way,
        at: x.at,
        ...head,
        ...(got.because ? { because: got.because } : {}),
      });
    }
    if (r.state === 'CHANGES_REQUESTED' || (r.state === 'APPROVED' && asked))
      learnt.push({
        from: r.id,
        kind: 'verdict',
        way: r.state === 'APPROVED' ? 'b' : 'a',
        at: r.at,
        ...head,
      });
    else counts.left[r.state === 'APPROVED' ? 'silent' : 'no_verdict']++;
  }
  counts.understood = learnt.length;
  counts.verdicts = learnt.filter((x) => x.kind === 'verdict').length;
  return { learnt, counts };
}
/**
 * What reviewers in general ask for: the share of each kind among the 604 asks these rules found in 3,467 public remarks on 42 open
 * projects (December 2026), each kind starting with one. That somebody asks for tests says little, since most people do. That they ask
 * for them more often than others do says a good deal, and this is what it is held against. A change held or let in is no ask.
 */
export const ASKED: Readonly<Partial<Record<ReviewKind, number>>> = {
  edges: 0.298,
  simple: 0.167,
  explain: 0.127,
  tests: 0.121,
  usual: 0.063,
  reuse: 0.056,
  names: 0.034,
  size: 0.026,
  leftovers: 0.023,
  fast: 0.021,
  way_back: 0.019,
  later: 0.014,
  visible: 0.011,
  exact: 0.008,
  secure: 0.005,
  dependency: 0.003,
  ask_first: 0.003,
};
const ASKS_FOR = Object.entries(ASKED) as [ReviewKind, number][];
/** Something else reviewers in general ask for, as often as they do. The remark's own key draws it, so that the same past always says the same. */
export function besides(key: string, kind: string): ReviewKind {
  const others = ASKS_FOR.filter(([k]) => k !== kind);
  let u = ((parseInt(key.slice(0, 8), 16) || 0) / 2 ** 32) * others.reduce((a, [, p]) => a + p, 0);
  return (others.find(([, p]) => (u -= p) < 0) ?? others.at(-1)!)[0];
}
/** How many of one kind are kept to see which way somebody goes: the newest, whichever way it was, or the rare one would look common. */
export const PER_KIND = 12;
/** How many asks are kept to see what somebody asks for at all: the newest, whatever they were about. Older ones say who they were. */
export const PER_PERSON = 120;
/** What a point learns from: `ways` is which way they went once it came to that, and `asks` is what it came to at all. Many are in both. */
export function teaches<T extends { kind: string; way: string; at: string }>(
  all: T[],
): { ways: T[]; asks: T[] } {
  const newest = [...all].sort((a, b) => b.at.localeCompare(a.at));
  const n = new Map<string, number>();
  return {
    ways: newest.filter((x) => {
      const c = (n.get(x.kind) ?? 0) + 1;
      n.set(x.kind, c);
      return c <= PER_KIND;
    }),
    asks: newest.filter((x) => x.way === 'a' && x.kind in ASKED).slice(0, PER_PERSON),
  };
}
/** Every one of them that is of any use, the newest first. The twentieth time somebody lets a name go says little the first ones did not. */
export function worthKeeping<T extends { kind: string; way: string; at: string }>(all: T[]): T[] {
  const { ways, asks } = teaches(all);
  return [...new Set([...ways, ...asks])].sort((a, b) => b.at.localeCompare(a.at));
}
/** The fork a reading stands for, in the shape an agent describes one in. */
export function forkOf(
  kind: string,
  l: 'en' | 'tr' = 'en',
): {
  title: string;
  text: string;
  options: { label: string; for: string[]; against: string[] }[];
  heavy: boolean;
  often: number;
} | null {
  const r = reviewRule.get(kind);
  if (!r) return null;
  const i = l === 'tr' ? 1 : 0;
  return {
    title: r.title[i],
    text: r.text[i],
    options: r.ways.map((w) => ({ label: w.label[i], for: w.for, against: w.against })),
    heavy: !!r.heavy,
    often: r.often,
  };
}
/** Which kind a fork is of, as an agent has put it: its title first, then everything else it says, and last the words it gave for each way. */
export function kindOfFork(f: {
  title: string;
  text?: string;
  options: { label: string; for?: string[]; against?: string[] }[];
}): Kind {
  const words = f.options.flatMap((o) => [...(o.for ?? []), ...(o.against ?? [])]);
  for (const s of [
    f.title,
    f.options.map((o) => o.label).join(' . '),
    f.text ?? '',
    words.join(' . ').replaceAll('_', ' '),
  ])
    for (const r of REVIEWS) {
      if (TOPIC[r.id]?.some((p) => p.test(s))) return r.id;
    }
  return 'other';
}
/** What a fork is about, in fewer words than a remark needs: here it only has to be named, and not which way somebody went. */
const TOPIC: Partial<Record<ReviewKind, RegExp[]>> = {
  secure: re(
    '<(?:security|secure|auth|authentication|authorization|permissions?|secrets?|passwords?|credentials?|tokens?|encrypt\\p{L}*|saniti[sz]\\p{L}*|injection|güvenlik|yetki|şifre|parola)>',
  ),
  way_back: re(
    '<(?:feature[- ]flag|flag|behind a switch|way back|roll ?back|rollout|backwards?[- ]?compat\\p{L}*|breaking|deprecat\\p{L}*|migration|migrate|legacy|geri al\\p{L}*|geriye|göç)>',
  ),
  tests: re('<(?:tests?|testing|coverage|regression|test\\p{L}*)>'),
  dependency: re(
    '<(?:dependenc(?:y|ies)|library|libraries|package|packages|third[- ]party|kütüphane\\p{L}*|paket\\p{L}*|bağımlılık\\p{L}*)>',
  ),
  size: re(
    '<(?:split|one (?:pr|change)|separate (?:pr|change|commit)|pull request|scope|böl\\p{L}*|kapsam)>',
  ),
  leftovers: re(
    '<(?:dead code|unused|clean ?up|remove (?:the )?old|leftovers?|kullanılmayan|temizl\\p{L}*)>',
  ),
  reuse: re('<(?:duplicat\\p{L}*|re-?use|shared|extract|helper|copy|tekrar\\p{L}*|ortak)>'),
  names: re('<(?:name|names|naming|rename|isim\\p{L}*|adlandır\\p{L}*)>'),
  explain: re(
    '<(?:docs?|documentation|readme|comments?|changelog|explain|belge\\p{L}*|doküman\\p{L}*|açıklama\\p{L}*|yorum\\p{L}*)>',
  ),
  exact: re('<(?:types?|typed|typing|schema|strict|tip|tipler|şema)>'),
  visible: re(
    '<(?:logs?|logging|metrics?|alerts?|monitor\\p{L}*|error message|warning|uyarı\\p{L}*|kayıt tut\\p{L}*)>',
  ),
  fast: re(
    '<(?:performance|perf|cach\\p{L}*|slow|latency|index|optimi[sz]\\p{L}*|performans|önbellek\\p{L}*|yavaş)>',
  ),
  later: re(
    '<(?:later|follow[- ]?up|now or|postpone|defer|ship (?:it )?now|todo|sonra|ertele\\p{L}*|şimdilik)>',
  ),
  ask_first: re('<(?:ask|discuss|agree|consult|owner|approval|sor\\p{L}*|danış\\p{L}*|onay)>'),
  usual: re(
    '<(?:convention|conventions|pattern|style|consistent|consistency|standard|existing way|alışılmış|tutarlı\\p{L}*|kalıp)>',
  ),
  edges: re(
    '<(?:error|errors|edge cases?|exception|failure|fails?|retry|retries|time ?out|does(?:n.t| not) (?:answer|respond)|null|empty|race|validation|validate|hata\\p{L}*|uç durum\\p{L}*)>',
  ),
  simple: re(
    '<(?:simple|simpler|simplify|abstraction|generic|refactor|complex\\p{L}*|basit\\p{L}*|sade\\p{L}*|genel|soyut\\p{L}*)>',
  ),
  verdict: re('<(?:merge|approve|review|hold|birleştir\\p{L}*|onayla\\p{L}*)>'),
};
