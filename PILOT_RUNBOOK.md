# Warangal dry-chilli Android pilot

The pilot covers Dry Chillies at Warangal APMC in Telangana. Prices are
reported in rupees per quintal. Record the app commit, build run, APK checksum,
phone model, Android version, and tester before starting.

## Choose the build

- Use the [Android offline preview workflow](https://github.com/kowshik3383/rythu-mitra/actions/workflows/android-preview.yml)
  to validate installation, cold offline launch, and bundled Telugu audio.
  Download the ZIP for the intended commit. Compare the APK against `SHA256SUMS`
  before installing. This APK uses the `.preview` application ID.
- Use the [connected Android setup](README.md#run-on-android) with an isolated
  pilot Supabase project for live prices, cached values, and real push checks.
  Apply the repository migrations before running the updated Edge Function.
  Use a connected pilot build for the checks below that need Supabase or Expo Push.

## Verify the source and diagnose stale prices

1. In the pilot environment, use the configured Agmarknet resource to filter
   Telangana, Warangal APMC and Dry Chillies. Check the actual arrival date
   and the reported varieties. The displayed modal is the app's median of
   valid, deduplicated variety/grade rows for that market and date.
2. Compare those rows against the connected app's newest reported date and
   modal. A newer **Prices checked** timestamp can appear beside an older
   mandi report. Record both dates and avoid describing the price as today's
   quote if the report is older.
3. Use the [operator queries](README.md#check-the-import-and-alert-outbox) for
   the last successful import and grouped alert outcomes. A failed push can
   mark a job as failed after the import succeeded. If prices did not update,
   inspect the daily invocation and check that valid source records exist
   before retrying in the isolated pilot. Check that the replay preserves one
   price row per market and report date.
4. For an alert, compare its history status with the outbox outcome code.
   **Sent to Expo** is a ticket, and **Accepted by push service** is a receipt.
   Confirm actual arrival on the phone. Wait for the normal receipt settlement
   after an ambiguous send instead of manually sending another copy.

## Physical-phone checklist

- [ ] **Cold offline.** Fresh-install the offline preview, turn on airplane mode,
  and open Prices. Confirm the app shows that prices are unavailable and
  offers a retry. On a phone without a Telugu system voice, run Settings → Test voice to check the bundled audio.
- [ ] **Connected quote.** On the connected build, select Warangal APMC and
  Chilli. Compare the report date and modal with the verified source. Have a
  Telugu speaker confirm that the price speaker reads the displayed amount
  and the rupees-per-quintal unit. Repeat using the bundled fallback when the
  phone has no Telugu system voice.
- [ ] **Cached restart and reconnect.** With a connected quote saved, enable
  airplane mode, close and reopen the app, and verify the saved price and date.
  Restore connectivity, return to the app or tap Retry, and check that the
  saved marker gives way to the online check timestamp.
- [ ] **Permission denied and app switch off.** Test each setting separately on
  the connected build with a controlled matching rule. Verify the alert
  appears in history and the phone receives no push. With the rule itself
  paused, verify that the rule produces no new alert.
- [ ] **Permission allowed.** With the connected build and a controlled matching
  rule, verify one history entry, one push on the phone, and navigation to
  Alerts from the notification. Replaying the same ingestion within the
  existing cooldown should create no duplicate entry.
- [ ] **Push failure.** In the isolated pilot, compare the on-phone History
  result with a controlled failure in the outbox. Verify the last successful
  import remains visible to the operator. Use the local stub fixture to
  exercise HTTP rejection and timeout repeatably.

Record pass/fail, report date, and observed status for each check. A successful
APK build verifies packaging and basic automated checks. Connected data and
device behavior are pilot signoff checks.
