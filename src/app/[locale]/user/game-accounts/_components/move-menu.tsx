"use client";

import { ChevronDownIcon, CircleMinusIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { GameAccountIdentity } from "@/components/game-accounts/game-account-identity";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  type AccountGroup,
  changesServer,
  groupFields,
  moveBlocker,
  type RecordSummary,
} from "@/lib/game-accounts/groups";

type MoveMenuProps = {
  record: RecordSummary;
  groups: AccountGroup[];
  currentKey?: string;
  text?: string;
  /** The button's accessible name, which has to include its text */
  label?: string;
  onMove: (group: AccountGroup) => void;
  onMoveToNew: () => void;
  onLeave: () => void;
};

export function MoveMenu({
  record,
  groups,
  currentKey,
  text,
  label,
  onMove,
  onMoveToNew,
  onLeave,
}: MoveMenuProps) {
  const t = useTranslations();

  const others = groups.filter(({ key }) => key !== currentKey);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={
            label ??
            t("common.gameAccounts.move.label", {
              kind: t(`common.gameAccounts.records.${record.table}`),
              name: record.name ?? t("common.gameAccounts.records.unnamed"),
            })
          }
        >
          <span className="max-w-28 truncate">
            {text ?? t("common.gameAccounts.move.button")}
          </span>

          <ChevronDownIcon className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-80 max-w-[calc(100vw-1rem)]"
      >
        {others.length > 0 && (
          <>
            <DropdownMenuLabel>
              {t("common.gameAccounts.move.to")}
            </DropdownMenuLabel>

            {others.map((group) => {
              const blocker = moveBlocker(record, group);

              return (
                <DropdownMenuItem
                  key={group.key}
                  disabled={blocker !== null}
                  onSelect={() => onMove(group)}
                >
                  <GameAccountIdentity
                    account={groupFields(group)}
                    className="flex-1"
                  />

                  {blocker && (
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {t(`common.gameAccounts.move.blocked.${blocker}`)}
                    </span>
                  )}

                  {!blocker && changesServer(record, group) && (
                    <span className="shrink-0 text-xs text-amber-700 dark:text-amber-400">
                      {t("common.gameAccounts.move.changesServer")}
                    </span>
                  )}
                </DropdownMenuItem>
              );
            })}

            <DropdownMenuSeparator />
          </>
        )}

        <DropdownMenuItem onSelect={onMoveToNew}>
          <PlusIcon />
          {t("common.gameAccounts.newOption")}
        </DropdownMenuItem>

        {currentKey && (
          <DropdownMenuItem onSelect={onLeave}>
            <CircleMinusIcon />
            {t("common.gameAccounts.move.leave")}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
