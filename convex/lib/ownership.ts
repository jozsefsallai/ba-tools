import type { Doc, Id, TableNames } from "~convex/dataModel";
import type { QueryCtx } from "~convex/server";
import { notFound } from "./errors";

type UserOwnedTable = {
  [Table in TableNames]: Doc<Table> extends {
    userId: Id<"users">;
  }
    ? Table
    : never;
}[TableNames];

export type AuthenticatedCtx = QueryCtx & {
  user: Doc<"users">;
};

// Someone else's document is reported as missing, so ids can't be probed.
export async function getOwnDoc<Table extends UserOwnedTable>(
  ctx: AuthenticatedCtx,
  id: Id<Table>,
  notFoundMessage: string,
): Promise<Doc<Table>> {
  const doc = await ctx.db.get(id);

  if (!doc || doc.userId !== ctx.user._id) {
    throw notFound(notFoundMessage);
  }

  return doc;
}

// What a public page shows of its creator.
export function creatorOf(owner: Doc<"users">) {
  return {
    name: owner.name,
    username: owner.username,
    avatar: owner.avatar,
  };
}
