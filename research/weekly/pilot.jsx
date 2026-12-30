import { createRoot } from 'react-dom/client';
import { useState, useRef, useEffect } from 'react';
import { Decide } from './Decide';
import { empty } from './memory';
import { enrollment } from './weekStudy';
import { labelTime, duration } from './decision';

const key = 'forenod.offline.week.personal.v1';
const starter = typeof __PRIVATE_START__ === 'undefined' ? null : __PRIVATE_START__;
function openPrivate() {
  const prev = localStorage.getItem(key);
  if (prev) return JSON.parse(prev);
  if (!starter) return empty('Ben');
  localStorage.setItem(key, JSON.stringify(starter));
  return starter;
}
function Pilot() {
  const [profile, set] = useState(openPrivate);
  const current = useRef(profile);
  const [status, note] = useState(''),
    [now, tick] = useState(Date.now),
    [cal, show] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  function change(changeProfile) {
    const next = changeProfile(current.current);
    if (!next || next === current.current) return false;
    try {
      localStorage.setItem(key, JSON.stringify(next));
      current.current = next;
      set(next);
      tick(Date.now());
      note('Bu tarayıcıya kaydedildi.');
      return true;
    } catch {
      note('Depolama izni gerekli. Kaydedilemedi.');
      return false;
    }
  }
  const active = enrollment(profile);
  const first = profile.items.find((n) => n.decision && !n.decision.outcome);
  return (
    <main className="forenodDesk">
      <header className="local">
        <strong>Forenod · Kişisel pilot</strong>
        <p>
          Bu kopya çevrimdışı çalışır. Veriler bu tarayıcıda ve bu dosya yolunda kalır. Canlı hesaba, e-postaya veya telefon
          takvimine eşitlenmez. Sonuç günü dosyayı aynı yerde tekrar aç.
        </p>
        {!active && (
          <p>
            Başlamak için “Forenod’u kendi planlarında sına” bölümünde “İkisi de, farklı planlarda” seç. İlk işinde kendi
            tahminini yaz. Sonraki ayrı bir işte mesajı sına.
          </p>
        )}
        {active && first?.decision?.study?.mode === 'forecast' && (
          <section>
            <p>
              <strong>{first.title}</strong>
            </p>
            <p>
              Tahminin %{Math.round(first.decision.study.self * 100)} · Sonuç {labelTime(first.decision.study.due)} · Model
              tahmini sonuçtan sonra açılır.
            </p>
            <p>
              {first.decision.draft.ways
                .map((way, i) => way.name + ' · ' + duration(first.decision.available[i]))
                .join(' / ')}
            </p>
          </section>
        )}
        {profile.items.length > 0 && (
          <button onClick={() => show(!cal)}>{cal ? 'Blokları gizle' : 'Çalışma bloklarını göster'}</button>
        )}
        <span role="status">{status}</span>
        {cal && (
          <section>
            <h3>Yerel çalışma blokları</h3>
            {profile.items
              .filter((i) => i.kind === 'events')
              .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
              .map((i) => (
                <p key={i.id}>
                  {labelTime(Date.parse(i.at))} · {duration(i.long)} · {i.title}
                </p>
              ))}
            <button onClick={() => show(false)}>Kapat</button>
          </section>
        )}
      </header>
      <div id="root">
        <Decide
          profile={profile}
          now={now}
          sample={false}
          options={[]}
          change={change}
          calendar={() => {
            show(true);
            window.scrollTo(0, 0);
          }}
        />
      </div>
    </main>
  );
}
const mount = document.querySelector('#mount');
try {
  const stored = localStorage.getItem(key);
  if (stored) JSON.parse(stored);
  createRoot(mount).render(<Pilot />);
} catch {
  mount.textContent = 'Tarayıcı yerel kayda izin vermiyor veya kayıt okunamadı. Verilerin üzerine yazılmadı.';
}
