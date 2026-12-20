import atlas from "@/game/planet/atlas.json";

export async function readAtlas(signal: AbortSignal): Promise<Uint8Array<ArrayBuffer> | undefined> {
  if (typeof DecompressionStream === "undefined") return;
  try {
    const response = await fetch(atlas.url, { signal });
    if (!response.ok || !response.body) return;
    const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    if (bytes.length === atlas.width * atlas.height * 2) return bytes;
  } catch {
    // A browser without gzip streams or a missing asset uses procedural terrain.
  }
}

export function matchesAtlas(world: { seed: string; seaLevel: number; peakElevation: number }) {
  return world.seed === atlas.seed &&
    Math.abs(world.seaLevel - atlas.seaLevel) < 1e-9 &&
    Math.abs(world.peakElevation - atlas.peakElevation) < 1e-9;
}
