/**
 * The planet with this parcel marked, small: what sits beside "Parcel 84a1b2c is held for you" (C115).
 * Drawn from the address alone and never different, so it is kept for good.
 */
import sharp from "sharp";

import { isParcel, mark, parcelGlobe } from "@/lib/parcelGlobe";

export const runtime = "nodejs";

const SIZE = 264;

export async function GET(_req: Request, { params }: { params: Promise<{ cell: string }> }) {
  const { cell } = await params;
  if (!isParcel(cell)) return new Response(null, { status: 404 });
  const globe = await parcelGlobe(cell, SIZE);
  const dot = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">${mark(globe.x * SIZE, globe.y * SIZE, 13)}</svg>`;
  const png = await sharp(globe.rgba, { raw: { width: SIZE, height: SIZE, channels: 4 } })
    .composite([{ input: Buffer.from(dot) }])
    .png({ palette: true })
    .toBuffer();
  return new Response(new Uint8Array(png), { headers: { "content-type": "image/png", "cache-control": "public, max-age=31536000, immutable" } });
}
