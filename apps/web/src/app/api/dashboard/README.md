# Local Forenod dashboard

From the repository root, start the development server with `FORENOD_NO_CLOCK=1 npm run dev -w @forenod/web`. Open [the dashboard](http://localhost:4747/dashboard) in the same browser profile and on the same origin as the village. The personal dashboard and village use separate stores. A different port or hostname opens different stores.

## Local dependencies

- Put `whisper-cli` and `llama-completion` on the development server's PATH. The dashboard launches each program for a single request. It does not run a persistent model server.
- For speech, put `ggml-large-v3-turbo-q5_0.bin` or `ggml-base.bin` in `apps/web/.data`, or set `FORENOD_WHISPER_MODEL` to an absolute model path.
- For diary organization and scenario generation, put `Qwen3.5-4B-Q4_K_M.gguf` in `apps/web/.data`, or set `FORENOD_STORY_MODEL` to an absolute path to a compatible model. The prompt uses Qwen chat tokens. Model binaries are untracked.
- This API accepts same-origin requests in local development only. Granola and Google Calendar require separate credentials. On the live site Granola is asked through `/api/masa/granola`, for whoever is signed in. Neither integration is needed to record a diary.

## Data and learning

The microphone button saves the transcript in the personal profile even when recording starts in the example profile. After the first permission prompt, click once to start and again to save. The recorder stops automatically shortly before five minutes. Local inference uses temporary files, which the server removes in its request cleanup. The dashboard stores unencrypted text in browser local storage. Diary links retain the sentence used as supporting evidence. Removing an entry also removes any unreferenced, unedited entities it created.

Only the personal profile can read consented village signals. The scene worker derives a temporary model from the village's saved point, live answers when available, and the current set of records. An upload adds context. A saved human choice or correction provides a training label. Autoplay never labels its own choices. The mapping from village actions to personal decisions is experimental. Generated scenarios and option weights have no measured predictive accuracy.

## Verification

Run `npm run typecheck -w @forenod/web`. From `apps/web`, run `node --import tsx --test tests/dashboard.test.mts tests/brain.test.mts tests/worldHud.test.mts tests/worldActs.test.mts`. These tests do not require microphone access or model downloads.
- Official pages are watched on the live site only (`src/lib/disari`). To watch them from this computer set `FORENOD_DISARI=acik`; what was seen is then kept in `apps/web/.data/disari.json`. `FORENOD_DISARI=kapali` closes it on the live site too.
