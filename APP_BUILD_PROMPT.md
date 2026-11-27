# Build prompt for Rythu Mitra

Build Rythu Mitra, an Android-first farmer-support app using Expo React Native, TypeScript, Expo Router, an EAS development build, and Supabase Free. Provide mandi prices and price alerts plus offline crop-leaf scanning. Services must be free to operate at pilot scale. Use Agmarknet, Expo Push and FCM. Exclude SMS, WhatsApp and paid APIs.

## Five bottom tabs

| Order | English | Telugu | Requirements |
| --- | --- | --- | --- |
| 1 | Prices | ధరలు | Pick chilli or cotton and a mandi. Show the reported modal price in rupees per quintal, its date, a 30-day chart with missing days as gaps, and seven days of estimates with a shaded low/high range. Label forecasts as estimates. Cache prices and forecasts, show when the cache was refreshed, and add Telugu speaker controls. |
| 2 | Alerts | అలర్ట్‌లు | Create, list, pause, resume and delete target-price or percentage forecast rules. Show alert history with Telugu playback. Ask permission on first creation with a plain-language explanation. Keep in-app history usable if denied and offer Open settings. |
| 3 | How it works | ఎలా పనిచేస్తుంది | Raise a larger gold icon above the center of the tab bar. Show five large icon cards with one short Telugu line each and a speaker control. Use the five messages below and the mobile-data footer. |
| 4 | Scan | స్కాన్ | Choose chilli or cotton and use a camera or gallery leaf photo. Run bundled TFLite via `react-native-fast-tflite` fully on-device. Match the training resize and normalization. Show the disease, confidence and a Telugu remedy. Automatically read the outcome aloud. Below the validated confidence threshold, show a retake message and photo tips. |
| 5 | Settings | సెట్టింగ్స్ | Provide language, preferred crop/mandi, push toggle, voice test, clear saved data and app version. |

The five center-tab cards explain that the app offers mandi alerts and crop disease scanning, app alerts are free without SMS or WhatsApp charges, farmers pick a crop, mandi and target price and prices are checked daily, saved prices and forecasts work offline while push needs a connection, and speakers read prices and alerts in Telugu. Footer wording is “No message charges. Normal mobile data may apply.” Keep EAS, Firebase and store setup in the README. Telugu is the default. Maintain Telugu and English strings in `i18n/te.ts` and `i18n/en.ts`. A native Telugu speaker must review the copy and the voice clips before release. Use high contrast, simple language and minimum 48dp targets.

## Backend and daily job

- Use Supabase anonymous sign-in and persist the session on-device. Use RLS to limit device, rule and event records to `auth.uid()`. Give authenticated app readers read-only access to shared market data. Keep daily job writes on the server.
- Define `devices`, `prices`, `forecasts`, `alert_rules` and `alert_events`. Key prices on date, crop and mandi. Store forecast point, low and high values, method and timestamps. Keep alert firing and event creation in one transaction.
- Implement `ingest-forecast-push`. Read the free Agmarknet API key from Edge secrets. Handle retries, pagination, invalid rows and missing days and upsert current data. Forecast with a simple rolling baseline and historical residual quantiles. Evaluate all active rules with a strict per-rule 24-hour cooldown.
- Send Telugu pushes with plain numbers through Expo in batches of up to 100, check receipts, and clear invalid tokens. Schedule with `pg_cron` and `pg_net`, with an opt-in GitHub Actions fallback. Monitor free-tier quotas and delivery failures.
- Register an Android notification channel and use the Expo notifications config plugin. Configure FCM v1 through EAS. Provide development and preview APK profiles and a production profile. Document why Expo Go cannot run the app and the future iOS push account fee in the README.

## Offline voice and scan evidence

Check `Speech.getAvailableVoicesAsync()` on launch and use `expo-speech` with `te-IN`. Bundle offline Telugu audio for digits, place values, crop names and remedies. Compose prices aloud from those clips when the Telugu system voice is unavailable. Keep leaf photos and inference on the device. Include a model card listing input shape, label order, normalization, threshold, dataset licenses, held-out results and field limitations. Fill disease count, crop count and validation accuracy only from actual held-out evaluation. Mark field work “pilot in progress” until it occurs.

Deliver the source tree, Supabase migrations and policies, Edge Function, schedules, all five screens, bundled audio and model, EAS config, setup README, and a field test plan with recruitment, alert and voice tasks, a 10-leaf scan task, success metrics, observable fields and a feedback form. Verify through the normal Android entry point and report what was actually tested.
