import s from './Door.module.css';

/** The door of the film, as a thing on the page. Open, there is somebody in it, or nobody. */
export default function Door({
  open,
  empty,
  dark,
  label,
}: {
  open?: boolean;
  /** nobody is there */ empty?: boolean;
  /** what is asked for cannot be undone */ dark?: boolean;
  label?: string;
}) {
  return (
    <div
      className={s.door}
      data-open={open || undefined}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <div className={s.hole}>
        {!empty && (
          <svg
            className={s.who}
            viewBox="-120 -356 330 372"
            fill="#000"
            stroke="#000"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <g fill="none">
              <path d="M-4-126-22-67" strokeWidth="32" />
              <path d="M-22-67-59-16" strokeWidth="25" />
              <path d="M-4-126 37-75" strokeWidth="32" />
              <path d="M37-75 59-16" strokeWidth="25" />
            </g>
            <path stroke="none" d="M-73-21h23q3 6 18 8l7 13h-49ZM45-21h23q3 6 18 8l7 13H44Z" />
            <g transform="translate(0 -126) rotate(5.7)">
              <path stroke="none" d="M-33 10L-28-91C-22-136 20-130 29-96L34 11ZM-13-133h24v33h-24Z" />
              <g transform="translate(0 -149)">
                <path
                  stroke="none"
                  d="M-19 10C-61-35 16-65 23-23L33-5H26V11Q23 21 4 16L-3 26ZM-34-24Q-22-61 18-48L25-27Z"
                />
                <path d="M-31-24H38" fill="none" strokeWidth="8" />
                <circle cx="15" cy="-10" r="3.5" fill="#fff" stroke="none" />
              </g>
              <g transform="translate(-3 -96) rotate(-71)">
                <path d="M1 0Q-4 63 7 95" fill="none" stroke="#fff" strokeWidth="31" />
                <path d="M1-4Q-4 63 7 95" fill="none" strokeWidth="25" />
                <g transform="translate(9 112) rotate(66)" stroke="none">
                  <path d="M-13-78H99V6H-13Z" />
                  {dark ? (
                    <path d="m26-56 36 40m0-40L26-16" stroke="#fff" strokeWidth="8" fill="none" />
                  ) : (
                    <>
                      <path d="M-8-73H94V1H-8Z" fill="#fff" />
                      <path d="M4-58h60v6H4ZM4-42h76v6H4ZM4-26h44v6H4Z" />
                    </>
                  )}
                </g>
              </g>
            </g>
          </svg>
        )}
      </div>
      <div className={s.leaf}>
        <i />
        <b />
        <b />
        <u />
      </div>
    </div>
  );
}
