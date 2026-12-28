# Cafe planner

Read this before working on `/cafe-planner`, `src/lib/cafe-planner/`, `convex/cafeLayouts.ts` or `pnpm game-data cafe`. It has nothing to do with the Cafe Visit Tracker ([cafe-visits.md](cafe-visits.md)) or its `Furniture` table: layouts aren't tied to a game account, and any piece can be placed any number of times.

## Models

`pnpm game-data cafe` extracts every released piece from the game files and publishes them under `v2/models/cafe/` on the CDN, about 66 MB in total. There's no database table. `--dry-run` writes the files to `.cache/game-data/cafe/` without uploading them.

- **Names are hashes of the contents**, so files never change, and an upload skips the ones that are there. Only `manifest.json` (`CafeCatalog`) is overwritten, last, since it refers to all the others.
- `CafeCatalog` and `CafeModelHeader` in `contract.ts` describe the formats. After changing one in a way older clients can't read, raise the version in both repos (`CATALOG_VERSION` in `assets.ts`).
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

- Each model is drawn once per frame however many copies there are (`InstancedMesh`), and a frame is only drawn when something changed or while a piece is selected, because the selection pulses. The shadows are only redrawn by `sync`.
- Sunken pools and windows are holes in the stencil buffer. The order matters: holes, then what's inside them, then the room, then the furniture.
- Decoded models and textures take a lot of memory, so `ModelLibrary` unloads those that have been out of the room the longest.
- Browsers can take the WebGL context away. Three restores it, but a frame has to be asked for, and the textures' bitmaps have to be kept for it.
- Outlines are the back faces drawn slightly larger. Their width is in pixels, and smaller on small screens.
- The selected piece pulses green like in the game. The colors and the speed were measured from a recording. An invalid spot pulses red, which is ours. The highlight is an attribute of each instance, so it doesn't split the batch.
- On touch screens a piece has to be selected before it can be dragged, because swiping moves the camera.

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
- Convex doesn't know the furniture's sizes, so it only checks that pieces are on the grid. Pages have to cope with overlapping and unknown pieces, and automatic placement keeps them.

There are no API endpoints or MCP tools for layouts yet.

## Offline

The planner opens without a connection, with everything the user has already seen. There's no button to download the rest, and the site doesn't advertise offline use, both on purpose. Two caches (`caches.ts`):

- `cafe-planner-assets`: models, pictures and the manifest. The page stores what it loads for the 3D view (`assets.ts`), and `src/sw.ts` stores what's in an `<img>`. Files the current manifest doesn't have are deleted. The new manifest is fetched in the background and used from the next visit on.
- `cafe-planner-page`: the page with its scripts, styles and fonts (`offline-page.ts`), stored again on each visit because a deployment changes them. After a deployment, the page in the other language only works offline once it's been visited again. The site's shared caches expire and drop files, so the planner can't rely on them.

Student icons aren't kept, and are hidden when they don't load. Keeping them needs CORS, and the CDN's and browser's cached copies of them often lack the header, so asking for it (`crossOrigin`) leaves them broken even with a connection.

The service worker is off in development, so test offline use in a production build. Clerk and Convex don't load without a connection, and the page has to work without them. Shared layouts (`/cafe-planner/<id>`) need a connection.
