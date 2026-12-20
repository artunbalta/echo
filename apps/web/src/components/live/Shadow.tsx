"use client";

/**
 * A shadow of the point: two directions across a place that has a couple of hundred, and nothing at all of the part
 * without an end. It is drawn because a thing that moves is believed when it is seen to move, and it is called a shadow
 * wherever it is drawn, because most of where somebody is does not show in it. The directions have no names, so the
 * two sides of the drawing have none either.
 */
import { sayIn, type Lang } from "@/lib/say";
import type { Cast } from "@/lib/brain/cast";
import s from "./live.module.css";

const R = 3.3;
const put = (v: number) => Math.max(-R + 0.12, Math.min(R - 0.12, v));

export default function Shadow({ cast, name, lang }: { cast: Cast | null; /** Whose point it is. */ name: string; lang: Lang }) {
  const t = sayIn(lang), o = cast?.others, n = o ? o.length / 2 : 0;
  const line = cast?.path.map(([x, y], i) => `${i ? "L" : "M"}${put(x).toFixed(3)} ${put(y).toFixed(3)}`).join("") ?? "";
  const [x, y] = cast ? [put(cast.at[0]), put(cast.at[1])] : [0, 0], left = x > R * 0.45;
  return (
    <figure className={s.shadow} style={{ margin: 0 }}>
      <svg viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} role="img"
        aria-label={t(`A shadow of one point among ${n} invented people: how it has moved away from the middle, where people in general are.`, `${n} uydurma kişinin arasında bir noktanın gölgesi: genel olarak insanların durduğu ortadan nasıl uzaklaştığı.`)}>
        <path className={s.grid} d={`M${-R} 0H${R}M0 ${-R}V${R}`} />
        {Array.from({ length: n }, (_, i) => <circle key={i} className={s.other} cx={put(o![2 * i])} cy={put(o![2 * i + 1])} r="0.042" />)}
        <path className={s.trace} d={line} />
        <circle className={s.halo} cx={x} cy={y} r="0.185" />
        <circle className={s.spot} cx={x} cy={y} r="0.125" />
        <text className={s.who} x={x + (left ? -0.26 : 0.26)} y={y + 0.09} textAnchor={left ? "end" : "start"}>{name}</text>
      </svg>
      <figcaption>
        {t(
          "This is a shadow. A person is one point in a space with no last dimension; two of its directions fall on this square. Grey: people who do not exist.",
          "Bu bir gölge. İnsan, son boyutu olmayan bir uzayda tek bir nokta; bu kareye yönlerinden ikisi düşüyor. Griler: var olmayan insanlar.",
        )}
      </figcaption>
    </figure>
  );
}
