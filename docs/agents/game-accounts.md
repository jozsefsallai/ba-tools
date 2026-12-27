# Game accounts

Read this before working on `/user/game-accounts`, `convex/gameAccounts.ts`, or anything that creates or edits a roster, recruitment tracker, cafe tracker, PVP log or gift inventory.

## The model

A `gameAccount` holds only what every tool needs: name, server, and optionally a friend code and representative student. What one tool needs (level, introduction, charges, pinned students) stays on that tool's own table. Those five tables (`RECORD_TABLES` in `src/lib/game-accounts/records.ts`) are the account's **records**, and point to it with an optional `gameAccountId`.

- **An empty `gameAccountId` means legacy**: made before December 2026, taken out of its account, left by a deleted account, or created through the API without one. Legacy records work and can be edited like before, and there's no date after which they stop. On the site, new records always need a game account, picked with `GameAccountPicker` and `useNewRecordAccount`. The inventory scanner's export is the exception: it updates or creates, so `useGiftInventoryTarget` has the user pick an account and works out which of the two it is.
- **One of each per account**, except PVP logs. `assertRoomFor` enforces it, not an index.
- **`cafeAccount` and `recruitmentAccount` are trackers, not game accounts.** Text on the site calls them trackers. The tables, API paths and MCP tools keep their old names.
- **The user's order applies everywhere**, pickers and the API included, because `getOwnGameAccounts` sorts. An account without a `sortOrder` (new, or never reordered) comes last, so creating one doesn't set it. The tools' own lists keep their own order.
- Inventory Management saves aren't records. They're simulator boards, not something an account owns.

## Linked records copy the account's identity

Name, server, friend code and representative are copied to each linked record (`writeRecord` in `convex/lib/gameAccounts.ts`), so lists, public roster pages (looked up by server and friend code) and the API read one document. That only works while nothing else changes those fields:

- Create, link and edit through the helpers in `convex/lib/gameAccounts.ts`. A new mutation that patches a record's name or server has to call `assertIdentityUnchanged`, which throws a `409`.
- An update that also takes a `gameAccountId` calls `moveToGameAccount` first, in the same mutation. A separate one would leave the record moved when the rest of the update fails.
- PVP logs only take the server. Their name is their own.
- **A record can join an account on another server**, and takes that server. Many legacy records are on the wrong one, because the tools' forms start on Japan. Only a server the tool doesn't support, or one that hasn't reached a PVP log's season, blocks it (`serverBlocker`). The site marks these connections (`changesServer`) before they're saved.
- Linking overwrites the record's old name, and unlinking doesn't bring it back. The migration page says so.
- A roster fills in the account's friend code and representative when the account has none. It needs a friend code, so an account with a roster can't lose its own.
- **The friend code goes with the roster.** Linking a roster to an account without one takes it from the account that had it (`releaseFriendCode`). Otherwise a roster could never leave the account it was linked to by mistake, since no two of a user's accounts can share a code.
- **A friend code belongs to one user per server.** `assertFriendCode` rejects one that's on another user's roster or game account. A user can have it on a legacy roster and a game account at once, which is how the two are matched. Nothing proves that a code is really theirs: whoever saves it first has it.
- Public rosters leave out `gameAccountId`, like `userId`.
- Changing a roster's server or friend code moves its public page. Callers clear the cache for the old and new address (`revalidateRosterPublicCache` on the site, `invalidatePublicRosters` in the API).

## Migration

Users with legacy records are pointed to the page by a popup on any page (`GameAccountsIntro`) and a notice in each tool (`LegacyNotice`). The popup shows once per browser, and only to users without a game account. The header's button (`HeaderGameAccountsButton`) turns amber under the same condition (`useNeedsMigration`), and stays that way until they add one.

`/user/game-accounts/migrate` has two steps:

1. **Add your game accounts.** Accounts are created right away, not at the end. `suggestNewAccounts` offers the ones that legacy records seem to be of. An added one stops being offered because its records now fit the real account, so nothing has to remember what was added.
2. **Connect your data.** A board with legacy records on one side and the accounts, with a slot per kind of record, on the other. `Connections` (`src/lib/game-accounts/connections.ts`) maps record ids to accounts, and nothing is written until the user confirms. `linkRecords` writes everything in one mutation, so a conflict changes nothing. It refuses records that another tab has linked elsewhere since; `setRecordAccount` and `createForRecord` are the ones that move linked records.

`suggest.ts` is pure: rosters first, since they have a friend code, then trackers by name and by what fits, then PVP logs, then gift inventories, which don't even have a server. It would rather leave a record out than guess between two accounts. Only the board connects records across servers, to the account of the same name, and only when no account is on the record's server. The first step still offers an account for them, since it could be one that's missing. `withSuggestions` runs every time the board opens, since the accounts can have changed on the first step, but not after every change, or lines would move by themselves. What the user connected or disconnected (`null`) is kept apart from the suggestions and always wins.

`moveBlocker` (`groups.ts`) repeats the server's rules to block the moves that would fail. On the board, `connectBlocker` ignores unsaved connections, since dropping a second roster on an account replaces the first.

Lines are drawn between elements with `data-port` attributes, measured after every render of `ConnectionLines`. They're hidden when the board is too narrow for two columns, where the ports are too. Dragging only works with a pointer; every record has a menu that does the same, so keep both in step.
