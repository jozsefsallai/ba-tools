# Plana AI

Read this before working on the Plana AI chat, or on how Plana is drawn anywhere on the site ([Drawing Plana](#drawing-plana)). The page is `src/app/[locale]/plana-ai/`, its route is `POST /api/plana-ai/chat`, and the logic is in `src/lib/ai/`. Users bring their own provider key (a cookie, `src/actions/plana-config.ts`). It's gated by `NEXT_PUBLIC_PLANA_AI_ENABLED` and the `canAccessPlanaAI` role; the Upstash Vector index (`UPSTASH_VECTOR_REST_URL`/`TOKEN`) holds the stories `search_story` and Plana look up.

- **Saving.** The client creates the chat and turn in Convex before sending. The route saves the reply in `onFinish` through the API bridge (`userMutation`), including partial replies after a Stop or a closed tab. `consumeSseStream` and `after()` are what let that finish once the browser has gone.
- **Tools.** `src/lib/ai/tools/index.server.ts` exposes every MCP tool automatically, by registering them on a stand-in server. `create_`, `update_` and `delete_` tools require approval in the chat and take an extra `change_summary` for the approval card. Plana-specific versions override a few of them there, for chat-sized output or safer behaviour (`update_roster` merges students instead of replacing the list). New read tools need labels under `tools.plana.tools.running` and `.done`.
- **Messages.** Replies keep a `[expression: x]` marker in their text, which the client strips and uses to animate Plana. Only text and a compact tool summary are stored (`planaToolPart`), and past turns reach the model as text only.
- **Security.** `/plana-ai` gets a stricter `img-src` in the CSP so model replies can't leak chat data through image URLs, and analytics never autocapture on it.

## Drawing Plana

`<Plana>` (`src/components/plana.tsx`) shows her on the home, `/plana`, 404, maintenance and chat pages. `src/lib/plana.ts` has her behaviour, `src/lib/spine.ts` the renderer.

- **Runtime.** Her skeleton is Spine 3.8, which the memorial lobbies' runtime can't read, so she has her own (`@pixi-spine/runtime-3.8`).
- **Files.** They're in `src/assets/plana/`, not `public/`, so their URLs are hashed and cached for good. The skeleton is gzipped by hand (`gzip -9n`) and unpacked in the browser, because hosts don't compress its file type. `plana-still.webp` is the idle frame, shown when she can't be drawn. Replace it along with `PLACEMENT` or the art.
- **Tracks.** A finished animation keeps its last frame on until its track is cleared, over every lower track. Always queue a stop after a one-off animation, or it breaks the expressions shown later.
- **Size.** She's drawn as 500x850, or 75% of that when fixed to a narrower window. Scale her with a CSS transform and pass the same number as `displayScale`, or she gets blurry.
- **Cheeks.** Her skeleton has no bones for pinched cheeks. After Spine poses her, `SpineRenderer` splits the triangles of the meshes in `CHEEK_SLOTS` and `src/lib/plana-cheek.ts` moves their vertices. Only her skin is in there, so the cheeks' reach has to end before her eyes and mouth.
- **Input.** Only the buttons over her head and cheeks take clicks and touches, so that she never blocks the page under her. Don't put her in an `aria-hidden` element, as the buttons can be focused.
- **Hidden.** Don't mount her where she can't be seen: she'd still be downloaded and drawn every frame.
