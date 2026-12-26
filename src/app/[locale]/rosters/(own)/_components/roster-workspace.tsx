"use client";

import { ChevronLeftIcon, ChevronRightIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef } from "react";
import type { StudentSelection } from "@/app/[locale]/rosters/(own)/_lib/use-student-selection";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useFittingHeight } from "@/hooks/use-fitting-height";
import { cn } from "@/lib/utils";

// In px. The bottom bar covers the end of the page
const PANEL_FIT = {
  below: 80,
  minHeight: 360,
};

type RosterWorkspaceProps = {
  selection: StudentSelection;
  title: string;
  position: string;
  panel: ReactNode;
  footer: ReactNode;
  scrollKey?: string | null;
  children: ReactNode;
};

type PanelBodyProps = Pick<
  RosterWorkspaceProps,
  "panel" | "footer" | "scrollKey"
>;

type PanelToolbarProps = {
  selection: StudentSelection;
  position: string;
  closable?: boolean;
};

function PanelToolbar({ selection, position, closable }: PanelToolbarProps) {
  const t = useTranslations();

  return (
    <div className="text-muted-foreground flex items-center gap-1 py-2 pr-2 pl-4 text-sm">
      <span className="mr-auto tabular-nums">{position}</span>

      <Button
        variant="ghost"
        size={closable ? "icon" : "icon-sm"}
        aria-label={t("tools.roster.panel.previous")}
        disabled={!selection.hasPrevious}
        onClick={() => selection.step(-1)}
      >
        <ChevronLeftIcon />
      </Button>

      <Button
        variant="ghost"
        size={closable ? "icon" : "icon-sm"}
        aria-label={t("tools.roster.panel.next")}
        disabled={!selection.hasNext}
        onClick={() => selection.step(1)}
      >
        <ChevronRightIcon />
      </Button>

      {closable && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("tools.roster.panel.close")}
          onClick={selection.closeSheet}
        >
          <XIcon />
        </Button>
      )}
    </div>
  );
}

function PanelBody({ panel, footer, scrollKey }: PanelBodyProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [
    scrollKey,
  ]);

  return (
    <>
      <div
        ref={scrollRef}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-1 pb-4"
      >
        {panel}
      </div>

      <div className="border-t px-4 py-3">{footer}</div>
    </>
  );
}

export function RosterWorkspace({
  selection,
  title,
  position,
  panel,
  footer,
  scrollKey,
  children,
}: RosterWorkspaceProps) {
  const panelRef = useFittingHeight<HTMLElement>(PANEL_FIT);

  const sheetRef = useRef<HTMLDivElement>(null);

  const { wide } = selection;

  return (
    <div
      ref={selection.containerRef}
      className={cn(
        "grid items-start gap-6 xl:gap-8",
        wide &&
          panel &&
          "grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]",
      )}
    >
      <div className="flex min-w-0 flex-col gap-4">{children}</div>

      {wide && panel && (
        <aside
          ref={panelRef}
          aria-label={title}
          className="bg-card sticky top-4 flex flex-col overflow-hidden rounded-lg border"
        >
          <PanelToolbar selection={selection} position={position} />
          <PanelBody panel={panel} footer={footer} scrollKey={scrollKey} />
        </aside>
      )}

      {!wide && (
        <Sheet
          open={selection.sheetOpen && Boolean(panel)}
          onOpenChange={(open) => {
            if (!open) {
              selection.closeSheet();
            }
          }}
        >
          <SheetContent
            ref={sheetRef}
            side="bottom"
            showCloseButton={false}
            aria-describedby={undefined}
            // The first field would open the keyboard over the sheet
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              sheetRef.current?.focus();
            }}
            className="max-h-[88svh] gap-0 rounded-t-xl pb-[env(safe-area-inset-bottom)] outline-none"
          >
            <SheetTitle className="sr-only">{title}</SheetTitle>

            <div className="mx-auto flex min-h-0 w-full max-w-md flex-col">
              <PanelToolbar
                selection={selection}
                position={position}
                closable
              />
              <PanelBody panel={panel} footer={footer} scrollKey={scrollKey} />
            </div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
