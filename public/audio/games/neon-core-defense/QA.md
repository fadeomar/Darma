# Neon Core Defense audio preview QA

Draft: the actual listening and gameplay validation must happen on the preview before merge.
- Compare production and preview for 15 minutes, including sustained rapid fire, heavy weapon, core damage, wave start and repeated kills.
- Verify each of the 12 events is distinguishable and music does not mask alerts.
- Test weapon equip vs collection, game over then achievement, restart before achievement, mute, both volume sliders, pause/resume, background tab and unmount.
- Verify actual decoded assets and audible output on Chromium, Firefox, desktop Safari and iOS Safari. OGG decoding may be unsupported on older Safari; provide compatible assets before merge if necessary. Failed assets currently stay silent.
- Verify looping Pulse ambience (M4A may have encoder padding), no audible clipping, no long tails, no external runtime requests.
- Verify CI lint, typecheck and tests; performance and accessibility: important events retain visual and haptic feedback.

Audio levels and playback caps are provisional. No claim of subjective sound quality or successful browser testing until the preview is played.

## Audio comfort pass
- Compare SpacyLoop (previous release) with Pulse (preview); ensure the new background is calm but engaging, never competing with gameplay. Verify the M4A decodes on desktop and mobile.
- At the default 50% music slider, music bus target is 0.08 (previously 0.15). At max, target is 0.16. These are linear gain settings, not measured loudness percentages.
- Check gentle start and end fades, sustained firing, and music recovery after overlapping alerts. Music and SFX sliders remain independent.
- Verify weapons still feel distinct and important core damage remains clear despite lower combat levels and low-pass filters.
