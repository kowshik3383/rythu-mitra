# Rythu Mitra field test plan

**Status** · Pilot in progress. The recruitment targets and success thresholds below are planned measurements.

## Participants and setup

Recruit 8–12 Telugu-speaking chilli and/or cotton farmers through local farmer producer organisations or extension staff around two mandis in Andhra Pradesh or Telangana. Include people with limited smartphone experience and people using older Android devices or intermittent mobile data. Invite a native Telugu reviewer and an agricultural extension officer to approve text, audio, leaf labels and proposed guidance. Obtain consent in Telugu and use participant codes. Participation is optional and farmers can stop at any time.

Use preview APKs on at least two Android models, including Android 13 or later. Start each farmer with an unused app installation and a clearly identified pilot project. Preload real reported mandi data and a small group of known-price test rules for the observation period. Use at least one phone with a Telugu system voice and one without. Obtain consent before retaining any leaf image for review. Keep device identifiers, phone numbers, names and unrelated photos out of the research notes.

## Tasks and metrics

| Task | What to do | Planned success |
| --- | --- | --- |
| Set a mandi alert | Pick the crop and mandi, set a target, explain the permission screen, then save. Also check pause, resume and delete. Ask some farmers to deny permission and find in-app history, then use Open settings. | At least 80% save without hints within 2 minutes. Every participant who denies permission can still use the app and find the history. |
| Hear a price | Find the current or most recent price. Tap the speaker. In airplane mode, repeat with saved data. Repeat at least once using bundled clips without a Telugu system voice. | At least 80% repeat both the crop and correct price from the audio within 60 seconds. All previously cached selections survive an airplane-mode relaunch. |
| Find and explain Help | Find the raised center tab. Play the free-alert and offline cards. Explain when a notification arrives and what a forecast means. | At least 80% find the tab within 30 seconds and correctly explain app alerts, data charges and estimates. |
| Scan 10 leaves | Use camera and gallery with the chosen crop, including 3 visibly healthy leaves, 5 extension-reviewed symptomatic leaves and 2 blurry/out-of-scope cases. Use both crops across the pilot. Run at least three scans offline. | At least 80% complete the first scan without prompting within 90 seconds. Record accepted precision and abstention per class and crop. Proposed gate is at least 90% correct among accepted supported cases, at least 90% abstention for invalid/out-of-scope cases, and comprehensible Telugu guidance for at least 80% of accepted cases. |
| Verify push | Trigger a known match in the pilot project. Test foreground and background push, permission denial, reconnecting and notification settings. Confirm a repeated evaluation does not produce a second event within 24 hours. | Connected, permitted devices receive the test push in the observation window. Denied or disabled devices retain the in-app history. No duplicate alert fires during the cooldown. |

## Recording sheet

For each task, record participant code, crop and mandi, Android version, network state, device voice or bundled audio, completion time in seconds, success without help, prompts, errors, permission choice, whether the Telugu voice was understood, and the farmer’s own explanation. For scan, also record a coded leaf ID, ground truth from the reviewer, whether the result was accepted or unsure, displayed label, score, photo source, retry count and whether guidance was understood. Compare results by crop and record the denominators. Preserve unknown ground-truth cases as unknown. Track push time, receipt status, arrival time and duplicate count in the test project.

## Farmer feedback form

1. ధర అలర్ట్ పెట్టడం ఎంత సులభంగా అనిపించింది? / How easy was setting an alert? (1–5)
2. ధర చెప్పిన గొంతు అర్థమైందా? / Was the spoken price clear? (Yes / Partly / No)
3. ఆకు ఫలితం, తర్వాత ఏం చేయాలో అర్థమైందా? / Did you understand the result and what to do? (Yes / Partly / No)
4. ఇంటర్నెట్ లేకున్నా ఏవి పనిచేశాయి? / What worked with mobile data turned off? (Open response)
5. ఈ యాప్‌లో మీరు మార్చాలనుకునేది ఏమిటి? / What would you change in the app? (Open response)

Use assisted oral responses where preferred. Document actual participant count and results after the sessions and review the release gates with a Telugu reviewer and extension officer.
