import { LoaderCircle, Mic, Square } from 'lucide-react';
import { asks } from './far';
import { useVoice } from './useVoice';
import { either } from './tongue';

/** A microphone beside a box one would otherwise type in. Where the browser cannot hear there is only the box. */
export function Say({ done, names }: { done: (text: string) => void; /** What is likely to be named here. */ names?: () => string[] }) {
  const v = useVoice((text) => { done(text.replace(/[.]$/, '')); return true; }, undefined, names && { names }), name = v.active ? either('Finish', 'Bitir') : either('Ask by voice', 'Sesle sor'); if (v.way === 'none') return null;
  return (
    <>
      <button type="button" className={'sayMic' + (v.active ? ' on' : '')} title={name} aria-label={name} aria-pressed={v.active} disabled={v.busy} onClick={v.start}>{v.active ? <Square fill="currentColor" /> : v.busy ? <LoaderCircle className="spinner" /> : <Mic />}</button>
      {v.state === 'asking' && <small className="sayNote">{asks(v.way)}. <button type="button" onClick={v.agree}>{either('Speak', 'Konuş')}</button></small>}
      {v.active && v.said && <small className="sayNote">{v.said}</small>}
      {v.state === 'error' && <small className="sayNote">{v.error}</small>}
    </>
  );
}
