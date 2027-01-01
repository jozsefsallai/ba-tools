# Cafe Studio

Read this before working on `/cafe-studio`, `src/lib/cafe-studio/`, `convex/cafeLayouts.ts` or `pnpm game-data cafe`. The students in it come from [student-models.md](student-models.md). It shares no data with the Cafe Visit Tracker ([cafe-visits.md](cafe-visits.md)) or its `Furniture` table, apart from the tracker's link that opens the studio with its visitors: layouts aren't tied to a game account, and any piece can be placed any number of times.

It used to be called Cafe Planner, at `/cafe-planner`, which redirects here (`next.config.ts`). Some things keep the old name on purpose: the translation keys (`cafePlanner`), which would lose their translations on Crowdin, and the settings and caches that browsers already have (`cafe_planner_*`, `cafe-planner-*`).

## Models

`pnpm game-data cafe` extracts every released piece, and what students do with it, from the game files and publishes them under `v2/models/cafe/` on the CDN, about 118 MB in total. There's no database table. `--dry-run` writes the files to `.cache/game-data/cafe/` without uploading them.

- **Names are hashes of the contents**, so files never change, and an upload skips the ones that are there. Only `manifest.json` (`CafeCatalog`) is overwritten, last, since it refers to all the others.
- **Interactions name the nodes of students' models by id** (`ModelRigNode.id`), so this sync and `student-models` can run at different times and in any order.
- `CafeCatalog` and `CafeModelHeader` in `contract.ts` describe the formats. After changing one in a way older clients can't read, raise the version in both repos (`CATALOG_VERSION` in `assets.ts`).
- **Still models show the idle pose, not the prefab as it's saved.** Prefabs keep the things students hold wherever they were last edited, often floating above the piece. The `Object_Idle` group in the piece's timeline puts them away, usually by shrinking them to 0.01, so the exporter takes the pose from its first moment (`readIdlePose`). Parts that small are left out: outlines are equally wide at any size, so they'd show as dots. Whether the group is muted means nothing.
- `pnpm game-data check` compares the tables with the published manifest. A model that changes without its row changing goes unnoticed; run `pnpm game-data cafe` for that.
- A download or texture that fails stops the extraction on purpose: a catalog with missing models would look up to date to `check`.

## The room

The floor is 20 x 20 cells and the two walls 20 x 7, with 0.6 units per cell. The left wall runs along the floor's x axis (at y 0) and the right one along its y axis (at x 0). A placement's `x` and `y` are its first cell, after rotation. All of the rules (what may overlap, rugs, pieces that open the floor) are in `layout.ts`, which Convex imports too, so it and `relief.ts` can't use anything from the browser.

- Rugs go under furniture but not under each other or under `blocksRugs` pieces.
- A footprint is often larger than the piece looks: the game keeps the cells students stand on free.
- Pieces on different surfaces (furniture and a window, or windows on both sides of the corner) are compared by their models' shapes, with `CafePiece.relief` (`relief.ts`). The table's thickness (`height` of wall pieces) is rounded up to whole cells: by it, the game's own layouts would break the rule 42 times. By the shapes it's twice.
- Furniture fills the cells it stands in up to its highest point there, even where the model leaves a gap behind it. Wall pieces only take their real shape, so low furniture fits under a window. What reaches past a piece's own cells doesn't count.
- Pieces that already go through each other (presets, older layouts) are left alone until they're moved.
- A set's bonus counts different pieces, not copies.
- The category names are the game's own (`Localize` table), even the odd ones: `Closet` is "Wardrobe", `HomeAppliance` "Home Gadgets" and `Prop` "Trinket".
- More copies of a student's furniture make them likelier to visit, less noticeably after 4. Don't put numbers on it: the game doesn't publish the odds.

## Drawing (`scene.ts`, `batch.ts`)

- Each model is drawn once per frame however many copies there are (`InstancedMesh`), and in the studio's own views a frame is only drawn when something changed or while a piece is selected, because the selection pulses. Students and the first person view need every frame (see Drawing under Students). Changes only mark the room as stale (`sync`), and the next frame updates it once (`syncPieces`), because models load one by one and pointers move many times per frame.
- **Frame rate:** High, and Auto on computers, draw every frame the screen shows. On Low, and Auto on phones, 120 Hz screens get every second frame. The pulse gets about 30 a second on all of them. Screens between 60 and 100 Hz get all of their frames, because a limit of exactly 60 would stutter on them.
- **Graphics** (`quality.ts`): Auto, High or Low, saved on the device. Auto picks Low for weak devices, but only Chromium says how much memory there is, so other browsers start with full detail. Changing it starts the scene over on a new canvas, because a canvas keeps its antialiasing for good.
- **Resolution** (`adaptive-scale.ts`): unless it's on High, it goes down while frames are slow, and back up for a sharp picture once nothing moves. When fewer pixels don't make frames faster (a slow processor, or a phone that saves power by drawing 30 a second), it stays at the full one until the size of the room on the screen or the view changes, or students appear.
- Low halves the larger color textures while decoding them, but not the masks and shine maps, whose numbers can't be averaged.
- In development, the chip in the corner of the room shows the frame rate (`frame-meter.ts`), and the draw calls, triangles and resolution when clicked. If frames stay slow while the JavaScript time is short, the graphics card is the likely reason.
- Sunken pools and windows are holes in the stencil buffer. The order matters: holes, then what's inside them, then the room, then the furniture.
- Decoded models and textures take a lot of memory, so `ModelLibrary` unloads those that have been out of the room the longest.
- Browsers can take the WebGL context away. Three restores it, but a frame has to be asked for, and the textures' bitmaps have to be kept for it.
- Outlines are the back faces drawn slightly larger. Their width is in pixels, and smaller on small screens.
- The light is set so that a lit floor has exactly its texture's color and a shadow multiplies it by `SHADOW_COLOR`. Both were measured in screenshots of the game.
- The selected piece pulses green like in the game. The colors and the speed were measured from a recording. An invalid spot pulses red, which is ours. The highlight is an attribute of each instance, so it doesn't split the batch.
- On touch screens a piece has to be selected before it can be dragged, because swiping moves the camera.

## Students

Up to 7 students can be in a layout (`MAX_LAYOUT_STUDENTS`). The studio shows them while its Students tab is open, and the furniture can't be edited meanwhile. Shared layouts always show them.

- **Ids.** `characterIds` are the game's character ids, like the ones in the furniture's data, not the site's student ids. Dual-form students are placed as the game's main form, unless the other one has a model too. The main form isn't always the first one, which the rest of the site uses (Hoshino (Armed)'s is CH0258_02), so ids from elsewhere have to go through `usePresentIds`. Shun (Swimsuit) and Shunling both have a model, so they're separate choices here. In the game only Shun walks around, and her pool randomly shows her or a Shunling that's part of the pool. Here each has her own scene.
- **One variant per student.** `usePresentIds` keeps the first of the variants with the same base student and `usePlaceableStudents` doesn't offer the others. Only the pages do this: Convex doesn't know which students are variants.
- **The student models are optional.** When their catalog is missing or can't be loaded, `CafeData.students` is null and the tab and the first person view are hidden. It loads separately from the cafe's catalog, so it never holds up the studio. A cached cafe catalog from before the interactions is fetched again right away (`isOutdated` in `assets.ts`).
- **Who uses what** (`interactions.ts`): like in the game, students who can use a piece together do so. If one of them is missing, the other only uses it when the piece has a version for one. The scenes with the most students are handed out first, across the whole room, so a student never ends up alone at another piece while their partner waits. Among equals, what's already going on stays, and the rest is random. Those left over walk around.
- **Some pieces have a part for each student instead of a scene together** (`Make` groups in the game's timeline, like the Tea Party Table's), and whoever is there does theirs at the same time. The exporter writes a scene for every combination of them, so the site only ever plays one scene per piece. `Only` groups look alike, but are for one student at a time: their places overlap.
- **Turned off interactions** (`disabledInteractions`) are the ids of furniture that students leave alone. The game has the same option in a furniture's details, on by default, so ours is also for all copies of it. There it's a setting of the account, though, while ours belongs to the layout, so that everyone with the link sees the same. It doesn't change who visits, in the game either. An id stays when its last copy is removed.
- **Scenes** (`cafe-visit.ts`) come from the timeline on each piece's prefab, relative to the piece's origin. The piece is part of them when it moves: `CafeVisit` then draws it (`movingPieces`) instead of the batches, using its rig.
- **Walking** (`walk-grid.ts`, `walker.ts`) is on whole cells. Students start in the largest connected area, or wherever they're put down, and stay in it. They reserve the cell they're on and the next one, so they don't walk through each other. Scenes come first: someone who's standing where one starts gets a new place. Someone who finds no free cell is hidden and marked `noSpace` until the room has space again. With reduced motion they stay in place. The walking speed comes with the model. The exporter measures it from the feet, so `walker.ts` replaces the implausible ones that older files have.
- **Headpats** only work on students who aren't using furniture, who stand still until the animation is over.
- **Picking up** a student also only works while they aren't using furniture: by dragging them, or with F in first person, where they're then carried in front of the camera. They play the game's `Formation_Pickup` animation, which is made for the formation screen, where students have their weapons out. So their gun shows up while they're held, on purpose: many of the animations hold on to it and make no sense without. In the air they don't take up a cell, and they land on the closest free one. A second finger or a canceled pointer puts them back where they were.
- **First person** (`first-person.ts`) puts the camera at the students' eye level and closes the room with the opposite walls and a ceiling. Ctrl can't be a key for running, since browsers close the tab on Ctrl+W. The view takes the keyboard focus, so that the arrow keys don't also move through the page's controls. Noclip (V) flies through everything up to a room's length outside, and students ignore the camera meanwhile. Turning it off lands at the closest free cell. `CafeMusic` plays the game's track 26 (`theme_26`) meanwhile, with the lobbies' BGM player and level but a volume of its own. The music isn't cached, so there's none offline.
- **Drawing.** With students in the room or in first person, every frame is drawn. The shadows are redrawn at most about 20 times a second, also while a piece is dragged, and only when something changed if there are no students.
- **Culling.** Students who walk are skipped while they're out of view, by a sphere around their head (`STUDENT_RADIUS`), since Three only measures a skinned mesh once. Not those using furniture: a few scenes move parts of a student up to 17 units away. Three's own bounds still sort the transparent parts, so don't replace them.
- **Skeleton.** The files list the joints of each part separately, but most parts share them. `rig.ts` merges them, so that each joint is computed once per frame (a median of 126 instead of 566 per student).
- **Shading** (`shaders/student.*.glsl`) is our own: common toon shading and hair shine, tuned by comparing it with screenshots of the game. Keep it that way: don't extract, decompile or copy the game's shaders. It only uses the textures and material settings that come with the models:
  - `layers`: the colors of the shade and of the edges, up to 4 per material (skin, hair, clothes...).
  - `mask`: which layer a texel uses (green) and how easily it falls into shade (red, 128 is neutral). It's what draws the strands and folds.
  - `shine`: the direction of the hair's strands, in the mesh's space, and how strong the shine is (alpha).
  - `glow`: added to the halo's color.

  The mask and shine textures hold numbers, so they're loaded without color conversion. Masks are stored lossless, because compression would mix up the layers. Shine maps are compressed like pictures, which turns the strands by about a degree and halves their size. Parts without layers use `DEFAULT_LAYERS`. Faces are lit from above whatever way they're turned, so the nose and cheeks don't cast odd shapes.
- **Poses don't carry over.** A clip that doesn't move a node puts it back to how it is in the prefab, and one that doesn't switch a part puts that back too, whatever the clip before it did. The exporter writes this out, so the site never has to know which clips a scene is made of.
- **Parts are switched in two ways**: whole objects, and only their renderers. Some scenes swap a student's whole body that way (Shigure (Hot Spring) has one for the tub). An activation track without clips means that its object is off for the whole scene. The player hides everything inside a part that's off, even if only the part's renderer is. No student or furniture has a visible part inside one like that so far.
- **Fades** (`ModelAnimation.fades`) are the opacity of a part over time. They mostly put out the halos of students who fall asleep. Other scenes shrink the halo to nothing, so a missing halo usually isn't a bug.
- **Springs** (`spring-bones.ts`): sleeves, hair and tails swing on top of the animation. The settings are those of the game's Dynamic Bone components (`SpringChain`), the movement is ours. The settings are per frame at 60 a second, so the steps are scaled to swing the same on every screen. The bones have to go back to the animation's pose before each frame (`restore`) and before another animation starts, because Three only writes the values that changed and takes the pose it finds as the one to go back to. The same goes for halos.
- **Effects** (`effect-material.ts`, `ModelEffect`): water, foam, steam and beams of light. Like the shading, how they're drawn is ours, from the materials' settings. Without the mask, the cutoff and the clamped edges they turn into solid white shapes. Their colors can be brighter than white, so they're scaled down, which keeps the hue. Rooms with scrolling effects never stop drawing, unless someone prefers reduced motion. Meshes that a scene adds from another prefab, like the foam around someone in the water, are part of the piece's rig and only shown during that scene.
- **What isn't exported:** particles (the emotes, splashes, shower water and smoke), trails, sounds, live reflections, textures that are swapped or get wet during a scene, blend shapes, and constraints between nodes. A few pools have no water because their mesh isn't in the files.

### Visitors from the tracker

The Cafe Visit Tracker links to `/cafe-studio?visitors=<character ids>` (`visitors-link.ts`). Those students are only shown for that visit, in whichever layout is open: they never replace the ones saved with the layout, and changes to them aren't saved either.

## Automatic placement (`auto-place.ts`)

People pick pieces of interactive furniture, not students: a student's pieces aren't equally easy to get (some are limited to a battle pass), so choosing for them would suggest ones they can't have. Copies that are already placed count toward the number picked. It works in rounds, so every piece gets one copy before any gets a second, and smaller pieces come first within a round. It's a heuristic: in a full room it may leave some out that a careful player could fit.

## Saving

`layout-store.ts` (local storage) is what the page reads and writes; nothing waits for Convex. `layout-sync.ts` sends what changed to the account when it can and takes over what other devices saved.

- Layouts have an id made on the device (`clientId`) and a `revision`. Changes say which revision of which document they were made to. When that isn't the current one, it's a conflict: the account's version keeps the id, and the device's becomes a copy, so nothing is lost. The revision isn't enough alone, since it starts over when a deleted layout is saved again.
- Deleting an account's layout leaves a mark until the account has deleted it as well. Without one, a save that's still on its way would bring it back. A deletion loses to a change made on another device.
- Content the account turns down as invalid isn't sent again until it changes. Other failures are tried again, less and less often.
- Each tab writes to what's stored at that moment, not to what it read earlier, and keeps its own open layout. When storage is full, changes stay in memory and the page says so.
- The store remembers the last user for offline use, so a page that creates layouts has to use `useCafeLayoutUser()`. Otherwise they may end up in someone else's account on a shared computer.
- Layouts made while signed out stay on the device until the user moves them to their account.
- Students are part of a layout's content but not of its undo history. `characterIds` and `disabledInteractions` are optional in Convex, because older layouts and older copies of the page don't have them.
- Convex doesn't know the furniture's sizes, so it only checks that pieces are on the grid. Pages have to cope with overlapping and unknown pieces, and automatic placement keeps them.

There are no API endpoints or MCP tools for layouts yet.

## Offline

The studio opens without a connection, with everything the user has already seen. There's no button to download the rest, and the site doesn't advertise offline use, both on purpose. Its own two caches (`caches.ts`):

- `cafe-planner-assets`: models, pictures and the manifest. The page stores what it loads for the 3D view (`ModelAssets`), and `src/sw.ts` stores what's in an `<img>`. Files the current manifest doesn't have are deleted. The new manifest is fetched in the background and used from the next visit on. The students' models work the same way, in a cache of their own.
- `cafe-planner-page`: the page with its scripts, styles and fonts (`offline-page.ts`), stored again on each visit because a deployment changes them. After a deployment, the page in the other language only works offline once it's been visited again. The site's shared caches expire and drop files, so the studio can't rely on them.

Student icons aren't kept, and are hidden when they don't load. Keeping them needs CORS, and the CDN's and browser's cached copies of them often lack the header, so asking for it (`crossOrigin`) leaves them broken even with a connection.

The service worker is off in development, so test offline use in a production build. Clerk and Convex don't load without a connection, and the page has to work without them. Shared layouts (`/cafe-studio/<id>`) need a connection.
