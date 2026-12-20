// Both the film canvas and the interactive scene draw this same silhouette.
export const pouchOutline =
  "M-48 -150Q-38 -167 -21 -158Q-8 -172 9 -158Q25 -171 46 -151L29 -126C30 -98 95 -65 74 -23C55 13 -59 7 -72 -21C-89 -66 -35 -102 -29 -125Z";

export const pouchStrokes = [
  { d: "M-33 -126Q2 -119 36 -126", width: 5, white: true },
  { d: "M30 -123C60 -126 78 -147 83 -124C90 -106 42 -107 31 -123Q81 -95 76 -74", width: 5, white: false },
  { d: "M-27 -111C-50 -66 -61 -60 -54 -34", width: 5, white: true },
  { d: "M-9 -114Q-13 -89 -23 -77", width: 4, white: true },
] as const;
