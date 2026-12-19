# ECHO research collection · live-1

Open /playtest/dashboard on a private screen and sign in with the owner key. Choose a study, then use Copy link to get the participant URL. Never send the owner file, key or a screenshot of a participant record to a participant. The owner session lasts eight hours. Sign out when finished.

The Waitlist section shows the confirmed address count toward a goal of 1,000. Open View signups to read the latest 25 entries, then Older for the next page. It refreshes every 30 seconds while visible. The contacts are invitation requests only. They stay separate from research data, exports and the 30-day study retention policy. The goal does not cap registration.

## Return ticket and live protocols

| Tab | Participant path | Measured result |
| --- | --- | --- |
| Village letters | /playtest/study | 18 forecasts before learning and six held-out replies. Use this for model comparisons. |
| First visit | /playtest | First-use progression, three scored calls, elapsed time and optional structured feedback. |
| Friends | /playtest/pair | Three calls on one device, handoff and comparison times, optional friction response. Both people must opt in. |
| Return ticket | /first | Save the crossing and choose sharing on that screen. The next ferry opens 20 hours after the last forecast. The save expires seven days after creation. |
| Free play | /parcel/84dcee5ffffffff#learning | In the Loss curve tab, expand Share with ECHO research. This visit shares updates to a rolling window of up to 120 scorable events, including history shown on that device. |

Sharing starts only with explicit permission and a run-specific random key. A saved ticket can resume that permission for the same story. Closing a tab can leave a partial report. A running share sends the newest snapshot once any pending write completes. A failed update shows Retry. A live record and a manually accepted file can describe the same run. Analyse these cohorts separately.

Use the in-game delete button or /playtest/privacy in the same browser to withdraw. An independent deletion marker masks a late update even if another tab was sending. A shared device user can erase other runs on that browser. Losses can reveal replies, especially in very short stories. Avoid collecting names or pairing these records with outside data.

## Reading the curves

Per-choice log loss is the negative natural logarithm of the probability assigned to the observed choice before the update. The first ferry choice is context. The fourth scored ticket prediction is fixed before leaving on day one. For the letters, decisions 19 through 24 use squared probability error (Brier loss), scored separately. Forecasts at 6, 12 and 18 are frozen across all six probes. The main comparison in Study 05 is Echo at 6 minus Echo at 18. See [Study 05](../first/STUDY-05.md) for the 12-reply checkpoint, controls, fixed groups and inference. A positive value favours Echo. Even odds have Brier loss 0.25. Network is the neural component. No trace removes only the online activity trace. Both forecasts retain the same note history.

Reports round individual losses to six decimal places. Each eligible run has equal weight. The running mean at k uses the first k values of runs that reached k. The displayed sample size can change. Partial probes appear on the chart but only sets of six contribute to the final comparison. No smoothing forces loss to fall. The plotted series describe the participating runs. A run is self-reported and can be repeated or edited. These are exploratory results subject to selection and attrition. A recent update within 90 seconds gives no assurance someone is still playing. For retention, compare mature tickets with comparable follow-up and record the number of invitations separately.

## Operations

Use a private Supabase Storage bucket named echo-research-83 with a 16 KiB object cap, application/json only and no public, anonymous or participant policies. Use the existing server-side admin client. Production Vercel deployments use runs and other deployments use sandbox. To provision or rotate an owner key, create a new random 32-byte value offline, keep the lowercase hex string in a private password store, and place only its SHA-256 digest of the hex text under the hash property in control/owner.json. Key rotation does not terminate issued sessions before expiry.

The service-role secret supplies the envelope and session keys. Plan a controlled migration of retained records before rotating it. The browser receives neither the secret nor a storage URL. The private endpoint checks a signed HttpOnly cookie and serves responses with no-store. It lists changes every five seconds while the dashboard is visible and retrieves changed records in batches of up to 24. Monitor storage, latency and request costs as cohorts grow. Synthetic replay does not establish simultaneous-user capacity.

Reports and empty withdrawal markers are removed by the scheduled waitlist sweep. Access to results ends 30 days after the first accepted snapshot, even between sweeps. Monitor the research expiry warning in cron logs. Connection logs and the hashed-address rate limiter are separate from these reports. Review hosting and storage retention with the study owner before recruitment.
