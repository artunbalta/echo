import * as THREE from "three";

// The procedural base renders immediately. A missing asset leaves that
// material intact. Layers share texture storage until their last lease is released.
function loadMap(asset: string, normal = false) {
  const map = { value: null as THREE.Texture | null };
  const ready = { value: 0 };
  let disposed = false;
  if (typeof document !== "undefined" && typeof Image !== "undefined") {
    const loader = new THREE.TextureLoader();
    loader.load(
      "/world/" + asset + ".webp",
      (texture) => {
        if (disposed) {
          texture.dispose();
          return;
        }
        texture.colorSpace = normal ? THREE.NoColorSpace : THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        map.value = texture;
        ready.value = 1;
      },
      undefined,
      () => {
        /* use the generated surface */
      },
    );
  }
  return {
    map,
    ready,
    dispose() {
      disposed = true;
      map.value?.dispose();
      map.value = null;
    },
  };
}

const textures = new Map<string, { texture: ReturnType<typeof loadMap>; uses: number }>();
export function surfaceMap(asset: string, normal = false) {
  const key = asset + (normal ? "/linear" : "/srgb");
  const entry = textures.get(key) ?? { texture: loadMap(asset, normal), uses: 0 };
  textures.set(key, entry);
  entry.uses++;
  let released = false;
  return {
    ...entry.texture,
    dispose() {
      if (released) return;
      released = true;
      if (--entry.uses === 0) {
        textures.delete(key);
        entry.texture.dispose();
      }
    },
  };
}

export function buildingMaps() {
  const boards = surfaceMap("weathered_plank_siding"),
    walls = surfaceMap("rustic_stone_wall_02"),
    roof = surfaceMap("clay_roof_tiles_02");
  const siding = surfaceMap("weathered_plank_siding-n", true),
    stone = surfaceMap("rustic_stone_wall_02-n", true),
    tile = surfaceMap("clay_roof_tiles_02-n", true);
  return {
    uniforms: {
      uBoard: boards.map,
      uWall: walls.map,
      uRoof: roof.map,
      uBoardN: siding.map,
      uWallN: stone.map,
      uRoofN: tile.map,
      boardReady: boards.ready,
      wallReady: walls.ready,
      roofReady: roof.ready,
    },
    dispose() {
      for (const m of [boards, walls, roof, siding, stone, tile]) m.dispose();
    },
  };
}

export function landMaps() {
  const sand = surfaceMap("coast_sand_02"),
    path = surfaceMap("grassy_cobblestone"),
    wild = surfaceMap("sparse_grass");
  const beach = surfaceMap("coast_sand_02-n", true),
    cobble = surfaceMap("grassy_cobblestone-n", true),
    meadow = surfaceMap("sparse_grass-n", true);
  const gravel = surfaceMap("sandy_gravel");
  return {
    uniforms: {
      uSand: sand.map,
      uPath: path.map,
      uWild: wild.map,
      uSandN: beach.map,
      uPathN: cobble.map,
      uWildN: meadow.map,
      uStone: gravel.map,
      sandReady: sand.ready,
      pathReady: path.ready,
      wildReady: wild.ready,
      gravelReady: gravel.ready,
    },
    dispose() {
      for (const m of [sand, path, wild, beach, cobble, meadow, gravel]) m.dispose();
    },
  };
}
