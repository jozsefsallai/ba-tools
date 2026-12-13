"use client";

import { useTranslations } from "next-intl";
import { type PropsWithChildren, useState } from "react";
import { StudentCard } from "@/components/common/student-card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useStudents } from "@/hooks/use-students";
import type { LayoutStudent } from "@/lib/data/layout-students";
import {
  assembleEchelon,
  type EchelonData,
  type ParsedEchelonLine,
  parseEchelonLines,
} from "@/lib/echelon-parser";
import { cn } from "@/lib/utils";

const EXAMPLE = `Hikari: lv.90 UE40
Seia [S]: lv.90 4*
Mari (Idol): lv.90 UE40
Chiaki [S]: lv.90 UE60
--
Kisaki: lv.90 UE50
Rio [SA]: lv.90 UE60`;

export type ParseEchelonDataDialogProps = PropsWithChildren<{
  onParse(data: EchelonData): any;
}>;

type AmbiguousLine = {
  index: number;
  line: ParsedEchelonLine;
};

function isAmbiguous(line: ParsedEchelonLine) {
  return Boolean(line.item) && line.candidates.length > 1;
}

export function ParseEchelonDataDialog({
  children,
  onParse,
}: ParseEchelonDataDialogProps) {
  const t = useTranslations();

  const { students } = useStudents();

  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState("");

  const [lines, setLines] = useState<ParsedEchelonLine[] | null>(null);

  const [choices, setChoices] = useState<Map<number, LayoutStudent>>(
    () => new Map(),
  );

  const ambiguousLines: AmbiguousLine[] = (lines ?? []).flatMap(
    (line, index) =>
      isAmbiguous(line)
        ? [
            {
              index,
              line,
            },
          ]
        : [],
  );

  const allChosen = ambiguousLines.every(({ index }) => choices.has(index));

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);

    if (!nextOpen) {
      setLines(null);
      setChoices(new Map());
    }
  }

  function finish(
    parsedLines: ParsedEchelonLine[],
    chosen: Map<number, LayoutStudent>,
  ) {
    onParse(assembleEchelon(parsedLines, chosen));
    handleOpenChange(false);
  }

  function handleParse() {
    const parsedLines = parseEchelonLines(students, raw);

    if (parsedLines.some(isAmbiguous)) {
      setLines(parsedLines);
      setChoices(new Map());

      return;
    }

    finish(parsedLines, new Map());
  }

  function handleChoose(index: number, student: LayoutStudent) {
    setChoices((prev) => {
      const next = new Map(prev);

      next.set(index, student);

      return next;
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent>
        {lines ? (
          <>
            <DialogHeader>
              <DialogTitle>
                {t("tools.formationDisplay.parseDialog.pickTitle")}
              </DialogTitle>

              <DialogDescription>
                {t("tools.formationDisplay.parseDialog.pickDescription")}
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4 max-h-[60vh] overflow-y-auto">
              {ambiguousLines.map(({ index, line }) => (
                <div key={index} className="flex flex-col gap-2">
                  <div className="text-sm font-medium">{line.input}</div>

                  <div className="flex flex-wrap gap-2">
                    {line.candidates.map((student) => {
                      const selected = choices.get(index)?.id === student.id;

                      return (
                        <button
                          key={student.id}
                          type="button"
                          aria-pressed={selected}
                          className={cn(
                            "flex w-28 flex-col items-center gap-2 rounded-md border p-2 text-center text-xs font-medium leading-tight transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            {
                              "border-primary bg-primary/15 ring-1 ring-primary hover:bg-primary/20":
                                selected,
                            },
                          )}
                          onClick={() => handleChoose(index, student)}
                        >
                          <div
                            style={{
                              zoom: 0.6,
                            }}
                          >
                            <StudentCard student={student} />
                          </div>

                          {student.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setLines(null)}
              >
                {t("tools.formationDisplay.parseDialog.back")}
              </Button>

              <Button
                type="submit"
                disabled={!allChosen}
                onClick={() => finish(lines, choices)}
              >
                {t("common.import")}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>
                {t("tools.formationDisplay.parseDialog.title")}
              </DialogTitle>

              <DialogDescription>
                {t("tools.formationDisplay.parseDialog.description")}
              </DialogDescription>
            </DialogHeader>

            <Textarea
              autoFocus
              className="h-[200px] resize-none"
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder={EXAMPLE}
            />

            <DialogFooter>
              <Button type="submit" onClick={handleParse}>
                {t("common.parse")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
