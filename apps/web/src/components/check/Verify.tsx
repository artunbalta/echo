'use client';

import { useRef, useState } from 'react';
import { verifyExport, type Report } from '@forenod/record';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { tell } from '@/lib/tell';
import { published, Result } from './Check';
import p from '@/components/Paper.module.css';
import s from './Check.module.css';

/** A file is read and checked on this device. Nothing is uploaded. */
export default function Verify({ lang }: { lang: Lang }) {
  const t = sayIn(lang);
  const [got, setGot] = useState<Report | null>(null);
  const [name, setName] = useState('');
  const [bad, setBad] = useState('');
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  const read = async (f?: File | null) => {
    if (!f || busy) return;
    setBusy(true);
    setBad('');
    setGot(null);
    setName(f.name);
    try {
      if (f.size > 200_000_000) throw { code: 'big' };
      const [text, pub] = await Promise.all([f.text(), published()]);
      await new Promise((x) => setTimeout(x, 30));
      const r = verifyExport(text, pub.keys, pub.roots);
      if (!r.events) throw { code: 'empty' };
      setGot(r);
      tell('verify_used');
    } catch (e: any) {
      setBad(
        e.code === 'big'
          ? t(
              'This file is too large to check in a browser. Use forenod verify.',
              'Bu dosya tarayıcıda denetlenemeyecek kadar büyük. forenod verify kullan.',
            )
          : e.code
            ? e.code === 'empty'
              ? t('This isn’t a Forenod record.', 'Bu bir Forenod kaydı değil.')
              : oops(e.code, lang, e.message)
            : t('This isn’t a Forenod record.', 'Bu bir Forenod kaydı değil.'),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <button
        type="button"
        className={s.drop}
        data-over={over || undefined}
        onClick={() => pick.current?.click()}
        disabled={busy}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void read(e.dataTransfer.files[0]);
        }}
      >
        <span>
          {busy
            ? t('Checking', 'Denetleniyor')
            : name
              ? t('Another file', 'Başka bir dosya')
              : t('Drop a record here, or choose one.', 'Bir kaydı buraya bırak ya da seç.')}
        </span>
        <small>{name || 'forenod-record.jsonl'}</small>
      </button>
      <input
        ref={pick}
        type="file"
        accept=".jsonl,.json,.txt"
        hidden
        onChange={(e) => {
          void read(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {got && (
        <div className={s.out}>
          <Result got={got} lang={lang} />
        </div>
      )}
      {bad && (
        <p className={p.bad} role="alert">
          {bad}
        </p>
      )}
    </div>
  );
}
