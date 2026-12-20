"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useLang, type Lang } from "@/lib/lang";
import { OPEN_VILLAGE_PATH } from "@/lib/openVillage";
import { BEATS } from "./legend";
import s from "./Book.module.css";

const COPY = {
  en: {
    title: "The story of ECHO",
    intro: "A legend from the village.",
    prev: "Previous page",
    next: "Next page",
    open: "Open the book",
    restart: "Start over",
    play: "Enter the world",
    page: (p: number) => (p === 0 ? "Cover" : `Page ${p} of ${last}`),
  },
  tr: {
    title: "ECHO’nun hikâyesi",
    intro: "Köyde anlatılan bir efsane.",
    prev: "Önceki sayfa",
    next: "Sonraki sayfa",
    open: "Kitabı aç",
    restart: "Başa dön",
    play: "Dünyaya gir",
    page: (p: number) => (p === 0 ? "Kapak" : `Sayfa ${p} / ${last}`),
  },
};
const last = BEATS.length - 1;

export default function LegendBook({ standalone = false }: { standalone?: boolean }) {
  const lang = useLang();
  const copy = COPY[lang];
  const Heading = standalone ? "h1" : "h2";
  const [{ page, from, compact }, setSpread] = useState<{ page: number; from?: number; compact?: boolean }>({ page: 0 });
  const turning = from !== undefined;
  const back = turning && from > page;
  const closing = back && page === 0;
  // Keep the stationary half of the old spread in place until the leaf lands.
  const left = turning && !compact && !back ? from : page;
  const right = back && !compact ? from : page;
  useEffect(() => {
    if (from === undefined) return;
    // Covers viewport changes and animations cancelled by reduced motion.
    const finish = () => setSpread({ page });
    const size = matchMedia("(max-width: 600px)");
    size.addEventListener("change", finish);
    const timer = setTimeout(finish, 750);
    return () => {
      size.removeEventListener("change", finish);
      clearTimeout(timer);
    };
  }, [from, page]);
  const nextControl = useRef<HTMLButtonElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const current = BEATS[page];
  const end = page === last;
  function goTo(n: number) {
    if (turning || n < 0 || n > last || n === page) return;
    if (n === 0 && document.activeElement?.hasAttribute("data-legend-prev")) {
      nextControl.current?.focus({ preventScroll: true });
    }
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setSpread({ page: n, from: reduced ? undefined : page, compact: matchMedia("(max-width: 600px)").matches });
  }
  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if ((e.key === " " || e.key === "Enter") && (e.target as HTMLElement).getAttribute("role") === "group") {
      e.preventDefault();
      goTo(end ? 0 : page + 1);
      return;
    }
    const targets: Record<string, number> = {
      ArrowRight: page + 1,
      PageDown: page + 1,
      ArrowLeft: page - 1,
      PageUp: page - 1,
      Home: 0,
      End: last,
    };
    if (Object.hasOwn(targets, e.key)) {
      e.preventDefault();
      goTo(targets[e.key]);
    }
  }
  const arrow = (
    <svg width="25" height="20" viewBox="0 0 25 20" stroke="currentColor" fill="none" strokeWidth="1.5" aria-hidden="true">
      <path d="M1 10H23M14 1L23 10 14 19" />
    </svg>
  );
  return (
    <section id="story" lang={lang} className={s.story} aria-labelledby="legend-title" onKeyDown={onKey}>
      <div className={s.title}>
        <Heading id="legend-title">{copy.title}</Heading>
        <p>{copy.intro}</p>
      </div>
      <div
        className={s.stage}
        role="group"
        tabIndex={0}
        aria-label={copy.title}
        aria-keyshortcuts="ArrowRight ArrowLeft PageUp PageDown Home End"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touch.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchCancel={() => {
          touch.current = null;
        }}
        onTouchEnd={(e) => {
          const start = touch.current;
          touch.current = null;
          if (!start || !e.changedTouches.length) return;
          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) > Math.max(40, 1.5 * Math.abs(dy))) goTo(page + (dx < 0 ? 1 : -1));
        }}
      >
        <div
          className={s.binding}
          data-cover={page === 0 && (!closing || compact)}
          data-opening={from === 0 && !compact}
          data-closing={closing && !compact}
          data-turning={turning}
          onClick={(e) => {
            if (window.getSelection()?.toString()) return;
            const bounds = e.currentTarget.getBoundingClientRect();
            goTo(page + (page > 0 && e.clientX < bounds.left + bounds.width / 2 ? -1 : 1));
          }}
        >
          {page === 0 && (!closing || compact) ? (
            <Cover lang={lang} />
          ) : (
            <>
              <div className={s.illustration} data-art-page={left} aria-hidden={turning}>
                {left !== 0 && <Drawing page={left} lang={lang} />}
              </div>
              <Words index={right} lang={lang} />
            </>
          )}
          {turning && (
            <div
              key={page}
              aria-hidden="true"
              className={back ? `${s.turn} ${s.back}` : s.turn}
              onAnimationEnd={(e) => {
                if (e.target === e.currentTarget) setSpread({ page });
              }}
            >
              <div className={s.front}>
                {from === 0 ? <Cover lang={lang} /> : compact ? (
                  <>
                    <div className={s.illustration}><Drawing page={from} lang={lang} /></div>
                    <Words index={from} lang={lang} />
                  </>
                ) : back ? <Drawing page={from} lang={lang} /> : <Words index={from} lang={lang} />}
              </div>
              {!compact && (
                <div className={s.reverse}>
                  {closing ? <Cover lang={lang} /> : back ? <Words index={page} lang={lang} /> : <Drawing page={page} lang={lang} />}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <div className={s.controls}>
        <div className={s.buttons}>
          {page > 0 && (
            <button type="button" className={s.prev} data-legend-prev aria-label={copy.prev} onClick={() => goTo(page - 1)}>
              {arrow}
            </button>
          )}
          <button
            type="button"
            className={s.next}
            ref={nextControl}
            key="next"
            data-legend-next
            onClick={() => goTo(end ? 0 : page + 1)}
          >
            {page === 0 ? copy.open : end ? copy.restart : copy.next}
            {arrow}
          </button>
          {end && (
            <a className={s.play} href={OPEN_VILLAGE_PATH}>
              {copy.play}
              {arrow}
            </a>
          )}
        </div>
        <div className={s.jumps}>
          {BEATS.map((b, i) => (
            <button
              key={b.id}
              type="button"
              aria-current={i === page ? "page" : undefined}
              aria-label={copy.page(i)}
              onClick={() => goTo(i)}
            >
              <span />
            </button>
          ))}
          <span aria-hidden="true" data-legend-count>
            {page === 0 ? copy.page(0) : `${page} / ${last}`}
          </span>
        </div>
      </div>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {copy.page(page)}. {current.line[lang]}
      </span>
      <noscript>
        <ol>
          {BEATS.slice(1).map((b) => (
            <li key={b.id}>{b.line[lang]}</li>
          ))}
        </ol>
      </noscript>
    </section>
  );
}

function Words({ index, lang }: { index: number; lang: Lang }) {
  return (
    <div className={s.words}>
      <p>{BEATS[index].line[lang]}</p>
      <span aria-hidden="true">{index}</span>
    </div>
  );
}

function Cover({ lang }: { lang: Lang }) {
  return (
    <div className={s.cover}>
      <p>{BEATS[0].line[lang]}</p>
      <Drawing page={0} lang={lang} />
    </div>
  );
}

// Each illustration uses the same ink and shore. The two colors reverse on the cover.
function Drawing({ page, lang }: { page: number; lang: Lang }) {
  return (
    <svg
      className={s.art}
      viewBox="0 0 300 300"
      role="img"
      aria-label={BEATS[page].alt[lang]}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      {page === 0 && (
        <>
          <circle cx="198" cy="103" r="57" fill="currentColor" />
          <path d="M37 82h47m-28 8h40M207 179h77M10 179h31M40 245h92m-27 9h84m24-20h50" />
          <Sail />
          <Sea y={199} />
          <Gulls />
        </>
      )}
      {page === 1 && (
        <>
          <circle cx="97" cy="112" r="54" fill="currentColor" />
          <path fill="white" d="M12 137h276v76H12" stroke="none" />
          <path d="M14 137H286M31 77h50m14 0h10m-89 8h49" />
          <path d="M57 85h30m0-8h13" stroke="white" />
          <Sea y={150} />
          <Gulls />
          <path d="M20 229Q96 216 111 206Q138 194 220 201Q165 222 163 238Q173 248 244 247Q136 259 58 250M27 221Q70 216 105 205M41 259h114m26-1h6m-46 9h15M175 238q33 4 82 1" />
          <path fill="currentColor" d="M123 216Q159 220 168 215L185 242L161 246Z" />
          <g transform="translate(145 216) scale(.85)">
            <Walker />
          </g>
          <path d="M68 229l-3-8m9 6 7-14m7 11 6-6M128 202l-2-5m6 5 3-7M208 256h6" />
        </>
      )}
      {page === 2 && <Branch />}
      {page === 3 && (
        <>
          <path d="M20 151Q36 147 58 151L125 151M173 151H239M247 151H285M68 142q22 3 52 0M178 142h35m10 0h13M31 163h67m127 0h40" />
          <circle cx="151" cy="91" r="65" />
          <g transform="translate(151 146) scale(1.22)">
            <Walker />
          </g>
          <g transform="translate(151 160) scale(-1.16 -1.17)">
            <Walker />
          </g>
          {[173, 184, 205, 220, 227, 241, 249, 256].map((y, i) => (
            <g key={y}>
              <path d={`M120 ${y}h70`} stroke="white" strokeWidth={(i % 3) + 2} />
              <path d={`M${i % 2 ? 68 : 162} ${y + 2}h${((i * 21) % 56) + 32}`} strokeWidth="1.2" />
            </g>
          ))}
          <path d="M80 251h26m32 17h23m-29 6h40M220 205h18M69 206h20M44 215h51M23 126h26m205 5h21" />
          <Gulls />
        </>
      )}
      {page === 4 && (
        <>
          <path d="M9 176h270M192 169l22-20 17 8 21-24 36 21M14 66H67m11 0h10m-60 8h26m136 31h42" />
          <Sea y={194} />
          <Sail passenger />
          <Gulls />
        </>
      )}
      {page === 5 && <Profiles />}
      {page === 6 && <Village />}
      {page === 7 && (
        <>
          <circle cx="153" cy="96" r="69" fill="currentColor" />
          <path stroke="white" strokeWidth="9" d="M72 113H223M72 128H223M72 143H223M72 158H223" />
          <path d="M24 157H276M48 61H91M36 67h21" />
          <Sea y={171} />
          <path fill="white" d="M87 179h132l46 96H41Z" />
          <path d="M101 179L67 275M122 179L106 275M145 179L143 275M165 179L179 275M186 179L215 275M206 179L249 275M80 196H227M69 216H237M56 242H249M151 191h14m-36 61h-11m20-28h-17m66 33h15" />
          <path fill="currentColor" d="M67 156h14v45H67zM220 156h14v45h-14zM18 201h19v76H18zM261 201h19v76h-19z" />
          <path strokeWidth="4" d="M25 213Q67 239 74 166M226 166Q244 234 272 212" />
          <g transform="translate(130 190) scale(.83)">
            <Walker />
          </g>
          <g transform="translate(171 190) scale(-.83 .83)">
            <Walker />
          </g>
          <Gulls />
        </>
      )}
    </svg>
  );
}

function Walker() {
  return (
    <g fill="currentColor">
      <path d="M-8-68Q-6-80 6-76Q14-74 13-65L16-60L12-59L11-53L5-53V-47H-5L-4-58Q-11-62-8-68Z" />
      <path d="M-5-51Q-16-47-16-30L-20-19H-13L-11-3L-14 0H-3L-1-24L5-2V0H19L11-5L9-21H17L11-42Q9-49-5-51Z" />
      <path stroke="white" d="M-8-39L-6-28L3-24M-11-19H-7M5-21H8" strokeWidth="1.6" />
    </g>
  );
}
function Sea({ y }: { y: number }) {
  return (
    <g className={s.waves} transform={`translate(0 ${y})`}>
      <path d="M12 0H93M113 0H137M173 0H211M222 0H287M37 9H58M89 11H159M167 11H176M210 9H257M19 21H67M136 22H197M245 21H277M62 32H76M107 31H164M187 34H209M224 34H252" />
    </g>
  );
}
function Gulls() {
  return (
    <g className={s.gulls}>
      <path d="M215 43q12-1 17 7 3-12 14-13M247 64q7-3 12 4 3-9 13-9M190 68q8-3 12 3 2-8 9-9" />
    </g>
  );
}
function Sail({ passenger = false }: { passenger?: boolean }) {
  return (
    <g className={s.sail}>
      <path fill="var(--paper)" d="M128 36L126 151L47 164Q109 110 128 36ZM139 59Q163 100 196 159L139 150Z" />
      <path d="M133 30V176M132 32H101L114 39L99 48H132M122 68Q99 123 69 151M145 92L145 145M149 120L149 143" />
      <path fill="currentColor" d="M35 165Q125 181 212 165L186 189H59Q45 185 35 165Z" />
      <path stroke="var(--paper)" d="M57 176Q141 189 193 176" />
      {passenger && (
        <g transform="translate(70 174) scale(.51)">
          <Walker />
        </g>
      )}
    </g>
  );
}

function Branch() {
  return (
    <>
      <path
        d="M17 111Q176 137 241 41M100 111Q86 77 45 56M137 105Q206 136 252 107M160 96Q158 56 171 35M175 110L200 147M72 116L66 145"
        strokeWidth="4"
      />
      {[
        [47, 56, 220],
        [77, 75, 162],
        [85, 84, 260],
        [112, 109, 246],
        [160, 71, 231],
        [168, 40, -40],
        [186, 84, -82],
        [227, 56, 8],
        [200, 91, 5],
        [214, 119, 46],
        [243, 113, -24],
        [44, 115, 113],
        [114, 116, 126],
      ].map(([x, y, r]) => (
        <g transform={`translate(${x} ${y}) rotate(${r})`} key={x}>
          <path fill="currentColor" d="M0 0Q9-23 42-9Q30 15 0 0Z" />
          <path stroke="white" strokeWidth="1.5" d="M4-1L30-7" />
        </g>
      ))}
      {[
        [59, 143],
        [77, 144],
        [67, 163],
        [184, 138],
        [204, 142],
        [191, 157],
      ].map(([x, y]) => (
        <g transform={`translate(${x} ${y})`} key={x}>
          <circle r="12" fill="currentColor" stroke="white" />
          <path d="M-6 0Q-6-4-2-6" stroke="white" />
        </g>
      ))}
      <path
        fill="white"
        strokeWidth="3.2"
        d="M37 257L88 207Q103 192 127 185L172 159C185 151 194 161 180 171L142 197L160 194Q176 194 180 202L204 188C218 180 224 188 214 198L169 238Q157 250 140 250H112L86 277Z"
      />
      <path d="M180 202Q192 207 183 215L153 233M156 216L185 199Q177 190 162 196L135 205M125 217L153 211M116 215Q108 223 106 235M74 240L49 263M81 246L61 266M210 179l15-9m-3 15 10-3" />
      <path fill="currentColor" d="M27 255L76 213L113 255L82 286Z" />
      <path d="M72 224L101 256M68 229L95 258" stroke="white" />
    </>
  );
}
function Profiles() {
  const cut =
    "M25 233Q66 217 66 188C40 169 18 148 18 107Q19 34 86 38Q129 40 118 94L133 129Q134 135 119 134L117 147L102 152L117 158L114 178Q113 185 96 184L99 214L123 242Z";
  return (
    <>
      <path d={cut} fill="currentColor" />
      <path d={cut} strokeWidth="3" transform="translate(300) scale(-1 1)" />
      {[0, 1].map((i) => (
        <g key={i} stroke={i ? "black" : "white"} transform={i ? "translate(300) scale(-1 1)" : undefined}>
          <path d="M75 93Q91 81 107 94M77 104Q94 95 108 106Q95 119 77 104ZM49 128Q35 119 40 111Q45 103 56 115" />
          <circle fill={i ? "black" : "white"} cx="97" cy="105" r="5" />
        </g>
      ))}
      <path className={s.gulls} d="M127 152H171M136 141L161 136M136 163L160 168" />
      <path d="M96 259H204M117 269H173" />
    </>
  );
}
function House({ x, y, k = 1 }: { x: number; y: number; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <path d="M-24 0V-27L-4-47L26-25V0Z" fill="white" />
      <path d="M-29-25L-7-50H14L35-25L9-24L-6-41L-23-25Z" fill="currentColor" />
      <path d="M10-24V0M17-16H21V-11H17ZM-11 0V-17H-3V0M0-37L8-28" fill="currentColor" />
    </g>
  );
}
function Village() {
  return (
    <>
      <path d="M20 159L70 134L87 138L122 114L168 117L222 104L284 129M27 198Q70 146 154 148Q237 150 280 174M106 276Q80 218 161 208C221 201 206 163 146 153M216 277Q148 242 194 228Q258 202 209 172Q179 154 146 153" />
      <path fill="white" d="M166 117L172 42H193L199 117Z" />
      <path fill="currentColor" d="M162 44L182 23L203 44ZM169 54H195L196 71H168ZM167 84H197L198 100H166Z" />
      <path d="M157 57H210M180 114V105H186V114M55 51h74M22 67h81M22 78h30" />
      <Gulls />
      <House x={96} y={136} k={0.8} />
      <House x={222} y={149} k={0.84} />
      <House x={135} y={183} />
      <House x={249} y={207} />
      <House x={60} y={231} k={1.35} />
      <path d="M178 199q8-6 9-12M158 202h4M131 234l10-4m68-1q18-9 19-22m-91 48 8 10m86-23h25M14 240h72m-29 10h13M64 120l-6-13m10 12 4-10" />
    </>
  );
}
