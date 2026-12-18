# Analytics (PostHog)

Read this before adding a product event or changing what's collected.

PostHog is started in `src/instrumentation-client.ts` and configured in `src/lib/analytics/posthog.client.ts` to match the privacy policy (https://nimblebun.works/en/privacy, section 12). **If you change what's collected, check the policy still covers it.**

## Rules the setup keeps

- Events are never tied to the account: no `identify`, `person_profiles: "never"`.
- No session recordings, surveys or feature flags, and no autocapture on Plana AI.
- Clerk/OAuth tokens are stripped from URLs.
- Opt-in everywhere: every visitor gets a consent banner, and nothing is captured or stored until they allow it (no region checks, on purpose). Anyone can turn analytics off from the footer's "Analytics" link or the Preferences page (per browser).
- Don't route PostHog through a first-party proxy: the policy says content blockers may block analytics.

## Product events

Fire them through `track()` (`posthog.client.ts`), typed by the catalog in `src/lib/analytics/events.ts`, after the action succeeds. Never put user-written text or ids of the user's own items in properties. Every event is documented for users in `ANALYTICS.md`: update it with the catalog.

## Errors and source maps

Exceptions are autocaptured for error tracking. Production builds with `POSTHOG_PERSONAL_API_KEY` and `POSTHOG_PROJECT_ID` upload the browser bundles' source maps (`posthogSourceMaps` in `next.config.ts`; the release version is the deployed commit, `deploymentCommitSha()`) and then delete them, so they're never served. Server bundles get no source maps: only the browser reports errors, and mapping them too ran Vercel's build out of memory.

## Local development

Without `NEXT_PUBLIC_POSTHOG_KEY`, analytics are simulated: the banner and switch work against localStorage (`ba-analytics-simulated-consent`), `track()` logs `[analytics] ...` to the console, and nothing is sent. Use a separate PostHog project if you need real events locally.
