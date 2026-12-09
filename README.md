# Rythu Mitra · రైతు మిత్ర

Android farmer-support app built with Expo, TypeScript and Expo Router. Telugu is the default. The five bottom tabs are Prices, Alerts, **How it works**, Scan and Settings. The raised gold center tab explains free app notifications, offline prices and Telugu voice. No SMS, WhatsApp, paid APIs or sign-in screen.

**Pilot in progress.** The bundled offline leaf model covers six disease labels across chilli and cotton and reached **89.0% top-1 validation accuracy** on 200 held-out in-scope dataset images. The separate dataset test scored 87.0% on 200 in-scope images. These are dataset scores. Field performance, Telugu copy and audio still need local review. See [MODEL_CARD.md](MODEL_CARD.md) and [FIELD_TEST_PLAN.md](FIELD_TEST_PLAN.md).

## Project layout

| Path | Contents |
| --- | --- |
| `app/(tabs)/` | All five Expo Router screens and the custom tab bar |
| `i18n/` | Telugu and English UI strings |
| `lib/` and `components/` | Session, offline cache, accessible controls, voice, notifications and scan pipeline |
| `assets/` | Android app artwork, Telugu audio and the TFLite model |
| `supabase/migrations/` | Schema, row-level security, market read and alert outbox |
| `supabase/functions/ingest-forecast-push/` | Agmarknet ingestion, forecasts, alert evaluation and delivery |
| `supabase/schedules/` | Supabase Vault, pg_cron and pg_net scheduling instructions |
| `.github/workflows/mandi-cron.yml` | Opt-in GitHub Actions schedule fallback |
| `APP_BUILD_PROMPT.md` | Complete five-tab implementation brief |

## Try the offline preview on your phone

Open [Android offline preview builds](https://github.com/kowshik3383/rythu-mitra/actions/workflows/android-preview.yml), select a successful run, and download `rythu-mitra-android-preview` from Artifacts. Extract the ZIP and install `rythu-mitra-android-preview.apk`. It is a standalone preview with a separate Android app ID and a test signing key. Use it to test navigation, Telugu audio, camera/gallery and offline scanning. Live prices, alerts and push require the connected build below.

For the Warangal pilot, use the [operator runbook and physical-phone checklist](PILOT_RUNBOOK.md).

## Run on Android

1. Use Node 22.13+ and run `npm ci`. Copy `.env.example` to `.env`. Set the Supabase project URL and its **publishable** key. Leave server secrets on Supabase.
2. Link a free Expo account and project with `npx eas-cli login` and `npx eas-cli init`. If EAS asks you to edit the dynamic config manually, add the printed project UUID as `expo.extra.eas.projectId` in `app.json` or supply `EXPO_PUBLIC_EAS_PROJECT_ID` locally and to the EAS profiles. Set the corresponding public Supabase variables in the EAS build environments too.
3. In Firebase, create an Android app with the exact application ID `com.kowshik3383.rythumitra`. Put its client configuration in `google-services.json` locally. For EAS, set a file environment variable named `GOOGLE_SERVICES_JSON` in development, preview and production. Upload the FCM v1 **service account key** only through `npx eas-cli credentials -p android` → Google Service Account → push notifications. Keep it out of Git and out of the app.
4. Run `npx eas-cli build -p android --profile development`. Install the APK and run `npm start` to open it against Metro. Build the `preview` profile for a standalone APK with the model and audio bundled so the offline pilot can start in airplane mode. The `production` profile outputs an AAB.
5. On a physical Android phone, create the first alert and allow notifications. In an isolated test Supabase project, use a controlled matching source-priced rule and invoke the daily job, then verify receipt processing and the notification tap. Repeat with permission denied and with the app switch off. Test the preview APK with a missing Telugu system voice and without network access.

**Expo Go cannot run remote Android push or the native TFLite module.** Use a development build for development and a preview APK in the field. iOS is outside this release and iOS push requires a paid Apple Developer account. If the EAS Free build allowance runs out, wait for its renewal or build Android locally with `npm run android` and the Android SDK. Play Store publication is optional and Google Play registration can cost money. Direct APK testing needs neither store.

## Set up Supabase

1. Create a Free project and enable anonymous sign-in under Authentication. New devices obtain an anonymous identity on their first online read and retain it across normal relaunches. Device rows, rules and alerts belong to that identity. Public mandi data is read-only for signed-in devices. Deleting the app's data can remove the identity and access to its prior rules.
2. Run `npx supabase login`, `npx supabase link --project-ref YOUR_REF` and `npx supabase db push`. Create a data.gov.in API key and store `AGMARKNET_API_KEY` using Supabase Edge Function Secrets. Store a separate random `JOB_SECRET` of at least 32 characters, e.g. generated by `openssl rand -hex 32`. The Edge deployment already provides `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Keep these out of client variables and Git. Optionally set `EXPO_ACCESS_TOKEN` if Expo push security is enabled.
3. Deploy with `npx supabase functions deploy ingest-forecast-push`. The endpoint uses `x-job-secret` for authentication, including from the scheduler. It accepts POST JSON with `{"mode":"daily"}` or `{"mode":"receipts"}`. Invoke it once with `daily` using a private shell environment or the dashboard and check that markets and recent prices appear.
4. Add Vault entries `mandi_project_url` and `mandi_cron_secret`. The second must match `JOB_SECRET`. Then apply `supabase/schedules/mandi.sql` in the SQL editor. It runs the price job at 19:30 and 20:30 IST, giving a second chance for late data and for rules whose 24-hour cooldown expires after the first check. Receipt polling runs every 15 minutes.
5. For GitHub Actions instead, unschedule the two database jobs and add repository variables `MANDI_ACTIONS_CRON=true` and `MANDI_FUNCTION_URL=https://YOUR_REF.supabase.co/functions/v1/ingest-forecast-push`, plus Actions secret `MANDI_JOB_SECRET`. The scheduled job runs only from the default branch. GitHub may delay scheduled jobs.

### Data and operating costs

- Default scope is Andhra Pradesh and Telangana. `AGMARKNET_STATES` accepts up to four comma-separated upstream state names. `AGMARKNET_RESOURCE_ID` can override the resource if its schema stays compatible. The chilli series uses Agmarknet's **Dry Chillies** category. Prices are wholesale rupees per quintal. A composite mandi key includes state and district. If a day contains multiple varieties or grades, the app shows the median of their distinct reported modal prices and the outer min/max. No arrival volume is implied.
- Missing trading days appear as gaps. The app displays the last reported date when today's quote is absent. Fresh databases build their own history from the daily feed. To backfill the pilot, import an official historical export with the same input fields and aggregation, using `deno run --node-modules-dir=none --allow-read --allow-env --allow-net scripts/backfill-prices.ts /path/to/agmarknet.csv`. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in that local shell. The backfill keeps the last year of data and never fires alerts. Run the daily job after import to generate forecasts.
- The moving-average baseline uses seven available observations. Per-horizon low/high bounds use the 10th and 90th percentiles of rolling errors at the matching calendar horizon and are widened if needed to include the point estimate. A forecast needs at least ten comparable historical errors per horizon and a quote no more than three days old. A forecast rule compares each of the seven estimates to the latest rate and fires on the largest qualifying change. A target rule requires a report dated today. A cooldown applies for 24 hours per rule, including when the phone cannot receive push.
- The alert outbox records matches even if push is off. Expo sends are capped at 100 per request. The receipts job checks tickets after at least 15 minutes, removes tokens reported as `DeviceNotRegistered` and drains queued sends. A successful receipt means Expo passed the message to the platform push service. A timed-out or ambiguous send is recorded and left unretried to reduce duplicate notifications. Expo/FCM may still deliver a duplicate on rare occasions. Events expire after 90 days, rates after 365 days and old forecast rows after 10 days.
- At pilot scale, Agmarknet, Supabase Free, FCM and Expo Push can run without a monthly service bill. Normal mobile data can apply. Monitor Supabase database size, Edge invocation and CPU usage, egress, and any project pausing. The default scheduling uses about 3,000 function invocations per month before manually triggered runs. Check `mandi_job_runs`, Edge logs, `cron.job_run_details`, `net._http_response` during its retention window, and alert delivery/error counts. Check Expo and GitHub usage dashboards before increasing scope.

### Check the import and alert outbox

Run these read-only queries in the Supabase SQL editor with operator access:

```sql
select job, last_successful_import_at, started_at, finished_at, outcome
from public.mandi_job_runs
order by job;

select status, error_code, count(*) as events
from public.alert_events
where sent_at >= now() - interval '24 hours'
group by status, error_code
order by status, error_code;
```

The daily import timestamp is set when the job processes at least one valid price row and finishes alert matching. A later push failure can mark the run `error` while preserving that import timestamp. Check the latest market reporting date separately for freshness. Older installations show an empty import timestamp until their next successful import. Alert History shows each alert's delivery state on the phone.

Run the replay and notification-eligibility fixture against a disposable local database with the migrations applied:

```sh
psql 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' \
  -v ON_ERROR_STOP=1 -f tests/mandi-alerts.sql
```

After `npm ci`, exercise the Edge handler with stubbed Agmarknet, Supabase and Expo responses:

```sh
deno run --node-modules-dir=manual --cached-only --allow-env \
  --allow-read=supabase/functions/ingest-forecast-push tests/mandi-push.fixture.mjs
```

The fixture denies runtime network access and simulates both a rejected push and a timeout.

Official references: [Agmarknet](https://data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi) · [Supabase scheduling](https://supabase.com/docs/guides/functions/schedule-functions) · [Supabase pricing](https://supabase.com/pricing) · [Expo push setup](https://docs.expo.dev/push-notifications/push-notifications-setup/) · [Expo push tickets and receipts](https://docs.expo.dev/push-notifications/sending-notifications/) · [Expo plans](https://expo.dev/pricing)

## Voice and release checks

The app checks Android speech voices at launch. Telugu playback uses `te-IN` when available. Bundled Telugu clips cover Help, voice test, prices, alert history, and scan outcomes. Price playback composes digit and place-value clips. The pilot clips were generated offline with eSpeak NG Telugu and encode only the script text. Regenerate with `node --experimental-strip-types scripts/generate-voice.mjs` plus `espeak-ng` and `ffmpeg`. Replace or approve each spoken clip after native Telugu review. Market names are displayed as published in Agmarknet.

Local checks passed for the Expo Android export and native prebuild, app type checking, forecast and voice tests, schema/RLS on a local PostgreSQL runtime, and model inference under LiteRT 1.4.0. Run `npm run typecheck`,  `npm test` and `npx expo export --platform android`. Check the Edge Function with `deno check --node-modules-dir=none supabase/functions/ingest-forecast-push/index.ts`. Before public release, complete the Android device checks, verify the live data and push path, have a native Telugu speaker review the strings and audio, have an agricultural extension reviewer approve the remedies, and complete the field pilot.

## Photography

Rythu Mitra bundles resized real photographs for its welcome screen, mandi header, Scan backdrop and crop selectors. The photos are available offline. The decorative field pictures illustrate farming. Mandi prices and leaf scan results come from their own data and inputs. [Pexels License](https://www.pexels.com/license/)

- Welcome tractor · [Jannis Knorr](https://www.pexels.com/photo/green-tractor-parked-on-hayfield-5018415/)
- Sunset crops · [Hert Niks](https://www.pexels.com/photo/cropland-with-wheat-at-sunset-26763448/)
- Aerial field · [Mark Stebnicki](https://www.pexels.com/photo/aerial-view-of-a-field-during-harvest-18900720/)
- Chilli · [Ellie Burgin](https://www.pexels.com/photo/close-up-shot-of-chili-peppers-10614246/)
- Cotton · [Shree_clips B](https://www.pexels.com/photo/close-up-of-cotton-plant-in-bloom-outdoors-35147220/)
