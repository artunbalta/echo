import type { ReactElement } from 'react';
import type { Lang } from '@/lib/say';
import * as a from './a';
import * as b from './b';
import * as c from './c';
import * as d from './d';
import { Downhill, Hat, Squall, Whistle } from '../first/FerryInk';
import s from './Ink.module.css';

/** The four stops keep the pictures of the first Last Ferry, which were drawn on a lower sheet. */
const stop = (x: ReactElement) => <g transform="translate(0 25)">{x}</g>;
const PLATES: Record<string, (id: string, tr: boolean) => ReactElement> = {
  lemons: () => stop(<Downhill />),
  cart: () => stop(<Whistle />),
  rain: () => stop(<Squall />),
  hat: () => stop(<Hat />),
  brush: () => <a.Brush />,
  letters: (_, tr) => <a.Letters tr={tr} />,
  stall: () => <a.Stall />,
  door: () => <a.Door />,
  rack: () => <a.Rack />,
  key: () => <a.Key />,
  booth: (_, tr) => <a.Booth tr={tr} />,
  cabin: () => <a.Cabin />,
  sail: (id) => <a.Sail pins={id === 'sail.easy'} />,
  envelope: (id) => <a.Envelope open={id === 'letter.easy'} />,
  rope: (id) => <b.Rope ring={id === 'rope.cut'} />,
  loaf: () => <b.Loaf />,
  bench: () => <b.Bench />,
  crates: (id) => <b.Crates late={id === 'crates.rush'} />,
  knot: () => <b.Knot />,
  map: () => <b.Map />,
  sign: (_, tr) => <b.Sign tr={tr} />,
  accordion: () => <b.Accordion />,
  mussels: (id) => <b.Mussels many={id === 'mussels.large'} />,
  boat: (_, tr) => <b.Boat tr={tr} />,
  bicycle: () => <c.Bicycle />,
  glass: (id) => <c.Glass alone={id === 'storm.deck'} />,
  coat: () => <c.Coat />,
  bowl: (id) => <c.Bowl late={id === 'crab.late'} />,
  window: () => <c.Window />,
  radio: () => <c.Radio />,
  cake: (id) => <c.Cake theirs={id === 'cake.theirs'} />,
  dinghy: () => <c.Dinghy />,
  binoculars: () => <c.Binoculars />,
  gate: (id, tr) => <c.Gate tr={tr} watched={id === 'gate.watched'} />,
  form: () => <c.Form />,
  dough: () => <c.Dough />,
  mirror: () => <c.Mirror />,
  bottle: () => <c.Bottle />,
  crossing: () => <c.Crossing />,
  gap: (id) => <d.Gap wide={id === 'gap.stride'} />,
  wheel: (id) => <d.Wheel seen={id === 'wheel.crowd'} />,
  cave: () => <d.Cave />,
  queue: (id, tr) => <d.Queue last={id === 'queue.last'} tr={tr} />,
  seat: () => <d.Seat />,
  stairs: (id) => <d.Stairs late={id === 'trunk.ferry'} />,
  dog: () => <d.Dog />,
  cat: () => <d.Cat />,
  page: (id) => <d.Page poem={id === 'poem.hour'} />,
  phone: (id) => <d.Phone deal={id === 'w.twenty'} />,
  clock: (id) => <d.Clock wait={id === 'w.eleven'} />,
  meeting: (id) => <d.Meeting idea={id === 'w.slide'} />,
  desk: (id) => <d.Desk fork={!id.startsWith('w.')} tool={id === 'w.tool'} />,
  chart: (id) => <d.Chart wrong={id === 'w.line'} sure={id === 'w.sure'} />,
  shelf: () => <d.Shelf />,
};
export const PLATE_NAMES = Object.keys(PLATES);
/** Where the picture has to be trimmed, these keep their upper edge: what matters in them hangs or stands high. */
const HIGH = new Set([
  'booth',
  'glass',
  'envelope',
  'sail',
  'bowl',
  'key',
  'rack',
  'form',
  'dough',
  'mirror',
  'coat',
  'boat',
]);
/** One picture. `id` is the scene, for the few plates that differ between two scenes of the same story. */
export default function Plate({
  name,
  id = '',
  lang = 'en',
  className,
}: {
  name: string;
  id?: string;
  lang?: Lang;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-plate={name}
      className={className ? `${s.ink} ${className}` : s.ink}
      viewBox="0 0 440 220"
      preserveAspectRatio={HIGH.has(name) ? 'xMidYMin slice' : 'xMidYMid slice'}
      strokeLinejoin="round"
      fill="#000"
    >
      {/* the same question with one thing changed keeps its picture */}
      {(PLATES[name] ?? PLATES.crossing)!(id.split('~')[0]!, lang === 'tr')}
    </svg>
  );
}
