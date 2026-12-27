/**
 * The year, laid over the village (C159): snow on what faces up, leaves that turn and fall, grass that burns dry, and the dark of wet ground. It is one
 * change to how the ground, the trees, the grass and the roofs are coloured, made once for each of their paints; nothing is moved, planted or loaded for
 * it. People, animals and water are left as they are. With nothing given, everything is as it was.
 */
import * as THREE from 'three';
import type { Air } from './climate';

export type Coat = { year: { value: THREE.Vector4 }; wet: { value: number } };
export const coat = (): Coat => ({ year: { value: new THREE.Vector4() }, wet: { value: 0 } });
export function wear(c: Coat, a: Air | undefined): void { if (a) { c.year.value.set(a.snow, a.turn, a.bare, a.dry); c.wet.value = a.wet; } else { c.year.value.set(0, 0, 0, 0); c.wet.value = 0; } }
const OVER = /^(?:terrain:(?!water)|scatter:|meadow:|border:|settlement:built|lives)/, done = new WeakMap<THREE.Material, Coat>();
const GLSL = /* glsl */ `
#include <normal_fragment_maps>
{
	mat3 toWorld = transpose(mat3(viewMatrix));
	vec3 where = toWorld * (-vViewPosition) + cameraPosition;
	float up = dot(normalize(toWorld * normal), vec3(0., 1., 0.));
	vec3 c = diffuseColor.rgb;
	float lum = dot(c, vec3(.2126, .7152, .0722));
	float leaf = clamp((c.g - max(c.r * .92, c.b)) / max(c.g, .0005) * 3.4, 0., 1.);
	// Every few metres of wood is of another mind about it, and some of it never turns.
	vec2 cell = floor(where.xz / 4.6);
	float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
	float goes = smoothstep(.12, .34, h);
	vec3 gold = lum * mix(vec3(2.7, 1.18, .16), vec3(2.5, .66, .13), fract(h * 7.3));
	c = mix(c, gold, leaf * goes * uYear.y * .92);
	c = mix(c, lum * vec3(1.25, .98, .74) * .82, leaf * mix(.45, 1., goes) * uYear.z * .8);
	c = mix(c, lum * vec3(1.95, 1.42, .55), leaf * uYear.w * .72);
	c *= 1. - .3 * uWet * smoothstep(.35, .85, up);
	float rough = fract(sin(dot(floor(where.xz * 2.3), vec2(39.346, 11.135))) * 24634.6345);
	// It lies on what faces up, and further down the slope the more of it there is; a wall keeps none.
	float lies = smoothstep(.62 - .4 * uYear.x, .98 - .48 * uYear.x, up * .86 + rough * .14) * smoothstep(.1, .3, up) * smoothstep(0., .22, uYear.x);
	c = mix(c, vec3(.74, .8, .9), lies * .94);
	diffuseColor.rgb = c;
}
`;
/** Give every paint in the scene that has none yet its coat. Cheap to ask again: what has one is passed over. */
export function dress(scene: THREE.Object3D, c: Coat): number {
  let n = 0;
  const go = (o: THREE.Object3D, on: boolean) => {
    const now = on || OVER.test(o.name);
    if (now && o instanceof THREE.Mesh) for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as THREE.Material[]) { if (done.has(m) || !(m instanceof THREE.MeshLambertMaterial || m instanceof THREE.MeshStandardMaterial)) continue; lay(m, c); n++; }
    for (const x of o.children) if (!/^(?:villagers|traveller|player|animals|kisi)/.test(x.name)) go(x, now);
  };
  go(scene, false); return n;
}
function lay(m: THREE.Material, c: Coat): void {
  // What a paint goes by is kept from before it was wrapped: two that go by their own code would otherwise pass for one.
  const compile = m.onBeforeCompile, named = m.customProgramCacheKey, own = named === THREE.Material.prototype.customProgramCacheKey ? compile.toString() : null; done.set(m, c);
  m.onBeforeCompile = (shader, renderer) => { compile.call(m, shader, renderer); if (shader.uniforms.uYear || !shader.fragmentShader.includes('#include <normal_fragment_maps>')) return; shader.uniforms.uYear = c.year; shader.uniforms.uWet = c.wet; shader.fragmentShader = 'uniform vec4 uYear;\nuniform float uWet;\n' + shader.fragmentShader.replace('#include <normal_fragment_maps>', GLSL); };
  m.customProgramCacheKey = () => (own ?? named.call(m)) + '-yil'; m.needsUpdate = true;
}
