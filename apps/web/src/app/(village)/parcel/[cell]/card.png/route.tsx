/**
 * What a parcel's link shows when it is pasted somewhere (DECISIONS C115): the planet, the one spot, and
 * its name. A place and nothing else: no score, nothing about whoever sent it.
 *
 * The name stands level with the spot and a line runs from one to the other, so every parcel's picture is
 * its own. The lower left is left clear, where X writes the page's title over it.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cellCentre } from "@echo/planet";
import { ImageResponse } from "next/og";
import sharp from "sharp";

import { shortId } from "@/lib/heldParcel";
import { isParcel, mark, parcelGlobe } from "@/lib/parcelGlobe";

export const runtime = "nodejs";

const W = 1200,
  H = 630;
/** The planet's box. It runs a little past the right edge. */
const R = { size: 574, left: 640, top: 28 };
const NAME = { size: 116, left: 60 };

const medium = path.join(process.cwd(), "src/lib/fonts/arimo-500.ttf");
const bold = path.join(process.cwd(), "src/lib/fonts/arimo-700.ttf");

/** "41.2° N, 8.6° W" */
function where(cell: string): string {
  const { lat, lng } = cellCentre(cell);
  return `${Math.abs(lat).toFixed(1)}° ${lat < 0 ? "S" : "N"}, ${Math.abs(lng).toFixed(1)}° ${lng < 0 ? "W" : "E"}`;
}

export async function GET(req: Request, { params }: { params: Promise<{ cell: string }> }) {
  const { cell } = await params;
  if (!isParcel(cell)) return new Response(null, { status: 404 });
  try {
    const [globe, regular, heavy] = await Promise.all([parcelGlobe(cell, R.size), readFile(medium), readFile(bold)]);
    const x = R.left + globe.x * R.size,
      y = R.top + globe.y * R.size;
    // Where the line from the name meets the planet's edge: black on the paper, white on the planet.
    const half = R.size / 2;
    const edge = R.left + half - Math.sqrt(Math.max(0, half * half - (y - R.top - half) ** 2));
    const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <path d="M512 ${y}H${edge}" stroke="#000" stroke-width="3"/><path d="M${edge} ${y}H${x}" stroke="#fff" stroke-width="3"/>${mark(x, y, 13)}</svg>`;
    const planet = await sharp(globe.rgba, { raw: { width: R.size, height: R.size, channels: 4 } }).png().toBuffer();
    const picture = await sharp({ create: { width: W, height: H, channels: 3, background: "#fff" } })
      .composite([{ input: planet, left: R.left, top: R.top }, { input: Buffer.from(overlay) }])
      .png()
      .toBuffer();
    return new ImageResponse(
      (
        <div style={{ width: W, height: H, display: "flex", position: "relative", fontFamily: "Arimo", fontWeight: 500, color: "#000" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/png;base64,${picture.toString("base64")}`} width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }} alt="" />
          <div style={{ position: "absolute", left: 64, top: 36, fontSize: 44, fontWeight: 700, letterSpacing: "-0.07em" }}>ECHO</div>
          <div style={{ position: "absolute", left: NAME.left, top: y - NAME.size * 0.6, fontSize: NAME.size, lineHeight: 1.15, letterSpacing: "-0.055em" }}>{shortId(cell)}</div>
          <div style={{ position: "absolute", left: 64, top: y + NAME.size * 0.6, fontSize: 30, letterSpacing: "-0.02em" }}>{where(cell)}</div>
        </div>
      ),
      {
        width: W,
        height: H,
        fonts: [
          { name: "Arimo", data: regular, weight: 500 },
          { name: "Arimo", data: heavy, weight: 700 },
        ],
        headers: { "cache-control": "public, max-age=31536000, immutable" },
      },
    );
  } catch (err) {
    // A link with the site's own picture is better than one with none.
    console.error(`[parcel] card not drawn: ${(err as Error).message}`);
    return Response.redirect(new URL("/social/echo.png", req.url), 302);
  }
}
