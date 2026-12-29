/** Where one sentence ends and the next begins. The stop after Dr. or Prof. is no end: "my boss is Dr. Patel" is one sentence, and so is "danışmanım Prof. Ada Kaya" (C186). */
const SHORT = String.raw`(?<![\p{L}])(?:[DdMmSJ]r|M(?:r)?s|Prof|Doç|Uzm|Av|Sn|St|Ph\.D|No)`;
export const STOP = new RegExp(String.raw`(?<=[.!?…])(?<!${SHORT}\.)\s+|\n+`, 'u');
/** A sentence where it stands in a text, with its stops. */
export const SENTENCE = new RegExp(String.raw`\S(?:[^.!?…\n]|[.!?…](?!\s|$)|(?<=${SHORT}\.)(?=[ \t])|(?<=${SHORT})\.(?=[ \t]+\S))*[.!?…]*`, 'gu');
