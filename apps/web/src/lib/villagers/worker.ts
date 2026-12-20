/** The worker: `LivesHost` with a page to talk to. Nothing is decided here (see `host.ts`). */
import { load } from "../brain/weights";
import { LivesHost, type FromLives, type ToLives } from "./host";

const page = self as unknown as {
  postMessage(m: FromLives, transfer: Transferable[]): void;
  onmessage: ((e: MessageEvent<ToLives>) => void) | null;
};

const host = new LivesHost({
  // asked about every time, since a day's list may have grown, and asked for again when nothing comes
  load: (path) => load(path, Infinity, "no-cache"),
  post: (m, transfer) => page.postMessage(m, transfer),
});
page.onmessage = (e) => host.hear(e.data);
