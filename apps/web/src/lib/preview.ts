/**
 * The look (DECISIONS C97): how long a visitor without a turn may walk the village before the
 * waitlist is put in front of them. Thirty seconds; it was ten for its first hour, too short to see
 * anything in.
 *
 * WHY THERE WAS ONE. The village opened in turns, and the page that said so asked for a name and an
 * email. A stranger asked to wait for a thing they have not seen has no reason to. So anyone could walk
 * in and look, for this long, and then the same short form stood where the village was. Since C137 the
 * village is open to everyone, and a look is given only where `ECHO_GATE=1` asks for one.
 *
 * A preview never enables the study chain or creates a player identity. Visitors can separately
 * choose local village memory in Your Echo. This setting never opts anyone into telemetry.
 *
 * Who is given a look and who the whole village is the server's to say, once, in `lib/previewPass.ts`.
 * This file is the number alone, so the landing can say it without carrying the server's half.
 */
export const PREVIEW_SECONDS = 30;
export const PREVIEW_MS = PREVIEW_SECONDS * 1000;
