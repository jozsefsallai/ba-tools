import { type ObjectType, v } from "convex/values";
import {
  customCtx,
  customMutation,
  customQuery,
} from "convex-helpers/server/customFunctions";
import type { QueryCtx } from "../_generated/server";
import { mutation, query } from "../_generated/server";
import { forbidden, notFound, unauthorized } from "./errors";

// Optional credentials used by the public HTTP API (`/api/v1`).
const API_CREDENTIAL_ARGS = {
  apiSecret: v.optional(v.string()),
  apiUserExternalId: v.optional(v.string()),
};

type ApiCredentials = ObjectType<typeof API_CREDENTIAL_ARGS>;

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) {
    return false;
  }

  let diff = 0;

  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return diff === 0;
}

async function resolveExternalId(ctx: QueryCtx, credentials: ApiCredentials) {
  if (credentials.apiSecret === undefined) {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw unauthorized("This operation requires authentication.");
    }

    return identity.subject;
  }

  const expected = process.env.API_BRIDGE_SECRET;

  if (
    !expected ||
    !credentials.apiUserExternalId ||
    !timingSafeEqual(credentials.apiSecret, expected)
  ) {
    throw unauthorized("Invalid API credentials.");
  }

  return credentials.apiUserExternalId;
}

async function getAuthenticatedUser(
  ctx: QueryCtx,
  credentials: ApiCredentials,
) {
  const externalId = await resolveExternalId(ctx, credentials);

  const user = await ctx.db
    .query("users")
    .withIndex("by_externalId", (q) => q.eq("externalId", externalId))
    .unique();

  if (!user) {
    throw notFound("User not found.");
  }

  return user;
}

async function withAuthenticatedUser<Ctx extends QueryCtx>(
  ctx: Ctx,
  credentials: ApiCredentials,
) {
  const user = await getAuthenticatedUser(ctx, credentials);

  return {
    ctx: {
      ...ctx,
      user,
    },
    args: {},
  };
}

export const authenticatedQuery = customQuery(query, {
  args: API_CREDENTIAL_ARGS,
  input: withAuthenticatedUser,
});

export const authenticatedMutation = customMutation(mutation, {
  args: API_CREDENTIAL_ARGS,
  input: withAuthenticatedUser,
});

export const staffMutation = customMutation(
  mutation,
  customCtx(async (ctx) => {
    const user = await getAuthenticatedUser(ctx, {});

    if (user.isSuperUser !== true) {
      throw forbidden("This operation requires staff access.");
    }

    return {
      ...ctx,
      user,
    };
  }),
);
