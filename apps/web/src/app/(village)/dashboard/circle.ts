import { Vector3 } from 'three';
import { Crowd, hashUnit, lookFor, type Look } from '@/game/world/crowd';
import type { WorldLayer } from '@/game/world/PlanetWorld';
import type { PlayerLayer } from '@/game/world/playerLayer';
import { either } from './tongue';

export type Friend = { id: string; title: string };
export type Speech = { line: string; by: 'me' | 'friend' };
export type Circle = {
  people: Friend[];
  active?: string;
  meet: (id: string) => void;
  call: number;
  speech?: Speech;
};
type Actor = {
  id: string;
  button: HTMLButtonElement;
  look: Look;
  x: number;
  y: number;
  ground: number;
  born: number;
  at: Vector3;
};

// Local representations are drawn with the village's own rig and camera.
// Deliberately not registered as residents, room members, telemetry or chat targets.
export function circleLayer(read: () => Circle): WorldLayer {
  let host: HTMLElement | null = null,
    crowd: Crowd | undefined;
  const people: Actor[] = [];
  let roster = '',
    time = 0,
    said: Speech | undefined,
    since = 0;
  const bubble = document.createElement('div'),
    speaker = new Vector3();
  bubble.className = 'memoryBubble';
  const clear = () => {
    for (const a of people) a.button.remove();
    people.length = 0;
  };
  const screen = new Vector3();
  return {
    name: 'personal-circle',
    async build(ctx, signal) {
      if (signal.aborted) return;
      host = ctx.renderer.domElement.parentElement;
      crowd = new Crowd(3, ctx.frame.tileM, ctx.layer<PlayerLayer>('player')?.people());
      crowd.group.name = 'personal-circle';
      ctx.scene.add(crowd.group);
      host?.appendChild(bubble);
    },
    update(dt, ctx) {
      const player = ctx.layer<PlayerLayer>('player');
      if (!player || !host || !crowd) return;
      const state = read(),
        unit = ctx.frame.tileM,
        here = player.position(),
        x = here.x * unit,
        z = here.y * unit;
      time += dt;
      const narrow = ctx.renderer.domElement.clientWidth < 540;
      const key = state.call + '/' + narrow + JSON.stringify(state.people);
      const ground = (u: number, v: number) => ctx.frame.heightAtTile(u / unit, v / unit);
      if (key !== roster) {
        clear();
        roster = key;
        const angle = player.view().heading || player.mover().heading,
          c = Math.cos(angle),
          s = Math.sin(angle);
        for (const [i, f] of state.people.slice(0, 3).entries()) {
          let at;
          const side = (narrow ? [1.45, -1.3, 0.15] : [1.55, -1.7, 3.15])[i],
            depth = [2.6, 3.8, 5.8][i];
          for (const offset of [0, 0.65, -0.75, 1.4, -1.3]) {
            const a = x + c * (depth + offset) - s * side,
              b = z + s * (depth + offset) + c * side;
            if (!ctx.frame.walkableTile(a / unit, b / unit) || Math.abs(ground(a, b) - ground(x, z)) > 1.75)
              continue;
            at = { x: a, y: b, ground: ground(a, b) };
            break;
          }
          if (!at) continue;
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'friendTag';
          button.textContent = f.title;
          button.title = f.title + either(' · Memories', ' · Anılar');
          button.onclick = () => read().meet(f.id);
          host.appendChild(button);
          const look = lookFor(
            'forenod/' + f.id,
            ['teacher', 'potter', 'weaver'][Math.min(2, Math.floor(hashUnit('job/' + f.id) * 3))],
            28,
            hashUnit(f.id) > 0.5 ? 'f' : 'm',
          );
          people.push({
            ...at,
            id: f.id,
            button,
            look,
            born: time,
            at: new Vector3(at.x, at.ground + (1.85 * look.scale * unit) / 1.6, at.y),
          });
        }
      }
      const focus = people.find((a) => a.id === state.active);
      if (said !== state.speech) {
        said = state.speech;
        since = time;
        bubble.textContent = said?.line || '';
        if (said && focus) player.face({ x: focus.x / unit, y: focus.y / unit });
        if (said?.by === 'me') player.speakFor?.(2.8);
      }
      crowd.begin();
      for (const a of people) {
        const d = Math.hypot(x - a.x, z - a.y);
        if (d > 30 || player.aboard()) {
          a.button.hidden = true;
          continue;
        }
        a.button.hidden = false;
        const age = time - a.born,
          talk = a === focus && said?.by === 'friend' && time - since < 3;
        crowd.pose(
          {
            x: a.x,
            y: a.ground,
            z: a.y,
            yaw: Math.atan2(x - a.x, z - a.y),
            activity: 'stand',
            speed: 0,
            time,
            phase0: hashUnit(a.id) * 6.28,
            talk: talk ? 1 : 0,
            phrase: time - since,
            wave: age < 2 ? Math.sin((age * Math.PI) / 2) : 0,
          },
          a.look,
        );
      }
      crowd.end();
      if (said?.by === 'me') speaker.set(x, ground(x, z) + here.liftM + (2.12 * unit) / 1.6, z);
      else if (focus) speaker.copy(focus.at);
      bubble.hidden = !said || !focus || time - since > 4;
    },
    beforeRender(ctx) {
      const canvas = ctx.renderer.domElement;
      function project(el: HTMLElement, p: Vector3, isSpeech = false) {
        if (el.hidden) return;
        screen.copy(p).project(ctx.camera);
        const show = screen.z < 1 && screen.z > 0 && Math.abs(screen.x) < 0.97 && Math.abs(screen.y) < 0.95;
        el.style.display = show ? 'block' : 'none';
        if (!show) return;
        const pad = isSpeech ? Math.min(145, canvas.clientWidth / 2) : 46;
        const x = Math.min(
          canvas.clientWidth - pad,
          Math.max(pad, (screen.x + 1) * 0.5 * canvas.clientWidth),
        );
        const y = (1 - screen.y) * 0.5 * canvas.clientHeight - (isSpeech ? 34 : 0);
        el.style.transform =
          'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-100%)';
      }
      for (const a of people) project(a.button, a.at);
      project(bubble, speaker, true);
    },
    dispose() {
      clear();
      bubble.remove();
      crowd?.group.removeFromParent();
      crowd?.dispose();
      crowd = undefined;
      host = null;
    },
  };
}
