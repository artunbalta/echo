import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { biomeAtLocal } from "@echo/planet";
import type { WorldLayer, LayerContext } from "./PlanetWorld";
import type { TerrainLayer } from "./terrainChunks";
import { coarsePointer } from "../../lib/pointerKind";

// Radius, average spacing, minimum and additional height. One instanced
// buffer per species, with roots tied to a world grid, never to the viewport.
const species = [
  ["shrub_02", 31, 3.55, 0.52, 1.12],
  ["fern_02", 19, 1.32, 0.24, 0.36],
  ["grass_medium_01", 16, 0.55, 0.19, 0.31],
  ["rock_09", 21, 2.42, 0.045, 0.21],
] as const;
const dummy = new THREE.Object3D(),
  color = new THREE.Color();
const grows = new Set(["forest", "rainforest", "beach", "grassland", "savanna", "taiga", "tundra"]);

export function understory(ctx: LayerContext) {
  const land = ctx.layer<TerrainLayer>("terrain")?.landscape;
  const loader = new GLTFLoader();
  const parts: { clip: () => void; place: (x: number, z: number) => void; dispose: () => void }[] = [];
  const clock = { value: 0 },
    feet = { value: new THREE.Vector3() };
  const mobile = coarsePointer();
  let disposed = false;
  async function load(index: number) {
    if (!land || typeof document === "undefined") return;
    const [asset, reach, spacing, min, range] = species[index];
    const { scene } = await loader.loadAsync("/world/" + asset + ".glb");
    const source = scene.getObjectByProperty("isMesh", true) as THREE.Mesh<
      THREE.BufferGeometry,
      THREE.MeshStandardMaterial
    >;
    const geo = source.geometry,
      original = source.material;
    original.dispose();
    const map = original.map;
    const rock = index === 3;
    const destroy = () => {
      geo.dispose();
      map?.dispose();
      map?.image?.close?.();
    };
    if (disposed) {
      destroy();
      return;
    }
    geo.computeBoundingBox();
    const box = geo.boundingBox!,
      height = box.max.y - box.min.y;
    geo.translate(-(box.max.x + box.min.x) / 2, -box.min.y, -(box.max.z + box.min.z) / 2);
    geo.scale(1 / height, 1 / height, 1 / height);
    const mat = new THREE.MeshLambertMaterial({
      map,
      side: rock ? THREE.FrontSide : THREE.DoubleSide,
      alphaTest: rock ? 0 : 0.44,
    });
    const radius = reach * (mobile ? 0.77 : 1);
    const grid = Math.ceil(radius / spacing) + 1;
    const inst = new THREE.InstancedMesh(geo, mat, (2 * grid + 1) ** 2);
    inst.count = 0;
    inst.name = "border:" + asset;
    inst.frustumCulled = false;
    inst.receiveShadow = true;
    inst.castShadow = index === 0 && !mobile;
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    ctx.scene.add(inst);
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        uClock: clock,
        uFeet: feet,
        uReach: { value: radius },
        uBend: { value: rock ? 0 : index === 0 ? 0.062 : 0.17 },
      });
      shader.vertexShader =
        `
        varying float vLift;
        uniform float uClock,uReach,uBend;
        uniform vec3 uFeet;
      ` +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
        #include <begin_vertex>
        vLift=position.y;
        vec2 anchor=instanceMatrix[3].xz;
        vec2 d=anchor-uFeet.xz;
        float bend=(sin(dot(anchor,vec2(.57,.38))+uClock*1.7)+.33*cos(uClock*3.+anchor.x))*uBend;
        transformed.x+=bend*position.y*position.y;
        float push=(1.-smoothstep(.14,.83,length(d)))*min(1.,uBend*6.);
        transformed.y*=1.-.66*push;
        transformed*=1.-smoothstep(uReach*.72,uReach,length(d));
      `,
        );
      shader.fragmentShader =
        "varying float vLift;\n" +
        shader.fragmentShader
          .replace(
            "#include <color_fragment>",
            `
        #include <color_fragment>
        diffuseColor.rgb*=mix(.19,1.05,smoothstep(.01,.81,vLift));
      `,
          )
          .replace(
            "#include <opaque_fragment>",
            `
        outgoingLight+=diffuseColor.rgb*.16;
        #include <opaque_fragment>
      `,
          );
    };
    let lastX = Infinity,
      lastZ = Infinity;
    const previous = new THREE.Vector3(),
      dir = new THREE.Vector3();
    // The placement cache deliberately spans a wider arc than the camera.
    // Keep that cache intact while submitting only the visible instances.
    const capacity = inst.instanceMatrix.count;
    const placement = ctx.mobileView ? {
      matrices:new Float32Array(capacity*16), colours:new Float32Array(capacity*3),
      radii:new Float32Array(capacity), shown:new Int32Array(capacity), count:0,
    } : null;
    const bounds = new THREE.Sphere();
    // Rotations and nonuniform scale are included. Wind adds at most
    // 1.33 times the bend coefficient. The other shader terms only shrink.
    geo.computeBoundingBox();
    const extent = geo.boundingBox!.max.length() + .3;
    parts.push({
      clip() {
        if (!placement || !ctx.mobileView || !inst.instanceColor) return;
        let visible = 0, changed = false;
        for (let i = 0; i < placement.count; i++) {
          bounds.center.fromArray(placement.matrices,16*i+12);
          bounds.radius = placement.radii[i]!;
          if (!ctx.mobileView.eye.intersectsSphere(bounds)) continue;
          if (placement.shown[visible] !== i) {
            for (let k=0; k<16; k++) inst.instanceMatrix.array[visible*16+k] = placement.matrices[i*16+k]!;
            for (let k=0; k<3; k++) inst.instanceColor.array[visible*3+k] = placement.colours[i*3+k]!;
            placement.shown[visible] = i;
            changed = true;
          }
          visible++;
        }
        inst.count = visible;
        if (changed) inst.instanceColor.needsUpdate = inst.instanceMatrix.needsUpdate = true;
      },
      dispose() {
        inst.removeFromParent();
        inst.dispose();
        mat.dispose();
        destroy();
      },
      place(px, pz) {
        ctx.camera.getWorldDirection(dir);
        if (Math.hypot(px - lastX, pz - lastZ) < radius * 0.087 && previous.dot(dir) > 0.984) return;
        previous.copy(dir);
        const eye = ctx.camera.position;
        const fov = (ctx.camera.fov * Math.PI) / 360;
        const spread = Math.tan(fov) * ctx.camera.aspect + 0.4;
        lastX = px;
        lastZ = pz;
        const cx = Math.round(px / spacing),
          cz = Math.round(pz / spacing);
        const home = ctx.layer<WorldLayer & { clears: (x: number, y: number) => boolean }>("home");
        const kind = biomeAtLocal(ctx.frame.patch, ctx.field, ctx.calibration, px, -pz);
        const dry = kind === "savanna" || kind === "tundra" || kind === "desert";
        inst.count = 0;
        if (placement) placement.count = 0;
        if (!grows.has(kind) && !rock) return;
        for (let i = cx - grid; i <= cx + grid; i++)
          for (let j = cz - grid; j <= cz + grid; j++) {
            let seed = Math.imul(i, 1597334677) ^ Math.imul(j, 3812015801) ^ Math.imul(index + 1, 19990303);
            const rand = () => {
              seed ^= seed << 13;
              seed ^= seed >>> 17;
              seed ^= seed << 5;
              return (seed >>> 0) / 4294967296;
            };
            const x = (i + rand() - 0.5) * spacing,
              z = (j + rand() - 0.5) * spacing;
            if ((x - px) ** 2 + (z - pz) ** 2 > (radius * 1.085) ** 2) continue;
            // Pad for a turn between refreshes and the widest crown. The same
            // instance buffer also casts shadows so shrubs get a wider margin.
            const dx = x - eye.x,
              dz = z - eye.z,
              depth = dx * dir.x + dz * dir.z;
            const pad = index === 0 ? 8 : 3.2;
            if (Math.abs(dx * dir.z - dz * dir.x) > depth * spread + pad && Math.abs(dir.y) < 0.75) continue;
            const h = land!.ground.surface(x, z);
            if (
              h < (rock ? -0.02 : 0.17) ||
              land!.print.clearance(x, z) > (rock ? 0.25 : 0.11) ||
              home?.clears(x, -z)
            )
              continue;
            const field =
              0.5 + Math.sin(x * 0.38 + Math.sin(z * 0.257) * 1.7) * 0.23 + Math.sin(z * 0.41 + x * 0.19) * 0.27;
            if (!rock && field < 0.08 + rand() * (index === 0 ? 0.9 : 0.53)) continue;
            const size = min + range * rand() * (rock ? 1 : 0.47 + 0.75 * field);
            dummy.position.set(x, h - size * (rock ? 0.31 : 0.074), z);
            dummy.rotation.set(0.08 * rand() - 0.04, rand() * 6.283, 0.09 * rand() - 0.045);
            dummy.scale.set(size * (0.77 + 0.56 * rand()), size, size * (index === 2 ? 1.35 : 1));
            dummy.updateMatrix();
            if (placement) placement.radii[inst.count] = dummy.matrix.getMaxScaleOnAxis()*extent;
            inst.setMatrixAt(inst.count, dummy.matrix);
            if (rock) color.setRGB(1.29, 1.47, 1.65);
            else if (dry) color.setRGB(1.19, 0.85, 0.56);
            else color.setRGB(0.81 + rand() * 0.59, 0.83 + rand() * 0.27, 0.59 + rand() * 0.34);
            inst.setColorAt(inst.count++, color.multiplyScalar(0.7 + 0.38 * rand()));
          }
        if (placement && inst.instanceColor) {
          placement.count = inst.count;
          placement.matrices.set(inst.instanceMatrix.array);
          placement.colours.set(inst.instanceColor.array);
          placement.shown.fill(-1);
        }
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      },
    });
  }
  for (let i = 0; i < species.length; i++)
    void load(i).catch(() => {
      /* procedural meadow remains */
    });
  return {
    update(dt: number, pos: THREE.Vector3) {
      clock.value += dt;
      feet.value.copy(pos);
      for (const part of parts) part.place(pos.x, pos.z);
    },
    clip() { for (const part of parts) part.clip(); },
    dispose() {
      disposed = true;
      for (const part of parts) part.dispose();
      parts.length = 0;
    },
  };
}
