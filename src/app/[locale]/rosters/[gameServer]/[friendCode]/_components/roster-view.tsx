"use client";

import { format } from "date-fns";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ChangeEvent, useMemo, useState } from "react";
import { toast } from "sonner";
import { FeaturedBorrowSections } from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_components/featured-borrow-sections";
import { RosterItem } from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_components/roster-item";
import { RosterOwnerActions } from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_components/roster-owner-actions";
import {
  ROSTER_STUDENTS_SORT_OPTIONS,
  type RosterStudentData,
  type RosterStudentsSortOption,
} from "@/app/[locale]/rosters/[gameServer]/[friendCode]/types";
import { MarkdownRenderer } from "@/components/common/markdown-renderer";
import { MessageBox } from "@/components/common/message-box";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useStudents } from "@/hooks/use-students";
import { track } from "@/lib/analytics/posthog.client";
import { useQueryWithStatus } from "@/lib/convex";
import {
  BORROW_SLOT_GAMEMODES,
  type BorrowSlotGameMode,
  GAME_SERVER_NAMES,
  type GameServer,
  STAR_LEVELS,
  type StarLevel,
  type Student,
  UE_LEVELS,
  type UELevel,
} from "@/lib/types";
import { buildStudentPortraitUrl } from "@/lib/url";
import { api } from "~convex/api";

const COPIED_RESET_MS = 3000;

const SORT_COMPARATORS: Record<
  Exclude<RosterStudentsSortOption, "default">,
  (a: RosterStudentData, b: RosterStudentData) => number
> = {
  nameAsc: (a, b) => a.student.name.localeCompare(b.student.name),
  nameDesc: (a, b) => b.student.name.localeCompare(a.student.name),
  levelAsc: (a, b) => a.level - b.level,
  levelDesc: (a, b) => b.level - a.level,
  relationshipRankAsc: (a, b) => a.relationshipRank - b.relationshipRank,
  relationshipRankDesc: (a, b) => b.relationshipRank - a.relationshipRank,
  atkTalentAsc: (a, b) => (a.attackLevel ?? 0) - (b.attackLevel ?? 0),
  atkTalentDesc: (a, b) => (b.attackLevel ?? 0) - (a.attackLevel ?? 0),
  hpTalentAsc: (a, b) => (a.hpLevel ?? 0) - (b.hpLevel ?? 0),
  hpTalentDesc: (a, b) => (b.hpLevel ?? 0) - (a.hpLevel ?? 0),
  healTalentAsc: (a, b) => (a.healLevel ?? 0) - (b.healLevel ?? 0),
  healTalentDesc: (a, b) => (b.healLevel ?? 0) - (a.healLevel ?? 0),
};

export type RosterViewProps = {
  gameServer: GameServer;
  friendCode: string;
};

type RosterFilters = {
  name: string;
  minStarLevel?: StarLevel;
  minUELevel?: UELevel;
  minLevel?: number;
  maxLevel?: number;
  minRelationshipRank?: number;
  minAtkTalent?: number;
  minHpTalent?: number;
  minHealTalent?: number;
  minGear1Tier?: number;
  minGear2Tier?: number;
  minGear3Tier?: number;
  minGear4Tier?: number;
};

type RosterFilterFieldsProps = {
  filters: RosterFilters;
  onChange: (changes: Partial<RosterFilters>) => void;
};

type NumberFilterProps = {
  label: string;
  max: number;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
};

function isBelow(value: number, min: number | undefined) {
  return min !== undefined && value < min;
}

// A UE level, talent or equipment tier of 0 or unset never meets a minimum.
function isUnsetOrBelow(value: number | undefined, min: number | undefined) {
  return min !== undefined && (!value || value < min);
}

function matchesFilters(item: RosterStudentData, filters: RosterFilters) {
  if (
    filters.name &&
    !item.student.name.toLowerCase().includes(filters.name.toLowerCase())
  ) {
    return false;
  }

  // A unique equipment level implies 5★, so the star filter only applies
  // without one.
  if (
    filters.minUELevel === undefined &&
    isBelow(item.starLevel, filters.minStarLevel)
  ) {
    return false;
  }

  if (filters.maxLevel !== undefined && item.level > filters.maxLevel) {
    return false;
  }

  const isBelowAnyMinimum =
    isUnsetOrBelow(item.ueLevel, filters.minUELevel) ||
    isBelow(item.level, filters.minLevel) ||
    isBelow(item.relationshipRank, filters.minRelationshipRank) ||
    isUnsetOrBelow(item.attackLevel, filters.minAtkTalent) ||
    isUnsetOrBelow(item.hpLevel, filters.minHpTalent) ||
    isUnsetOrBelow(item.healLevel, filters.minHealTalent) ||
    isUnsetOrBelow(item.equipmentSlot1, filters.minGear1Tier) ||
    isUnsetOrBelow(item.equipmentSlot2, filters.minGear2Tier) ||
    isUnsetOrBelow(item.equipmentSlot3, filters.minGear3Tier) ||
    isUnsetOrBelow(item.equipmentSlot4, filters.minGear4Tier);

  return !isBelowAnyMinimum;
}

function sortRosterStudents(
  items: RosterStudentData[],
  sortOption: RosterStudentsSortOption,
) {
  if (sortOption === "default") {
    return items;
  }

  return [
    ...items,
  ].sort(SORT_COMPARATORS[sortOption]);
}

function NumberFilter({ label, max, value, onChange }: NumberFilterProps) {
  const t = useTranslations();

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const raw = event.target.value;

    if (!raw) {
      onChange(undefined);
      return;
    }

    const parsed = Number.parseInt(raw, 10);

    if (Number.isNaN(parsed)) {
      return;
    }

    onChange(parsed);
  }

  return (
    <div className="flex flex-col gap-1">
      <Label className="text-xs">{label}</Label>

      <Input
        type="number"
        min={1}
        max={max}
        value={value ?? ""}
        onChange={handleChange}
        placeholder={t("tools.roster.view.any")}
      />
    </div>
  );
}

function RosterFilterFields({ filters, onChange }: RosterFilterFieldsProps) {
  const t = useTranslations();

  return (
    <div className="flex flex-col gap-4">
      <Input
        id="filter-name"
        value={filters.name}
        onChange={(e) =>
          onChange({
            name: e.target.value,
          })
        }
        placeholder={t("tools.roster.view.searchByName")}
      />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        <div className="flex flex-col gap-1">
          <Label className="text-xs">
            {t("tools.roster.view.minStarLevel")}
          </Label>

          <Select
            value={filters.minStarLevel?.toString() ?? ""}
            onValueChange={(value) =>
              onChange({
                minStarLevel:
                  value === "_"
                    ? undefined
                    : (Number.parseInt(value, 10) as StarLevel),
              })
            }
          >
            <SelectTrigger className="w-full">
              {filters.minStarLevel ? (
                <SelectValue />
              ) : (
                t("tools.roster.view.any")
              )}
            </SelectTrigger>

            <SelectContent>
              {STAR_LEVELS.map((level) => (
                <SelectItem key={level} value={level.toString()}>
                  {level}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1">
          <Label className="text-xs">{t("tools.roster.view.minUELevel")}</Label>

          <Select
            value={filters.minUELevel?.toString() ?? ""}
            onValueChange={(value) =>
              onChange({
                minUELevel:
                  value === "_"
                    ? undefined
                    : (Number.parseInt(value, 10) as UELevel),
              })
            }
          >
            <SelectTrigger className="w-full h-auto">
              {filters.minUELevel ? (
                <SelectValue />
              ) : (
                t("tools.roster.view.any")
              )}
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="_">{t("tools.roster.view.any")}</SelectItem>

              {UE_LEVELS.map((level) => (
                <SelectItem key={level} value={level.toString()}>
                  {level}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <NumberFilter
          label={t("tools.roster.view.minLevel")}
          max={90}
          value={filters.minLevel}
          onChange={(minLevel) =>
            onChange({
              minLevel,
            })
          }
        />

        <NumberFilter
          label={t("tools.roster.view.maxLevel")}
          max={90}
          value={filters.maxLevel}
          onChange={(maxLevel) =>
            onChange({
              maxLevel,
            })
          }
        />

        <NumberFilter
          label={t("tools.roster.view.minRelationshipRank")}
          max={100}
          value={filters.minRelationshipRank}
          onChange={(minRelationshipRank) =>
            onChange({
              minRelationshipRank,
            })
          }
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        <NumberFilter
          label={t("tools.roster.view.minAttackTalent")}
          max={25}
          value={filters.minAtkTalent}
          onChange={(minAtkTalent) =>
            onChange({
              minAtkTalent,
            })
          }
        />

        <NumberFilter
          label={t("tools.roster.view.minHPTalent")}
          max={25}
          value={filters.minHpTalent}
          onChange={(minHpTalent) =>
            onChange({
              minHpTalent,
            })
          }
        />

        <NumberFilter
          label={t("tools.roster.view.minHealingTalent")}
          max={25}
          value={filters.minHealTalent}
          onChange={(minHealTalent) =>
            onChange({
              minHealTalent,
            })
          }
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        <NumberFilter
          label={t("tools.roster.view.minGear1Tier")}
          max={10}
          value={filters.minGear1Tier}
          onChange={(minGear1Tier) =>
            onChange({
              minGear1Tier,
            })
          }
        />

        <NumberFilter
          label={t("tools.roster.view.minGear2Tier")}
          max={10}
          value={filters.minGear2Tier}
          onChange={(minGear2Tier) =>
            onChange({
              minGear2Tier,
            })
          }
        />

        <NumberFilter
          label={t("tools.roster.view.minGear3Tier")}
          max={10}
          value={filters.minGear3Tier}
          onChange={(minGear3Tier) =>
            onChange({
              minGear3Tier,
            })
          }
        />

        <NumberFilter
          label={t("tools.roster.view.minBondGearTier")}
          max={2}
          value={filters.minGear4Tier}
          onChange={(minGear4Tier) =>
            onChange({
              minGear4Tier,
            })
          }
        />
      </div>
    </div>
  );
}

export function RosterView({ gameServer, friendCode }: RosterViewProps) {
  const t = useTranslations();

  const { students } = useStudents();

  const query = useQueryWithStatus(api.roster.getByGameServerAndFriendCode, {
    gameServer,
    friendCode,
  });

  const [copied, setCopied] = useState(false);

  const [filters, setFilters] = useState<RosterFilters>({
    name: "",
  });

  const [sortOption, setSortOption] =
    useState<RosterStudentsSortOption>("default");

  const studentMap = useMemo(() => {
    const map: Record<string, Student> = {};

    for (const student of students) {
      map[student.id] = student;
    }

    return map;
  }, [
    students,
  ]);

  const studentRep = useMemo(() => {
    if (query.status !== "success" || !query.data || !query.data.studentRepId) {
      return undefined;
    }

    return studentMap[query.data.studentRepId];
  }, [
    query.status,
    studentMap,
  ]);

  const rosterStudents = useMemo<RosterStudentData[]>(() => {
    if (query.status !== "success" || !query.data) {
      return [];
    }

    return query.data.students
      .map((rs) => ({
        ...rs,
        student: studentMap[rs.studentId],
      }))
      .filter((rs) => rs.student !== undefined);
  }, [
    query.status,
    studentMap,
  ]);

  const visibleRosterStudents = useMemo(
    () =>
      sortRosterStudents(
        rosterStudents.filter((item) => matchesFilters(item, filters)),
        sortOption,
      ),
    [
      rosterStudents,
      filters,
      sortOption,
    ],
  );

  const featuredStudents = useMemo(
    () =>
      Object.fromEntries(
        BORROW_SLOT_GAMEMODES.map((mode) => [
          mode,
          rosterStudents.filter((rs) => rs.featuredBorrowSlot === mode),
        ]),
      ) as Record<BorrowSlotGameMode, RosterStudentData[]>,
    [
      rosterStudents,
    ],
  );

  function updateFilters(changes: Partial<RosterFilters>) {
    setFilters((current) => ({
      ...current,
      ...changes,
    }));
  }

  async function copyFriendCodeToClipboard() {
    try {
      await navigator.clipboard.writeText(friendCode);

      setCopied(true);
      track("roster_friend_code_copied");

      setTimeout(() => {
        setCopied(false);
      }, COPIED_RESET_MS);
    } catch (err) {
      console.error(err);
      toast.error("Failed to copy friend code to clipboard");
    }
  }

  if (query.status === "pending") {
    return <MessageBox>{t("tools.roster.view.loadingRoster")}</MessageBox>;
  }

  if (query.status === "error") {
    return (
      <MessageBox className="border-destructive bg-destructive/10 text-xl text-foreground">
        {t("tools.roster.view.failedToLoad")}
      </MessageBox>
    );
  }

  return (
    <div className="flex min-w-0 max-w-full flex-col gap-10">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex min-w-0 flex-col items-start gap-4 sm:flex-row">
          {studentRep && (
            <img
              src={buildStudentPortraitUrl(studentRep)}
              alt={studentRep.name}
              className="w-20 shrink-0 sm:w-32"
            />
          )}

          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
                <h1 className="text-2xl font-bold font-nexon-football-gothic italic break-words sm:text-3xl">
                  {query.data.name ?? query.data.friendCode}
                </h1>

                <RosterOwnerActions
                  gameServer={gameServer}
                  friendCode={friendCode}
                  lastUpdated={query.data.lastUpdated}
                  visibility={query.data.visibility}
                />
              </div>

              <div className="flex flex-wrap gap-2 items-center">
                <Badge
                  className="cursor-pointer"
                  onClick={copyFriendCodeToClipboard}
                >
                  {query.data.friendCode}{" "}
                  {copied ? <CheckIcon /> : <CopyIcon />}
                </Badge>

                <Badge variant="secondary">
                  {GAME_SERVER_NAMES[query.data.gameServer]}
                </Badge>

                <Badge variant="outline">Lv.{query.data.accountLevel}</Badge>
              </div>
            </div>

            {query.data.introduction && (
              <div className="prose prose-sm dark:prose-invert prose-p:my-1 prose-headings:mt-4 max-w-none break-words">
                <MarkdownRenderer>{query.data.introduction}</MarkdownRenderer>
              </div>
            )}

            <Separator />

            <div className="text-xs text-muted-foreground">
              <strong>{t("tools.roster.view.lastUpdated")}</strong>{" "}
              {format(new Date(query.data.lastUpdated), "PPP")}
            </div>
          </div>
        </div>
      </div>

      <FeaturedBorrowSections featuredStudents={featuredStudents} />

      <Separator />

      <div className="flex min-w-0 flex-col gap-6">
        <h2 className="text-2xl font-bold">{t("tools.roster.title")}</h2>

        <Card className="min-w-0 py-0">
          <CardContent className="px-4 sm:px-6">
            <Accordion type="multiple">
              <AccordionItem value="filters">
                <AccordionTrigger>
                  {t("tools.roster.view.filters")}
                </AccordionTrigger>

                <AccordionContent className="pt-2 pb-6">
                  <RosterFilterFields
                    filters={filters}
                    onChange={updateFilters}
                  />
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="sort">
                <AccordionTrigger>
                  {t("tools.roster.view.sort")}
                </AccordionTrigger>

                <AccordionContent className="pt-2 pb-6">
                  <Select
                    value={sortOption}
                    onValueChange={(value) =>
                      setSortOption(value as RosterStudentsSortOption)
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>

                    <SelectContent>
                      {ROSTER_STUDENTS_SORT_OPTIONS.map((option) => (
                        <SelectItem key={option} value={option}>
                          {t(`tools.roster.view.sortOptions.${option}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>

        <Separator />

        <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 3xl:grid-cols-4">
          {visibleRosterStudents.map((item) => (
            <RosterItem key={item.studentId} item={item} />
          ))}
        </div>
      </div>
    </div>
  );
}
