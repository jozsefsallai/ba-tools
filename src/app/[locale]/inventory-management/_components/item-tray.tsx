"use client";

import { RotateCwIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { HeldItem } from "@/app/[locale]/inventory-management/_components/board";
import {
  type BoardState,
  ITEM_INDEXES,
  type ItemIndex,
} from "@/app/[locale]/inventory-management/_lib/board";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { clamp } from "@/lib/math";
import { cn } from "@/lib/utils";
import type { InventoryManagementItem } from "@/workers/types";

const MAX_SIZE = 4;
const MAX_COUNT = 7;

type NumberFieldProps = {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
};

type ItemShapeProps = {
  index: ItemIndex;
  width: number;
  height: number;
};

type ItemCardProps = {
  index: ItemIndex;
  name: string;
  item: InventoryManagementItem;
  held: HeldItem | null;
  onChange: (changes: Partial<InventoryManagementItem>) => void;
  onHold: (held: HeldItem | null) => void;
  onRotate: () => void;
};

type ItemTrayProps = {
  board: BoardState;
  itemNames: string[];
  held: HeldItem | null;
  onChange: (
    index: ItemIndex,
    changes: Partial<InventoryManagementItem>,
  ) => void;
  onHold: (held: HeldItem | null) => void;
  onRotate: () => void;
};

function NumberField({
  id,
  label,
  value,
  min,
  max,
  onChange,
}: NumberFieldProps) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>

      <Input
        id={id}
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(event) => {
          const next = Number(event.target.value);

          if (event.target.value !== "" && !Number.isNaN(next)) {
            onChange(clamp(Math.round(next), min, max));
          }
        }}
      />
    </div>
  );
}

function ItemShape({ index, width, height }: ItemShapeProps) {
  return (
    <div
      className="grid gap-[2px]"
      style={{
        gridTemplateColumns: `repeat(${width}, 0.875rem)`,
      }}
      aria-hidden="true"
    >
      {Array.from(
        {
          length: width * height,
        },
        (_, cell) => (
          <div
            key={cell}
            className="size-3.5 rounded-[3px]"
            style={{
              backgroundColor: `var(--item-${index})`,
            }}
          />
        ),
      )}
    </div>
  );
}

function ItemCard({
  index,
  name,
  item,
  held,
  onChange,
  onHold,
  onRotate,
}: ItemCardProps) {
  const t = useTranslations();

  const isHeld = held?.item === index;
  const rotated = isHeld && held.rotated;
  const square = item.width === item.height;

  return (
    <div
      className={cn(
        "flex w-full flex-col gap-4 rounded-lg border bg-card p-4 transition-colors md:w-72",
        isHeld && "border-transparent ring-2",
      )}
      style={
        isHeld
          ? {
              ["--tw-ring-color" as string]: `var(--item-${index})`,
            }
          : undefined
      }
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          className="font-nexon-football-gothic -skew-x-12 rounded-sm px-2.5 py-0.5 text-lg font-bold text-white tabular-nums"
          style={{
            backgroundColor: `var(--item-${index})`,
          }}
        >
          <span className="inline-block skew-x-12">{index + 1}</span>
        </span>

        <p className="min-w-0 flex-1 truncate font-semibold" title={name}>
          {name}
        </p>
      </div>

      <button
        type="button"
        disabled={item.count === 0}
        onClick={() =>
          onHold(
            isHeld
              ? null
              : {
                  item: index,
                  rotated: false,
                },
          )
        }
        className="flex min-h-20 items-center justify-center rounded-md bg-muted p-3 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        aria-label={t("tools.inventoryManagement.items.place", {
          name,
        })}
      >
        <ItemShape
          index={index}
          width={rotated ? item.height : item.width}
          height={rotated ? item.width : item.height}
        />
      </button>

      <div className="grid grid-cols-3 gap-2">
        <NumberField
          id={`item-${index}-width`}
          label={t("common.width")}
          value={item.width}
          min={1}
          max={MAX_SIZE}
          onChange={(width) =>
            onChange({
              width,
            })
          }
        />

        <NumberField
          id={`item-${index}-height`}
          label={t("common.height")}
          value={item.height}
          min={1}
          max={MAX_SIZE}
          onChange={(height) =>
            onChange({
              height,
            })
          }
        />

        <NumberField
          id={`item-${index}-count`}
          label={t("common.count")}
          value={item.count}
          min={0}
          max={MAX_COUNT}
          onChange={(count) =>
            onChange({
              count,
            })
          }
        />
      </div>

      <div className="flex gap-2">
        {isHeld ? (
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => onHold(null)}
          >
            <XIcon />
            {t("common.cancel")}
          </Button>
        ) : (
          <Button
            className="flex-1"
            disabled={item.count === 0}
            onClick={() =>
              onHold({
                item: index,
                rotated: false,
              })
            }
          >
            {t("common.place")}
          </Button>
        )}

        {!square && (
          <Button
            variant="outline"
            size="icon"
            disabled={item.count === 0}
            onClick={() => {
              if (isHeld) {
                onRotate();
              } else {
                onHold({
                  item: index,
                  rotated: true,
                });
              }
            }}
            aria-label={t("tools.inventoryManagement.items.rotate")}
            title={t("tools.inventoryManagement.items.rotate")}
          >
            <RotateCwIcon />
          </Button>
        )}
      </div>
    </div>
  );
}

export function ItemTray({
  board,
  itemNames,
  held,
  onChange,
  onHold,
  onRotate,
}: ItemTrayProps) {
  return (
    <div className="flex w-full flex-col items-stretch justify-center gap-4 md:w-auto md:flex-row">
      {ITEM_INDEXES.map((index) => (
        <ItemCard
          key={index}
          index={index}
          name={itemNames[index]}
          item={board.items[index]}
          held={held}
          onChange={(changes) => onChange(index, changes)}
          onHold={onHold}
          onRotate={onRotate}
        />
      ))}
    </div>
  );
}
