# Feedback

Read this before working on the Feedback button or updating the Kikoe SDK.

The button (`src/components/feedback/`) sends reports to [Kikoe](https://app.kikoe.dev) through `@kikoe/react`. It's in the sidebar's footer, and in the header on phones, where the sidebar is hidden. Without `NEXT_PUBLIC_KIKOE_URL` and `NEXT_PUBLIC_KIKOE_PROJECT_KEY` there's no button, so contributors don't need Kikoe. The Kikoe project has to allow the site's origin (and `http://localhost:3000` for local reports).

## The vendored SDK

Kikoe isn't public yet, so its packages are committed as `vendor/kikoe/kikoe-<package>-<commit>.tgz`. `@kikoe/react` depends on `@kikoe/core`, which isn't on npm either, hence the override in `pnpm-workspace.yaml`. To update both from a local checkout:

```bash
bash scripts/vendor-kikoe.sh ../kikoe
```

**Never commit packages made with plain `pnpm pack`.** This repo is public, and their source maps hold Kikoe's original source. The script removes them.

Once Kikoe is on npm, replace the `file:` version with a normal one, and delete the override, `vendor/kikoe` and the script.

## What is sent

- Always: the message, topic, page URL and title, and browser details. The form says so.
- Console errors are recorded in memory from page load on, and only sent when the switch is on.
- The user's ID (Convex) and display name are only sent when "Anonymous feedback" is off. `applyOptions` removes them otherwise. The choice is remembered in the browser's storage as the ID of the user who turned it off, so another account in the same browser is still anonymous. The page URL is still sent, and it can hold the ID of one of the user's items.
- The user menu is left out of screenshots (`data-kikoe-ignore`), so they don't show who sent them. Kikoe covers filled inputs by itself. Mark other private text with `data-kikoe-mask`.

After a failed attempt, the draft sends the same bytes again until something in it changes. So options outside of it have to change it too (`setFeedbackOptions`), or turning "Anonymous feedback" back on would have no effect on the retry.
