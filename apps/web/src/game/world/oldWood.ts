import * as THREE from "three";
import { surfaceMap } from "./surfaces";

/** A broken stump with root buttresses, a splintered lip and an actual
 * hollow. Use one material even on the tilted end grain inside the rim. */
export function stumpGeometry(scale: number) {
  const pos: number[] = [],
    uv: number[] = [],
    colour: number[] = [],
    index: number[] = [];
  const sides = 48;
  const profile = [
    // radius, height, root flare, variation at the broken end, brightness
    [0.61, -0.09, 0.53, 0, 0.45],
    [0.54, 0.09, 0.27, 0, 0.74],
    [0.47, 0.32, 0.11, 0, 0.93],
    [0.46, 0.65, 0.026, 0.13, 0.9],
    [0.44, 0.85, 0.012, 1, 0.95],
    [0.412, 0.84, 0.01, 1, 1.4],
    [0.286, 0.84, 0, 0.42, 1.34],
    [0.262, 0.82, 0, 0.46, 0.57],
    [0.254, 0.6, 0, 0, 0.14],
    [0.18, 0.25, 0, 0, 0.01],
    [0, 0.24, 0, 0, 0],
  ];
  for (let i = 0; i <= sides; i++) {
    const u = i / sides,
      a = u * Math.PI * 2;
    const q = Math.sin((i % sides) * 17.13);
    const root = Math.pow(0.5 + 0.5 * Math.sin(a * 7 + Math.cos(a * 5)), 4);
    const nick = q * q * q * 0.084 + Math.cos(5 * a) * 0.042 + Math.sin(2 * a) * 0.046;
    const irregular = Math.sin(3 * a) * 0.046 + Math.cos(7 * a) * 0.03 + q * 0.021;
    for (let k = 0; k < profile.length; k++) {
      const [r, y, flare, broken, b] = profile[k];
      const radius = r * (1 + irregular) + root * flare;
      pos.push(
        (Math.sin(a) * radius + y * 0.08) * scale,
        (y + nick * broken) * scale,
        Math.cos(a) * radius * scale,
      );
      uv.push(u * 2, (y + 0.12) * 0.72 + k * 0.04);
      const warmth = k === 5 || k === 6;
      colour.push(b * 1.42, b * (warmth ? 0.95 : 1.13), b * (warmth ? 0.45 : 0.92));
      if (i === 0 || k === 0) continue;
      const end = i * profile.length + k,
        prev = end - profile.length;
      index.push(prev - 1, end - 1, end, prev - 1, end, prev);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(index);
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  geo.computeVertexNormals();
  return geo;
}

export function treeRings(material: THREE.MeshLambertMaterial) {
  const grain = surfaceMap("tree_small_02");
  material.addEventListener("dispose", grain.dispose);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGrain = grain.map;
    shader.uniforms.uBarkReady = grain.ready;
    shader.vertexShader =
      "varying vec2 vRidge; varying vec3 vStump;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vRidge=uv; vStump=position;",
      );
    shader.fragmentShader =
      "uniform sampler2D uGrain; uniform float uBarkReady; varying vec2 vRidge; varying vec3 vStump;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
      #include <map_fragment>
      vec3 wood=texture2D(uGrain,vRidge).rgb;
      float sap=smoothstep(.806,.875,vStump.y);
      float rings=sin(length(vStump.xz-vec2(.07,0.))*244.+wood.g*3.);
      vec3 cut=vec3(.36,.23,.15)*(.89+.17*rings+wood.r*.56);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(wood,cut,sap),uBarkReady);
    `,
      );
  };
}
