# Bridge Master community audio

All files are by Kenney (https://kenney.nl), CC0 1.0 Universal:
https://creativecommons.org/publicdomain/zero/1.0/
Attribution is not required. Credit is given anyway.

Original packs:
- Interface Sounds: https://kenney.nl/assets/interface-sounds
- Impact Sounds: https://kenney.nl/assets/impact-sounds

Retrieved on 2026-12-24 from a third-party mirror,
https://github.com/Mcamento8/open-game-sfx-index, because kenney.nl refused
automated downloads. Each file's Git blob hash was matched against the mirror.
The files were not compared with Kenney's own archives. Names and bytes are
unchanged. No external requests at runtime.

| File | Used for | Git blob SHA |
| --- | --- | --- |
| impactWood_light_000.ogg | bridge released | `4bf6be62febf1de5f13b8bf33151118d8bb56c34` |
| impactWood_light_002.ogg | bridge released | `c27596a65dce07db55a3456ab8bf9b6561375d83` |
| impactPlank_medium_000.ogg | bridge lands | `70d13ee308b5df8d330bf427bd23e9e1da778683` |
| impactPlank_medium_002.ogg | bridge lands | `922a6db5962c504074811510e793002f75d3f0a9` |
| confirmation_001.ogg | perfect landing | `78f119c626bd8e9c18a19c0c9175d3e37d3a7a22` |
| minimize_007.ogg | bridge misses | `d45a554fcfb8a1fdae26ba61a1d1bce53f84a759` |
| impactSoft_heavy_000.ogg | game over | `1c321ef698c367144d0d55b52d7a680a4b8e5958` |
| click_002.ogg | start a run | `4564b888c25143eaed79c384a5ce02054813a41c` |

## Still to check

- Nobody has listened to these in the game yet. Play for 15 minutes before release.
- The files are Ogg Vorbis. Older Safari and iOS may not decode them, in which
  case the game stays silent. Test on a real iPhone.
- There is no background ambience yet (`AMBIENCE_FILE` is `null`).
