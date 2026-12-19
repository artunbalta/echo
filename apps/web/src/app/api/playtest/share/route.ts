import { fromHere } from "@/lib/fromHere";
import { rateLimit } from "@/lib/rateLimit";
import { consentVersion, studyConsent, parseReading } from "@/lib/live/protocol";
import { failure, idFrom, json, respond, withdraw, write } from "@/lib/live/server";
export const runtime = "nodejs";
export async function POST(req: Request) {
  if (!fromHere(req)) return failure(403);
  const x = await json(req);
  const id = idFrom(x?.secret);
  if (!id) return failure(400);
  const remove = x.remove === true;
  const record = parseReading(x.data);
  if (
    !remove &&
    (!record ||
      x.consent !== (record.study ? studyConsent : consentVersion) ||
      !Number.isSafeInteger(x.v) ||
      x.v < 1)
  )
    return failure(400);
  try {
    const rate = await rateLimit(req, {
      bucket: remove ? "research-erase" : "research",
      windowMs: 60000,
      max: remove ? 80 : 600,
      onUnavailable: "deny",
    });
    if (!rate.ok) return failure(rate.reason === "limit" ? 429 : 503);
    if (remove) {
      await withdraw(id);
      return respond({ ok: true });
    }
    const status = await write(id, x.v, record!);
    return status === 200 ? respond({ ok: true }) : failure(status);
  } catch {
    return failure();
  }
}
