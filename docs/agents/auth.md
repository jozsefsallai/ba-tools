# Auth and users

Read this before working on sign-in, the Clerk webhook, user names or roles.

Clerk handles auth and is connected to Convex through its JWT bridge. Users are synced by a Svix webhook at `POST /webhooks/clerk` on the Convex HTTP router.

## Roles

`isSuperUser`, `isMaintainer` and `canAccessPlanaAI` come only from Clerk public or private metadata, never `unsafeMetadata`, which users can write themselves.

## Display names

The display name (`users.name`) is Clerk's first and last name, synced by the webhook, minus the names Google fills in (`convex/lib/userName.ts`). Show it (`useCurrentUser()`), not Clerk's `firstName`/`fullName`.

Why: Google sign-in puts people's real names in empty name fields, at sign-up and on later sign-ins. So the webhook:

- keeps the names it accepted (`users.firstName`/`lastName`);
- rejects a change that fills an empty field with the Google account's name right after a sign-in or Google link (other edits are kept, even when they match);
- clears rejected names in Clerk too (`users.setClerkNames`, needs `CLERK_SECRET_KEY` on Convex).

New users, and users the webhook hasn't seen since, lose every part matching a Google name. A connected Discord account's first name (the Discord display name) is kept, and fills in for a first name removed that way.
