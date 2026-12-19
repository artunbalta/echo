import { Receipts } from "@/components/live/Sharing";
import s from "../Study.module.css";
export const metadata = { title: "Shared runs · ECHO", robots: { index: false } };
export default function Page() {
  return (
    <main className={s.page} lang="en">
      <div className={s.shell}>
        <header>
          <b>ECHO</b>
          <a href="/playtest">Playtest</a>
        </header>
        <div className={s.content}>
          <h1>Your shared runs</h1>
          <p>
            Live sharing is optional. You can play privately. Each run starts with a new random code. Only the ECHO
            research owner can open the dashboard.
          </p>
          <p>
            If you opt in, ECHO receives timing, progress, scores, individual prediction errors and feedback you
            submit. In a friends test both people must agree. In free play the visible history and new measured
            choices are included. For a return ticket, consent covers both days on this browser.
          </p>
          <p>
            Reports exclude names, messages and individual reply labels. For Village letters, a separate opt-in
            shares three acceptance rates and three mean forecasts by request type. A rate of zero or one reveals
            both replies of that type. A study link can identify the recruitment group. Scores may reveal choices,
            especially in short stories. Hosting may generate connection logs. A separate rate limiter uses a
            hashed network address.
          </p>
          <p>
            Closing a tab stops live updates. Reports expire after 30 days and are removed by a daily cleanup.
            Delete a report below to stop sharing and remove it sooner. Keep this browser’s data until then.
            Clearing browser storage removes your deletion key, not the report.
          </p>
          <Receipts />
        </div>
      </div>
    </main>
  );
}
