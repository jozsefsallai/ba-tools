import type { OptimisticLocalStore } from "convex/browser";
import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";

type Cycle = NonNullable<FunctionReturnType<typeof api.cafeVisits.getCycle>>;

type CycleKey = Pick<Doc<"cafeVisit">, "cafeAccountId" | "cycleStart">;

function updateCycle(
  store: OptimisticLocalStore,
  { cafeAccountId, cycleStart }: CycleKey,
  update: (cycle: Cycle) => Cycle,
) {
  const args = {
    accountId: cafeAccountId,
    cycleStart,
  };

  const cycle = store.getQuery(api.cafeVisits.getCycle, args);

  if (cycle) {
    store.setQuery(api.cafeVisits.getCycle, args, update(cycle));
  }
}

function isInvite(
  invite: Doc<"cafeInvite">,
  { cafe, kind }: Pick<Doc<"cafeInvite">, "cafe" | "kind">,
) {
  return invite.cafe === cafe && invite.kind === kind;
}

export function useCycleMutations() {
  const saveVisits = useMutation(
    api.cafeVisits.saveVisits,
  ).withOptimisticUpdate((store, { cafeAccountId, visits }) => {
    const account = store.getQuery(api.cafeVisits.getAccount, {
      accountId: cafeAccountId,
    });

    if (!account) {
      return;
    }

    for (const visit of visits) {
      updateCycle(
        store,
        {
          cafeAccountId,
          cycleStart: visit.cycleStart,
        },
        (cycle) => {
          const existing = cycle.visits.find(
            (entry) => entry.cafe === visit.cafe,
          );

          return {
            ...cycle,
            visits: [
              ...cycle.visits.filter((entry) => entry !== existing),
              {
                _id: crypto.randomUUID() as Id<"cafeVisit">,
                _creationTime: Date.now(),
                userId: account.userId,
                cafeAccountId,
                ...existing,
                ...visit,
              },
            ],
          };
        },
      );
    }
  });

  const clearVisit = useMutation(
    api.cafeVisits.clearVisit,
  ).withOptimisticUpdate((store, { cafe, ...key }) => {
    updateCycle(store, key, (cycle) => ({
      ...cycle,
      visits: cycle.visits.filter((entry) => entry.cafe !== cafe),
    }));
  });

  const saveInvite = useMutation(
    api.cafeVisits.saveInvite,
  ).withOptimisticUpdate((store, invite) => {
    const account = store.getQuery(api.cafeVisits.getAccount, {
      accountId: invite.cafeAccountId,
    });

    if (!account) {
      return;
    }

    updateCycle(store, invite, (cycle) => {
      const existing = cycle.invites.find((entry) => isInvite(entry, invite));

      return {
        ...cycle,
        invites: [
          ...cycle.invites.filter((entry) => entry !== existing),
          {
            _id: crypto.randomUUID() as Id<"cafeInvite">,
            _creationTime: Date.now(),
            userId: account.userId,
            ...existing,
            ...invite,
          },
        ],
      };
    });
  });

  const clearInvite = useMutation(
    api.cafeVisits.clearInvite,
  ).withOptimisticUpdate((store, { cafe, kind, ...key }) => {
    updateCycle(store, key, (cycle) => ({
      ...cycle,
      invites: cycle.invites.filter(
        (entry) =>
          !isInvite(entry, {
            cafe,
            kind,
          }),
      ),
    }));
  });

  return {
    saveVisits,
    clearVisit,
    saveInvite,
    clearInvite,
  };
}
