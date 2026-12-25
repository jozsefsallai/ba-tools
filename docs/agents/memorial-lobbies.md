# Memorial lobbies, voice lines and BGM

Read this before working on the memorial lobby viewer, `/recollection-lobbies`, lobby videos or stills, or the audio sync.

## Viewer and page

The viewer is `src/components/memorial-lobby/memorial-lobby-viewer.tsx`, used by the student page, `/recollection-lobbies` and `/debug/memorial-lobbies`.

`/recollection-lobbies` shows every lobby, picked from the students with a `memorobiLevel` above 0, which all have a published lobby. Nothing plays until a student is picked. The pick goes in the path (`/recollection-lobbies/<id>`, replaced in place, no navigation), and unknown ids are a 404. On wide screens the page fills the window and only the student list scrolls (`getFullHeightLayout`, `src/lib/full-height-pages.ts`, which Plana AI uses too).

## Global and teen variants

Global's game files have their own versions of a few lobbies, marked by a suffix: `_GL` for Seia and Seia (Swimsuit), whose talks are animated to the lines Global recorded again, and `_Teen` for the teen-rated ones of Ako and Izumi (Swimsuit). The image sync finds them by that suffix, publishes them in `v2/images/students/memorial-lobby/<id>/{global,teen}/` and lists them in the lobby's manifest entry (`MemorialLobby.variants`); the viewer then offers a select (JP/Global or Original/Teen). For a student new to Global, run `pnpm game-data images --dev-names <devName>` again once Global has them.

## Share stills

A student's link shares their lobby: a 1200x630 still of its idle loop (no intro, blinks or yawns; the frame widened beside the game's 4:3 camera as far as the art goes, `widenFrame`). Students without a still share the page's own card. The viewer also shows the still, blurred, until its lobby is loaded, or the student's portrait when there's no still.

- Rendered by the image sync (`pnpm game-data images`, CLI only; the Trigger task skips them) once it has extracted the lobbies. It bundles the site's renderer (`scripts/lib/lobby-still-page.ts`) with esbuild and draws in Playwright's headless Chromium, which reads the lobbies from the sync's output, so dry runs show what would be uploaded.
- Stills go to `v2/images/students/memorial-lobby-stills/` with a manifest of the hashes they were rendered from (the lobby's files and `STILL_VERSION` in `scripts/lib/lobby-stills.ts`), so only new or changed lobbies are rendered. `--all-lobby-stills` renders every lobby in the run, `--no-lobby-stills` none.
- After changing how stills are drawn, raise `STILL_VERSION` and run `pnpm game-data images --all`; each run only replaces the stills of the students it covers.
- Playwright needs its Chromium once: `pnpm exec playwright install chromium`.

## Talks

Clicking a lobby plays its next talk (`MemorialLobbyRenderer.playNextTalk`). The "Full scenario" animation (`SCENARIO`) plays the intro and then every talk, 2 seconds apart (the game has no such mode, so its files have no delay), then goes on idling until a click replays the talks; a video of it ends after the last talk. The student can't be touched while talking, but a click skips to the next talk (unlike in the game). A press only turns into a touch once it's too long for a click or moves (at once on cheeks and hands, which react to clicks themselves, and with clicks turned off).

**Events.** The renderer decides when things happen and tells the page through its `events`. The skeletons' own Spine `Talk` events name the voice line to play (a few intros have one too), and a talk's subtitles show one after another for the durations in the voice manifest (`durationKr` is really Global's timing), with `SUBTITLE_FADE` between them. `useLobbyTalks` turns them into sound (`VoicePlayer`, which shares `LobbyAudio` and its volume with the BGM, played much quieter (`BGM_LEVEL`), like in the game) and text.

**Language.** Text is in the site's language, Japanese when the game has no English, except that a lobby with a `global` variant is always Japanese in its JP version and English in its Global one.

**Bubbles.** `memorial-lobby-bubble.tsx`, laid out by `src/lib/memorial-lobby/bubble.ts`, uses the game's art, sizes, fonts and fades, placed where the lobby's prefab has them (`MemorialLobbyScene.bubbles`); lobbies published before those were extracted get a default place.

## Videos

Videos are rendered frame by frame away from the page (`record.ts`), so they have their own versions of the bubbles and sound, driven by the same `events`: `BubblePainter` draws the bubbles on a canvas from the same layout, and `Soundtrack` notes when each line plays and mixes them with the BGM once the frames are done. **Change the page's bubbles or sound and the videos' together.**

The download dialog can leave either out and pick their languages; the bubbles' language is free to pick there, even for lobbies with a `global` variant. The dialog is part of the layout (`MemorialLobbyVideo`, loaded when first opened) and its state lives outside of React (`src/lib/memorial-lobby/video.ts`), so a render goes on in the background, with a movable popup for its progress, while the user looks at other pages or switches the language. Only one video renders at a time.

## Voice lines and BGM

`pnpm game-data audio --all` (CLI only, no Trigger task) publishes every playable student's voice lines and every BGM file to the CDN as the game ships them (Ogg Vorbis):

- `v2/audio/voice/jp/<pathName>/` (JP's Japanese), `kr/` (Global's Korean), `jp-global/` (Global's Japanese recordings where they differ from JP's, so far only Seia and Seia (Swimsuit)), and `v2/audio/bgm/`.
- Each student has `v2/audio/voice/<pathName>/manifest.json` (`StudentVoiceManifest`: lines with their transcripts in every language the game has, and the memorial lobby's talks with subtitle timings). About 85% of the voice files have a transcript; battle shouts and damage sounds have none.
- The BGM has `v2/audio/bgm/manifest.json` (`BgmManifest`, tracks with loop points; one file can be several tracks). Its `memorialLobbies` maps each lobby to the BGM it plays, which the viewer loops with Web Audio (`src/lib/memorial-lobby/bgm.ts`), with its volume remembered per browser.
- `v2/audio/sources.json` records what each folder was published from, so later runs only download what changed (`--fresh` redoes everything).

Details are in mx-data-sync's README.

**The student page's Voice Lines section** lists the manifest's lines by category (`src/app/[locale]/students/[id]/_lib/voice-lines.ts`, which sorts and labels them by their voice group; lines no table names are placed by file name). Recollection lobby talks are one entry each, with the talk's subtitles as captions. MomoCalls (`<student>_voicemail_<normal|relationship>_<call>_<part>` files, JP only) are one entry per call too, behind a spoiler overlay until the user reveals them. It shares the lobby's voice setting and volume. Once a line has been played, its row shows its waveform faintly in the background (`_lib/waveform.ts`), made from the buffers the player already decoded and kept until the user leaves the page, so nothing is fetched just for waveforms. The played part fills in from the audio clock, and an entry's files are scheduled back to back so a talk's progress runs smoothly. Students with `jp-global` recordings also get a JP/Global switch, and their captions follow the same rule as the lobby: Japanese for JP, English for Global, because JP's Japanese text is all the manifest has and it doesn't match Global's recordings.
