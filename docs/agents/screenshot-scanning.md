# Screenshot scanning

Read this before working on the inventory scanner, the bond tool's "Scan gifts" dialog, the recruitment screenshot import or the cafe visit screenshot import. They all read screenshots in the browser, in Web Workers, and match against templates built from the game's assets, so **new items or students need a deployment** before they're recognized.

## Inventory scanner

`/inventory-scanner` reads item counts from screenshots or screen recordings of the game's Items and Equipment lists (`src/lib/inventory-scan/`, worker in `src/workers/inventory-scan.ts`).

**Matching.** Icons are matched against templates of every `GameItem` icon (`scripts/prepare-item-icons.ts`, built and uploaded with the OCR assets). Counts are matched against digit templates cut from the game's font (`count-glyphs.json`, one set per game font: English, a thin English some clients have, Japanese, Korean, Traditional Chinese, Thai).

**Merging.** The list is consumables first, then ascending ids. `merge.ts` only treats an item as "none owned" when its neighbors are proven to be next to each other, which needs overlapping screenshots and the default sort. Readings of an item across frames are decided by majority, and a cut-off row only links to the next image's first row (or a later one when the rows above it repeat), since look-alike rows otherwise link unrelated images. `scope.ts` decides which items are kept; planners are adapters in `exporters/`.

**Recordings** are played into the same workers (`video.ts`), which read a frame when the list settles and every quarter second while it moves; stretches playback skipped are sought back to afterwards, and a video the browser won't play (iOS Low Power Mode) is stepped through by seeking. iOS loads no frames before a video plays and pauses one that isn't on screen, so playback starts once the metadata is in and the video sits on the page, 1px and nearly transparent.

**Shared screens** (`screen.ts`, `getDisplayMedia`) are read as they're shared, picking frames the same way. Chromium's `MediaStreamTrackProcessor` keeps reading while the page is hidden behind the game, and a frame passed over while the list moved is read once no newer frame comes, since captures send none while nothing changes. Other browsers look at a hidden video on a timer and need the page visible. Frames are merged and shown as they come, and the review (warnings, items to check) waits until sharing stops.

**Reuse.** The scan state lives in `useInventoryScan` (`inventory-scanner/_lib/use-inventory-scan.ts`), which the bond tool's "Scan gifts" dialog reuses with just the gifts. Scanned gifts (and the Gift Choice Box, scoped into the gifts group) are saved to gift inventories from the scanner's export panel or filled into the bond tool's counts (`src/lib/bond/scanned-gifts.ts`). The scanner links to `/bond?inventory=<id>`, which opens that inventory.

## Recruitment screenshot import

The session editor's "Import from screenshots" dialog reads screenshots of the game's recruitment results (`src/lib/recruitment-scan/`, worker in `src/workers/recruitment-scan.ts`).

**Cards (`scan.ts`).** Finds the grid of cards from the stars it can make out, then counts the stars at each place on it (a shine passing over a 3★ card washes its stars out). A pick-up is found by its "Pick Up!" label or by matching the banner's student, and 3★ students by comparing portraits with the PVP icon catalog. The banner type is the color of the charge bar in the corner, which is looked for row by row by its shape.

The banner's student is read from the icon above the bar's 200 label, whose place is worked out from the bar, so an error in the 100 label's edges counts double. A few pixels off miss the icon, and then a new pick-up has no student, since the "New", "1st Time!" and "Pick Up!" labels cover too much of its card. How the bar's edges blur depends on the screenshot's width: check changes here at many widths from 1600 to 2400, not just one.

A student recruited before shows by turns as the card, the Elephs and the Eligma the copy turns into. Those cards have a count ("x10") in place of the stars, which gives the rarity: 1 for 1★, 5 Elephs or 10 Eligma for 2★, 30 Elephs or 50 Eligma for 3★, 100 Elephs for the pick-up student (whose Eligma is 50 like any 3★). When no card shows stars, the grid is placed around the screen's middle at the charge bar's scale.

**Numbers (`client.ts`).** Reads the charge and the Recruitment Mileage with the PVP reports' OCR engine, which only knows English: a number among Chinese, Japanese or Korean words is cut out first (`number.ts`). After a pick-up the charge is just the students recruited after it; the other way around, a charge lower than the recruitment's students marks the 3★ card it points back to as the pick-up, which is how a pick-up shown as 50 Eligma is told.

**Session (`session.ts`).** Leaves out screenshots that show the same cards, or as many at the same mileage (keeping the one with the most pick-ups and known students, since an Eligma view can't tell an earlier pick-up from an off-rate 3★), and works out the session. The mileage is the pull count at each screenshot, so a pick-up's charge follows from it and the charge shown afterwards. When the screenshot before is of the recruitment right before, or a recruitment has two pick-ups, the charge is taken from the screenshots directly, which also holds when they don't cover the whole session. Pulls after the last screenshot aren't known, so the user raises the count.

**Regions.** The scan returns where the cards, the charge and the mileage are (`Region`, in shares of the image), which the dialog's lightbox (`screenshot-lightbox.tsx`) draws over the screenshot.

**Tested on:** 16:10 and 16:9 screenshots in English (both banner types, and a single recruitment), a 2772x1280 Android one in English, Traditional Chinese and Japanese; one small Korean screenshot with Eligma cards (its charge text was too small to read); a faded one (with one card's stars to go by, the card spacing is fitted to the stars); and the card, Eligma and Elephs views of a lost 50/50 at charge 100 and of two pick-ups in one recruitment. Thai is untested.

## Cafe visit screenshot import

The Cafe Visit Tracker's "Import from screenshots" dialog (`cafe-visit-tracker/_components/screenshot-import-dialog.tsx`) reads screenshots of the cafe's Guide → Visiting Student List popup (`src/lib/cafe-visit-scan/`, worker in `src/workers/cafe-visit-scan.ts`).

**Portraits (`scan.ts`).** The popup is found by its portraits' outlines alone, which are pink, or a grayish teal (and without a bond heart) for students the player doesn't own: the row of pixels with the most runs of those colors of one length, evenly apart, is the outlines' top edge, and a matching bottom edge under it, leaning left, confirms it. Rows are tried from the top, since the bottom edges with the bond hearts on them can make a longer row. Everything else is measured in the outline's height, so the size and aspect ratio don't matter. Portraits are compared with the PVP icon catalog through `matchPortrait` (`src/lib/pvp/portrait-match.ts`, shared with the recruitment scan), leaving out the bottom right corner where the bond rank's heart is. Every portrait gets its closest student when one is near enough, marked uncertain when it's far or another student comes close, and the dialog highlights those. A row where no portrait matches a student isn't a list: other screens have edges in these colors too.

Scanned students that are a dual-form student's other mode are saved as the first mode (`getStudentModeAliases`).

**Time (`time.ts`).** The screenshot's time comes from its name, as local time (Steam's `YYYYMMDDHHMMSS_N`, Android's `Screenshot_YYYYMMDD-HHMMSS` and `Screenshot_YYYY-MM-DD-HH-MM-SS`, `IMG_YYYYMMDD_HHMMSS`, Windows and macOS names), or else from `file.lastModified`, which the dialog warns about (iOS names have no time). Visit cycles start at 04:00 and 16:00 JST (`src/lib/cafe-visits/cycles.ts`); a screenshot whose time is off (another time zone, a file changed later) lands in the wrong cycle, which the user fixes with the cycle arrows. Screenshots of the same cafe and cycle are merged into one visit, and more than five students between them blocks the import.

**Cafe (`assignCafes` in the dialog).** The popup doesn't say which cafe it's for. The game shows each cafe's list once per cycle and cafe 2 can only be entered through cafe 1, so a cycle's earliest screenshot is set to cafe 1 and any later ones to cafe 2. Excluded and unreadable screenshots don't count, and moving a screenshot to another cycle works its cafe out again, unless the user picked the cafe.

**Tested on:** four 2000x1250 (16:10) English Steam screenshots, two of each cafe in two cycles, also scaled to 1280, 1600 and 2560 wide and with bars added at the sides (as a wider screen or a safe area inset would): all 20 portraits matched (closest 11 to 26, runner-up 28 to 70). A fifth one with a student who isn't owned matched at 12 widths from 1600 to 2400, and with its unowned portrait copied over others. Untested: other languages, real 16:9, 4:3 and phone screenshots, and lists with fewer than five visitors.
