import { useState, useRef, useEffect, useCallback, type ComponentProps } from 'react';
import { UsersRound, NotebookPen, X, ArrowLeft, ChevronRight, MapPin } from 'lucide-react';
import { ServedLang } from '@/lib/servedLang';
import Village from '@/components/planet/ParcelVisit';
import { Play } from './Play';
import { NoPicture } from './NoPicture';
import { canDrawVillage } from '@/lib/canDraw';
import { circleLayer, type Circle, type Speech } from './circle';
import { type Profile, type Item, canPlay, neighbors, kinds } from './memory';
import { either, tongue } from './tongue';

export default function PersonalWorld({
  village,
  profile,
  sample,
  scene,
  select,
  save,
  exit,
}: {
  village: ComponentProps<typeof Village>;
  profile: Profile;
  sample: boolean;
  scene: string;
  select: (id: string) => void;
  save: (i: Item) => boolean;
  exit: () => void;
}) {
  const [dark, shade] = useState(() => !canDrawVillage(true));
  const [panel, open] = useState<'people' | 'stories' | 'profile' | ''>('');
  const [chosen, focus] = useState(''),
    [call, recall] = useState(0);
  const people = profile.items.filter((n) => n.kind === 'people');
  const stories = profile.items.filter(canPlay);
  const n = stories.find((i) => i.id === scene);
  const links = n ? neighbors(profile, n) : [];
  const friends = links.filter((i) => i.kind === 'people' && i.id !== 'me');
  const contact = people.find((i) => i.id === chosen);
  const who = n ? friends.find((i) => i.id === chosen) || friends[0] : contact;
  const related = contact ? neighbors(profile, contact).filter((i) => i.id !== 'me') : [];
  const place = links.find((i) => i.kind === 'places')?.title;
  const cast = n ? (friends.length ? friends : [{ id: 'visitor', title: either('Companion', 'Yol arkadaşı') }]) : people;
  const actors = [...(who ? [who] : []), ...cast.filter((x) => x !== who)]
    .slice(0, 3)
    .map(({ id, title }) => ({ id, title }));
  const ref = useRef<Circle>({ people: [], call: 0, meet: () => {} });
  const layer = useCallback(() => circleLayer(() => ref.current), []);
  const speak = useCallback((s?: Speech) => {
    ref.current.speech = s;
  }, []);
  function enter(id: string) {
    open('');
    select(id);
    recall((x) => x + 1);
  }
  function meet(id: string) {
    if (id === 'visitor') return;
    select('');
    focus(id);
    open('profile');
  }
  useEffect(() => {
    Object.assign(ref.current, { people: actors, meet, call, active: who?.id ?? actors[0]?.id });
  });
  function menu(t: 'people' | 'stories') {
    select('');
    open(panel === t ? '' : t);
  }
  function close() {
    open('');
    select('');
  }
  return (
    <div className="personalWorld">
      {dark ? (
        <NoPicture what={either('The village', 'Köy')} again={() => shade(!canDrawVillage(true))} />
      ) : (
        <div className="villageHolder" data-village>
          <ServedLang lang={tongue()}>
            <Village {...village} localLayer={layer} exitWorld={exit} />
          </ServedLang>
        </div>
      )}
      <div className="worldActions">
        <button className="subtle" onClick={() => menu('people')}>
          <UsersRound />
          {either('My people · ', 'Kişilerim · ')}{people.length}
        </button>
        <button className="subtle" onClick={() => menu('stories')}>
          <NotebookPen />
          {either('My memories', 'Anılarım')}
        </button>
      </div>
      {(n || panel) && (
        <section className="worldSheet" onKeyDown={(e) => e.stopPropagation()}>
          <header>
            {(n || panel === 'profile') && (
              <button title={either('Back to the list', "Listeye dön")} onClick={() => menu(n ? 'stories' : 'people')}>
                <ArrowLeft />
              </button>
            )}
            <strong>
              {n
                ? n.title
                : panel === 'profile'
                  ? contact?.title
                  : panel === 'people'
                    ? either('My people', 'Kişilerim')
                    : either('My memories', 'Anılarım')}
            </strong>
            {n && place && (
              <small>
                <MapPin />
                {place}
              </small>
            )}
            <button className="end" title={either('Back to the world', "Dünyaya dön")} onClick={close}>
              <X />
            </button>
          </header>
          <div className="worldInner">
            {n ? (
              <Play
                key={String(sample) + n.id}
                profile={profile}
                sample={sample}
                scene={n.id}
                person={who?.title || either('Companion', 'Yol arkadaşı')}
                speak={speak}
                save={save}
              />
            ) : (
              <>
                {panel === 'profile' && contact && (
                  <>
                    <p>{contact.text || either('A person from your memory · A character only you see', 'Hafızandaki kişi · Yalnızca sana görünen karakter')}</p>
                    <button
                      className="subtle"
                      onClick={() => {
                        recall((x) => x + 1);
                        open('');
                      }}
                    >
                      {either('Call them to me', 'Yanıma çağır')}
                    </button>
                  </>
                )}
                {panel === 'people' && (
                  <p>
                    {sample ? either('Example profile. ', 'Örnek profil. ') : ''}{either('The characters here stand for the people in your memory. Only you see their names. ', 'Burada görünen karakterler hafızandaki kişilerin temsilleridir. İsimleri yalnızca sen görürsün.')}
                  </p>
                )}
                {panel === 'stories' && <p>{either('When you pick a memory, the people in it come to you in the village.', 'Bir anı seçtiğinde o kayıttaki kişiler köyde yanına gelir.')}</p>}
                {(panel === 'profile' ? related : panel === 'people' ? people : stories)
                  .filter((i) => canPlay(i) || i.kind === 'people')
                  .map((i) => (
                    <button
                      key={i.id}
                      className="rowItem"
                      onClick={() => (i.kind === 'people' ? meet(i.id) : enter(i.id))}
                    >
                      <span>
                        {i.title}
                        <small>
                          {kinds[i.kind]}
                          {i.text ? ' · ' + i.text.slice(0, 65) : ''}
                        </small>
                      </span>
                      <ChevronRight />
                    </button>
                  ))}
                {((panel === 'people' && !people.length) || (panel === 'stories' && !stories.length)) && (
                  <p>{either('Tell your day with the microphone at the bottom right. The people you met and your memories will appear here.', 'Sağ alttaki mikrofondan gününü anlat. Tanıştığın insanlar ve anılar burada belirecek.')}</p>
                )}
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
