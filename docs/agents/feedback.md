# Feedback

Read this before working on the Feedback button or updating the Kikoe SDK.

The button (`src/components/feedback/`) sends reports to [Kikoe](https://app.kikoe.dev) through `@kikoe/react`. It's in the sidebar's footer, and in the header on phones, where the sidebar is hidden. Without `NEXT_PUBLIC_KIKOE_URL` and `NEXT_PUBLIC_KIKOE_PROJECT_KEY` there's no button, so contributors don't need Kikoe. The Kikoe project has to allow the site's origin (and `http://localhost:3000` for local reports).

## Forms for one feature

A feature can have its own form with `kikoe.form(name, { topics, fields })`, shown with `FeedbackPopover`. It shares the user and recorded errors with the general form. Its own `beforeSend` has to call `applyFeedbackOptions`, or reports aren't anonymous, and its draft has to change with the options (`subscribeToFeedbackOptions`).

Images can be pasted into the general form to attach them. `canAttachFiles={false}` turns off both pasting and the file picker, as the Roster Scanner's form does, because its files are added while sending.

**An owner has to add the form on Kikoe first, under the same name.** Reports with an unknown name still arrive, but among the general ones, and only with the topics and fields that form accepts. The code's topics and fields decide what is asked, so keep Kikoe's lists the same.

### `roster-scanner`

It's in the scan page's `scanner-feedback.tsx` and `scanner-feedback.client.ts`. There's one form for the whole scan, in the page's heading. The button next to a student only adds their screenshot to it, because a form for each student made people send one report per student.

- **Fields:** `scanType` (`screenshots`, `video` or `screen_share`, from the scan that was added last) and `link`.
- **`scans.json`** has every student the user added: what was read, what was doubtful, what the user corrected, and the name of the original file, to find it behind the link. `image` is null when the image didn't fit.
- **`scans-1.zip` and so on** have the images, made while sending (`scan-files.ts`). Kikoe takes 5 files of 10 MB each and 25 MB together, including the page's screenshot. The user doesn't see these limits: images are added until they're reached, and the rest are left out.
- **Images are only compressed losslessly**, because the scanner may have failed on a small detail. Zipping saves almost nothing on screenshots, but PNGs get much smaller as lossless WebP. Safari can't encode WebP, so it sends the original PNGs.
- Only scans that the user added are sent, because the page promises that they aren't uploaded.

## The vendored SDK

Kikoe isn't public yet, so its packages are committed as `vendor/kikoe/kikoe-<package>-<commit>.tgz`. `@kikoe/react` depends on `@kikoe/core`, which isn't on npm either, hence the override in `pnpm-workspace.yaml`. To update both from a local checkout:

```bash
bash scripts/vendor-kikoe.sh ../kikoe
```

**Never commit packages made with plain `pnpm pack`.** This repo is public, and their source maps hold Kikoe's original source. The script removes them.

Once Kikoe is on npm, replace the `file:` version with a normal one, and delete the override, `vendor/kikoe` and the script.

## What is sent

- Always: the message, topic, page URL and title, and browser details. The form says so.
- With the Roster Scanner's form: the scans the user added, what was read from them and the corrections. It says so too.
- Console errors are recorded in memory from page load on, and only sent when the switch is on.
- The user's ID (Convex) and display name are only sent when "Anonymous feedback" is off. `applyFeedbackOptions` removes them otherwise. The choice is remembered in the browser's storage as the ID of the user who turned it off, so another account in the same browser is still anonymous. The page URL is still sent, and it can hold the ID of one of the user's items.
- The user menu is left out of screenshots (`data-kikoe-ignore`), so they don't show who sent them. Kikoe covers filled inputs by itself. Mark other private text with `data-kikoe-mask`.

After a failed attempt, the draft sends the same bytes again until something in it changes. So options outside of it have to change it too (`setFeedbackOptions`), or turning "Anonymous feedback" back on would have no effect on the retry.
