"use client";

import { Grid2x2PlusIcon, MinusIcon, PlusIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import {
  FurniturePicker,
  PieceLabel,
} from "@/app/[locale]/cafe-planner/_components/furniture-picker";
import {
  useCafeData,
  useCafeName,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { IconAction } from "@/components/common/icon-action";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type {
  AutoPlaceOptions,
  PieceCopies,
} from "@/lib/cafe-planner/auto-place";
import type { CafePiece } from "@/lib/game-data/contract";
import { Storage } from "@/lib/storage";

const MAX_COPIES = 10;

type AutoPlaceDialogProps = {
  open: boolean;
  globalOnly: boolean;
  onOpenChange: (open: boolean) => void;
  onGlobalOnlyChange: (globalOnly: boolean) => void;
  onSubmit: (options: AutoPlaceOptions) => void;
};

type PickedRowProps = {
  piece: CafePiece;
  copies: number;
  onChange: (copies: number) => void;
  onRemove: () => void;
};

type OptionSwitchProps = {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

const chosenStorage = new Storage<PieceCopies[]>("cafe_planner_picks");

const chosenSchema = z.array(
  z.object({
    pieceId: z.number(),
    copies: z.int().min(1).max(MAX_COPIES),
  }),
);

function OptionSwitch({ label, hint, checked, onChange }: OptionSwitchProps) {
  return (
    <Label className="items-start gap-3 font-normal">
      <Switch checked={checked} className="mt-0.5" onCheckedChange={onChange} />

      <span className="flex flex-col gap-1">
        <span className="font-medium">{label}</span>
        <span className="leading-normal text-muted-foreground">{hint}</span>
      </span>
    </Label>
  );
}

function PickedRow({ piece, copies, onChange, onRemove }: PickedRowProps) {
  const t = useTranslations();

  const cafeName = useCafeName();

  const name = cafeName(piece);

  return (
    <li className="flex items-center gap-2">
      <PieceLabel piece={piece} />

      <fieldset
        aria-label={t("tools.cafePlanner.autoPlace.copies", {
          name,
        })}
        className="flex items-center"
      >
        <IconAction
          icon={MinusIcon}
          label={t("tools.cafePlanner.autoPlace.fewerCopies")}
          disabled={copies <= 1}
          onClick={() => onChange(copies - 1)}
        />

        <output className="w-6 text-center text-sm font-medium tabular-nums">
          {copies}
        </output>

        <IconAction
          icon={PlusIcon}
          label={t("tools.cafePlanner.autoPlace.moreCopies")}
          disabled={copies >= MAX_COPIES}
          onClick={() => onChange(copies + 1)}
        />
      </fieldset>

      <IconAction
        icon={XIcon}
        label={t("tools.cafePlanner.autoPlace.remove", {
          name,
        })}
        onClick={onRemove}
      />
    </li>
  );
}

function readChosen() {
  try {
    return chosenSchema.safeParse(chosenStorage.get()).data ?? [];
  } catch {
    return [];
  }
}

export function AutoPlaceDialog({
  open,
  globalOnly,
  onOpenChange,
  onGlobalOnlyChange,
  onSubmit,
}: AutoPlaceDialogProps) {
  const t = useTranslations();

  const { catalog } = useCafeData();

  const [picked, setPicked] = useState<PieceCopies[]>([]);
  const [keepPlaced, setKeepPlaced] = useState(true);
  const [fillComfort, setFillComfort] = useState(false);

  useEffect(() => {
    if (open) {
      setPicked(readChosen());
    }
  }, [
    open,
  ]);

  const interactive = useMemo(
    () =>
      catalog.pieces.filter(
        (piece) =>
          piece.characterIds.length > 0 &&
          (!globalOnly || piece.isReleasedGlobal),
      ),
    [
      catalog,
      globalOnly,
    ],
  );

  const choices = useMemo(
    () =>
      interactive.filter(
        ({ id }) => !picked.some(({ pieceId }) => pieceId === id),
      ),
    [
      interactive,
      picked,
    ],
  );

  const chosen = picked.flatMap(({ pieceId, copies }) => {
    const piece = interactive.find(({ id }) => id === pieceId);

    return piece
      ? {
          piece,
          copies,
        }
      : [];
  });

  function choose(next: PieceCopies[]) {
    setPicked(next);

    try {
      chosenStorage.set(next);
    } catch {}
  }

  function add(piece: CafePiece) {
    choose([
      ...picked,
      {
        pieceId: piece.id,
        // Usually it's the same number for all of them
        copies: picked.at(-1)?.copies ?? 1,
      },
    ]);
  }

  function changeCopies(piece: CafePiece, copies: number) {
    choose(
      picked.map((entry) =>
        entry.pieceId === piece.id
          ? {
              ...entry,
              copies,
            }
          : entry,
      ),
    );
  }

  function remove(piece: CafePiece) {
    choose(picked.filter(({ pieceId }) => pieceId !== piece.id));
  }

  function submit() {
    onSubmit({
      picks: chosen.map(({ piece, copies }) => ({
        pieceId: piece.id,
        copies,
      })),
      keepPlaced,
      fillComfort,
      globalOnly,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("tools.cafePlanner.autoPlace.title")}</DialogTitle>

          <DialogDescription>
            {t("tools.cafePlanner.autoPlace.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <FurniturePicker pieces={choices} onSelect={add} />

            {chosen.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => choose([])}>
                {t("tools.cafePlanner.autoPlace.clear")}
              </Button>
            )}
          </div>

          {chosen.length > 0 && (
            <>
              <ul className="-mr-2 flex max-h-56 flex-col gap-1 overflow-y-auto pr-2">
                {chosen.map(({ piece, copies }) => (
                  <PickedRow
                    key={piece.id}
                    piece={piece}
                    copies={copies}
                    onChange={(next) => changeCopies(piece, next)}
                    onRemove={() => remove(piece)}
                  />
                ))}
              </ul>

              <p className="text-sm text-muted-foreground">
                {t("tools.cafePlanner.autoPlace.copiesHint")}
              </p>
            </>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <OptionSwitch
            label={t("tools.cafePlanner.autoPlace.keepPlaced.label")}
            hint={t("tools.cafePlanner.autoPlace.keepPlaced.hint")}
            checked={keepPlaced}
            onChange={setKeepPlaced}
          />

          <OptionSwitch
            label={t("tools.cafePlanner.autoPlace.fillComfort.label")}
            hint={t("tools.cafePlanner.autoPlace.fillComfort.hint")}
            checked={fillComfort}
            onChange={setFillComfort}
          />

          <OptionSwitch
            label={t("tools.cafePlanner.library.globalOnly")}
            hint={t("tools.cafePlanner.autoPlace.globalOnlyHint")}
            checked={globalOnly}
            onChange={onGlobalOnlyChange}
          />
        </div>

        <DialogFooter>
          <Button
            disabled={chosen.length === 0 && !fillComfort}
            onClick={submit}
          >
            <Grid2x2PlusIcon />
            {t("tools.cafePlanner.autoPlace.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
