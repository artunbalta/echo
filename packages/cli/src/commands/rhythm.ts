import { beats, forgetRhythm, learn, rhythmFile, soon, waits, within, type Wait } from '../rhythm.ts';
import { config, setConfig } from '../store.ts';
import { bold, dim, interactive, lang, ok, say, t, table, yes } from '../ui.ts';

/** Fewer than this and no time is said: the middle of three answers says nothing about anybody. */
const ENOUGH = 20;
/** How soon a file is changed is said of those that were, so a few will do. */
const SOME = 8;
const time = (s: number): string => {
  const tr = lang() === 'tr';
  if (s < 90) {
    const n = String(s < 10 ? Math.round(s * 10) / 10 : Math.round(s));
    return tr ? `${n.replace('.', ',')} sn` : `${n} s`;
  }
  if (s < 5400) return `${Math.round(s / 60)} ${tr ? 'dk' : 'min'}`;
  return `${(s / 3600).toFixed(1)} ${tr ? 'sa' : 'h'}`;
};
const what = (): string =>
  t(
    'Forenod can also learn how you work with your agent, from times alone: how long before you answer it, when you stop it, what you take back, what you change by hand. Only when, and which of these. No code, no command, no file name, not a word you write. It stays in one file on this computer, and nothing is decided by it.',
    'Forenod, ajanınla nasıl çalıştığını da yalnız zamanlardan öğrenebilir: ona ne kadar sonra cevap verdiğini, nerede durdurduğunu, neyi geri aldığını, neyi elle düzelttiğini. Yalnız ne zaman ve hangisi. Kod yok, komut yok, dosya adı yok, yazdığın tek kelime yok. Bu bilgisayarda tek bir dosyada kalır ve hiçbir karar buna göre verilmez.',
  );

export async function rhythm(word?: string): Promise<number> {
  const on = config()?.rhythm === true;
  if (word === 'forget') {
    forgetRhythm();
    ok(t('Deleted. Nothing of it was anywhere else.', 'Silindi. Başka hiçbir yerde yoktu.'));
    return 0;
  }
  if (word === 'off') {
    setConfig((c) => void (c.rhythm = false));
    ok(
      t(
        'Off. What was noted is still on this computer: forenod rhythm forget deletes it.',
        'Kapalı. Yazılanlar bu bilgisayarda duruyor: forenod rhythm forget onları siler.',
      ),
    );
    return 0;
  }
  if (word === 'on' || (!on && word === undefined && interactive())) {
    say(what());
    say();
    if (word !== 'on' && !(await yes(t('May it?', 'Öğrensin mi?'), { dflt: false }))) return 0;
    setConfig((c) => void (c.rhythm = true));
    ok(t(`On. It is written to ${rhythmFile()}`, `Açık. Şuraya yazılır: ${rhythmFile()}`));
    return 0;
  }
  if (word !== undefined) {
    say('forenod rhythm [on|off|forget]');
    return 1;
  }
  const all = beats();
  if (!all.length) {
    say(on ? t('On, and nothing has happened yet.', 'Açık, ama daha bir şey olmadı.') : what());
    if (!on) say(dim('forenod rhythm on'));
    return 0;
  }
  const { answer, next, stop, hand } = waits(all),
    by = hand.flatMap((x) => (x.ended ? [x.w] : [])).sort((x, y) => x - y),
    soonest = by[by.length >> 1] ?? 0,
    n = (k: string) => all.filter((b) => b.k === k).length,
    days = new Set(all.map((b) => new Date(b.t).toDateString())).size;
  say(
    bold(
      t('How you work with your agent, from times alone', 'Ajanınla nasıl çalıştığın, yalnız zamanlardan'),
    ),
  );
  say(dim(t(`${days} days, ${n('said')} messages of yours`, `${days} gün, ${n('said')} mesajın`)));
  say();
  const often = (w: Wait[]): string => {
    const r = learn(w);
    if (r.ended < ENOUGH)
      return dim(t(`too few to say: ${r.ended} of ${ENOUGH}`, `söylemek için az: ${r.ended} / ${ENOUGH}`));
    const half = within(r, 0.5),
      most = within(r, 0.9);
    return half === null
      ? t('less than half of the time within two hours', 'iki saat içinde yarısından azı')
      : `${t(`within ${time(half)} half of the time`, `yarısı ${time(half)} içinde`)}${most === null ? '' : t(`, within ${time(most)} nine times in ten`, `, onda dokuzu ${time(most)} içinde`)}`;
  };
  const a = learn(answer),
    rows = [[t('You answer it', 'Cevap verirsin'), often(answer)]];
  if (a.ended >= ENOUGH) {
    const waited = within(a, 0.9) ?? 600;
    rows.push([
      t(`After ${time(waited)} without one`, `${time(waited)} cevap yoksa`),
      t(
        `${Math.round(100 * soon(a, waited, 60))} in 100 that it comes in the next minute`,
        `bir dakika içinde gelme ihtimali 100’de ${Math.round(100 * soon(a, waited, 60))}`,
      ),
    ]);
  }
  rows.push(
    [t('You write to it again', 'Ona yeniden yazarsın'), often(next)],
    [
      t('You stopped it', 'Durdurdun'),
      t(
        `${n('stop')} of ${stop.length} times it worked`,
        `${stop.length} çalışmasının ${n('stop')} tanesinde`,
      ),
    ],
    [
      t('You took back', 'Geri aldın'),
      t(
        `${n('back')} of ${n('wrote')} files it wrote`,
        `yazdığı ${n('wrote')} dosyanın ${n('back')} tanesini`,
      ),
    ],
    [
      t('You changed by hand', 'Elle düzelttin'),
      n('hand') < SOME
        ? t(`${n('hand')} of them`, `${n('hand')} tanesini`)
        : t(
            `${n('hand')} of them, half of those within ${time(soonest)}`,
            `${n('hand')} tanesini, bunların yarısını ilk ${time(soonest)} içinde`,
          ),
    ],
  );
  table(rows);
  say();
  say(
    dim(
      t(
        `${on ? 'forenod rhythm off stops it' : 'It is off'}, forenod rhythm forget deletes it. Nothing is decided by it.`,
        `${on ? 'forenod rhythm off durdurur' : 'Şu an kapalı'}, forenod rhythm forget siler. Hiçbir karar buna göre verilmez.`,
      ),
    ),
  );
  return 0;
}
