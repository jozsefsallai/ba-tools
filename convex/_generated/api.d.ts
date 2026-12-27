/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as cafeLayouts from "../cafeLayouts.js";
import type * as cafeVisits from "../cafeVisits.js";
import type * as crons from "../crons.js";
import type * as donations from "../donations.js";
import type * as formation from "../formation.js";
import type * as gameAccounts from "../gameAccounts.js";
import type * as gifts from "../gifts.js";
import type * as http from "../http.js";
import type * as inventoryManagement from "../inventoryManagement.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_cafeStats from "../lib/cafeStats.js";
import type * as lib_errors from "../lib/errors.js";
import type * as lib_gameAccounts from "../lib/gameAccounts.js";
import type * as lib_ownership from "../lib/ownership.js";
import type * as lib_pvpEnemies from "../lib/pvpEnemies.js";
import type * as lib_pvpHiddenTeams from "../lib/pvpHiddenTeams.js";
import type * as lib_pvpRankings from "../lib/pvpRankings.js";
import type * as lib_pvpVideo from "../lib/pvpVideo.js";
import type * as lib_raid from "../lib/raid.js";
import type * as lib_teamKey from "../lib/teamKey.js";
import type * as lib_userName from "../lib/userName.js";
import type * as lib_validators from "../lib/validators.js";
import type * as migrations from "../migrations.js";
import type * as planaChat from "../planaChat.js";
import type * as pvp from "../pvp.js";
import type * as pvpStats from "../pvpStats.js";
import type * as recruitment from "../recruitment.js";
import type * as roster from "../roster.js";
import type * as timeline from "../timeline.js";
import type * as timelineGroup from "../timelineGroup.js";
import type * as userPreferences from "../userPreferences.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  cafeLayouts: typeof cafeLayouts;
  cafeVisits: typeof cafeVisits;
  crons: typeof crons;
  donations: typeof donations;
  formation: typeof formation;
  gameAccounts: typeof gameAccounts;
  gifts: typeof gifts;
  http: typeof http;
  inventoryManagement: typeof inventoryManagement;
  "lib/auth": typeof lib_auth;
  "lib/cafeStats": typeof lib_cafeStats;
  "lib/errors": typeof lib_errors;
  "lib/gameAccounts": typeof lib_gameAccounts;
  "lib/ownership": typeof lib_ownership;
  "lib/pvpEnemies": typeof lib_pvpEnemies;
  "lib/pvpHiddenTeams": typeof lib_pvpHiddenTeams;
  "lib/pvpRankings": typeof lib_pvpRankings;
  "lib/pvpVideo": typeof lib_pvpVideo;
  "lib/raid": typeof lib_raid;
  "lib/teamKey": typeof lib_teamKey;
  "lib/userName": typeof lib_userName;
  "lib/validators": typeof lib_validators;
  migrations: typeof migrations;
  planaChat: typeof planaChat;
  pvp: typeof pvp;
  pvpStats: typeof pvpStats;
  recruitment: typeof recruitment;
  roster: typeof roster;
  timeline: typeof timeline;
  timelineGroup: typeof timelineGroup;
  userPreferences: typeof userPreferences;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  migrations: import("@convex-dev/migrations/_generated/component.js").ComponentApi<"migrations">;
};
