import 'server-only';
import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { ReactNode } from 'react';
import { PROFILE } from '@/components/ink/Head';

/** The picture that goes with a shared link. Helvetica and Times may not be shipped, so it is drawn with their free twins. */
export const size = { width: 1200, height: 630 };
const dir = [join(process.cwd(), 'src/server/fonts'), join(process.cwd(), 'apps/web/src/server/fonts')].find(
  (d) => existsSync(d),
)!;
const font = async (
  name: string,
  file: string,
  weight: 400 | 500 | 700,
  style: 'normal' | 'italic' = 'normal',
) => ({ name, data: await readFile(join(dir, file)), weight, style });
let loaded: Promise<Awaited<ReturnType<typeof font>>[]> | undefined;
const fonts = () =>
  (loaded ??= Promise.all([
    font('Sans', 'arimo-latin-500-normal.woff', 500),
    font('SansMore', 'arimo-latin-ext-500-normal.woff', 500),
    font('Logo', 'arimo-latin-700-normal.woff', 700),
    font('Serif', 'tinos-latin-400-italic.woff', 400, 'italic'),
    font('SerifMore', 'tinos-latin-ext-400-italic.woff', 400, 'italic'),
  ]));

export async function card({
  title,
  ask,
  art,
  big = 100,
  wide = 690,
}: {
  /** One line, or the lines it is to be broken into. */
  title: string | string[];
  ask?: string;
  art: ReactNode;
  big?: number;
  wide?: number;
}) {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        justifyContent: 'space-between',
        background: '#fff',
        color: '#000',
        padding: '54px 62px 56px',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: wide }}>
        <div
          style={{
            display: 'flex',
            fontFamily: 'Logo',
            fontWeight: 700,
            fontSize: 46,
            letterSpacing: '-.077em',
          }}
        >
          Forenod
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              display: 'flex',
              flexDirection: typeof title === 'string' ? 'row' : 'column',
              fontFamily: 'Sans, SansMore',
              fontWeight: 500,
              fontSize: big,
              lineHeight: 0.96,
              letterSpacing: '-.062em',
              marginLeft: -6,
            }}
          >
            {typeof title === 'string' ? title : title.map((line) => <div key={line}>{line}</div>)}
          </div>
          {ask ? (
            <div
              style={{
                display: 'flex',
                fontFamily: 'Serif, SerifMore',
                fontStyle: 'italic',
                fontSize: 47,
                letterSpacing: '-.035em',
                marginTop: 26,
              }}
            >
              {ask}
            </div>
          ) : null}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexGrow: 1 }}>
        {art}
      </div>
    </div>,
    { ...size, fonts: await fonts(), headers: { 'cache-control': 'public, max-age=3600, s-maxage=86400' } },
  );
}
const picture = async (name: string) => {
  const at = [join(process.cwd(), 'src/server/pictures'), join(process.cwd(), 'apps/web/src/server/pictures')].find((d) => existsSync(d))!;
  return `data:image/png;base64,${(await readFile(join(at, name))).toString('base64')}`;
};
const Half = ({ flip }: { flip?: boolean }) => (
  <svg width="192" height="362" viewBox="0 0 212 400" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
    <path d={PROFILE} fill="#000" />
    <circle cx="122" cy="158" r="25" fill="#fff" />
    <circle cx="126" cy="158" r="13" fill="#000" />
  </svg>
);
/** The same forty seconds twice, as /which draws them: the same stretch of the same village, and two who walk it. */
export const TwoWalks = async () => {
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  return <img src={await picture('which.png')} width={610} height={630} style={{ position: 'absolute', right: -62, top: -54 }} />;
};
/** The village from above, with somebody walking in it and where the network thought they would go. A picture of the front page's own drawing. */
export const Village = async () => {
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  return <img src={await picture('village.png')} width={560} height={630} style={{ position: 'absolute', right: -62, top: -54 }} />;
};
/** Twenty lives out of one point, as the front page draws them. */
export const Lives = () => {
  const at = (i: number) => 14 + i * 26, rand = (i: number) => Math.abs((Math.sin(i * 127.1 + 11.7) * 43758.5453) % 1), soft = (x0: number, y0: number, x1: number, y1: number) => `M${x0} ${y0}C${(x0 + x1) / 2} ${y0} ${(x0 + x1) / 2} ${y1} ${x1} ${y1}`;
  const road = (i: number) => (i < 8 ? 110 : i < 13 ? 270 : 420), pair = (i: number) => (at(i - (i % 2)) + at(i - (i % 2) + 1)) / 2;
  return (
    <svg width="450" height="522" viewBox="0 0 450 522" style={{ position: 'absolute', right: -10, top: 0 }}>
      {Array.from({ length: 20 }, (_, i) => <path key={i} d={soft(12, 261, 130, road(i)) + soft(130, road(i), 270, pair(i)) + soft(270, pair(i), 436, at(i))} fill="none" stroke="#000" strokeWidth={1.2 + 3.4 * rand(i + 3) ** 2.2} />)}
      {Array.from({ length: 20 }, (_, i) => <circle key={i} cx="438" cy={at(i)} r="4.5" fill="#000" />)}
      <circle cx="12" cy="261" r="12" fill="#000" />
    </svg>
  );
};
/** The two of them, face to face: the one who decides and the one who already knew. */
export const Faces = () => (
  <div style={{ display: 'flex', gap: 22 }}>
    <Half />
    <Half flip />
  </div>
);
export const Envelopes = ({ n, full, w }: { n: number; full: number; w: number }) => (
  <div
    style={{
      display: 'flex',
      flexWrap: 'wrap',
      gap: w * 0.2,
      width: w * 1.2 * (n <= 6 ? 2 : n <= 9 ? 3 : 4),
    }}
  >
    {Array.from({ length: n }, (_, i) => (
      <svg key={i} width={w} height={(w * 19) / 24} viewBox="0 0 24 19">
        {i < full ? (
          <>
            <path d="M0 1h24v17H0Z" fill="#000" />
            <path d="m1 2 11 9L23 2" fill="none" stroke="#fff" strokeWidth="1.7" />
          </>
        ) : (
          <>
            <path d="M.6 1.6h22.8v15.8H.6Z" fill="#fff" stroke="#000" strokeWidth="1.2" />
            <path d="m1 2 11 9L23 2" fill="none" stroke="#000" strokeWidth="1.2" />
          </>
        )}
      </svg>
    ))}
  </div>
);
/** The little ferry from the top of the game, at sea. */
export const Ferry = () => (
  <svg width="430" height="300" viewBox="0 0 86 60">
    <path d="M6 33h63l-9 17H15ZM18 32V21h34v11ZM30 20V8h10v12Z" fill="#000" />
    <path d="M23 26.5h24" stroke="#fff" strokeWidth="2.4" strokeDasharray="3.4 3.4" />
    <path d="M0 50.5h86" stroke="#000" strokeWidth="1.6" />
    <path d="M4 55h14M30 55h26M66 55h16" stroke="#000" strokeWidth="1" />
  </svg>
);
