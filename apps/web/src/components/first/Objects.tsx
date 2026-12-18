export function Mark({
  name = "arrow",
}: {
  name?:
    | "arrow"
    | "mail"
    | "sound"
    | "mute"
    | "close"
    | "lock"
    | "group"
    | "back"
    | "check"
    | "play"
    | "down"
    | "return";
}) {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d={
          {
            arrow: "M4 12h16m-6-6 6 6-6 6",
            back: "M20 12H4m6 6-6-6 6-6",
            check: "m4 12 5 5L20 6",
            close: "m5 5 14 14M19 5 5 19",
            play: "m7 4 12 8-12 8z",
            down: "M12 3v18m-6-6 6 6 6-6",
            mail: "M3 5H21V19H3ZM3 6l9 7 9-7M3 19l7-8M21 19l-7-8",
            lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3",
            sound: "M3 9h4l5-5v16l-5-5H3ZM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14",
            mute: "M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6",
            group:
              "M2 20v-1a6 6 0 0 1 12 0v1M8 4a3.5 3.5 0 1 0 .01 7A3.5 3.5 0 0 0 8 4M15 4a3.5 3.5 0 0 1 0 7m2 2a6 6 0 0 1 5 6v1",
            return: "M21 10a9 9 0 1 1-3-5L21 8M21 2v6h-6M12 7v5l3 2",
          }[name]
        }
      />
    </svg>
  );
}
