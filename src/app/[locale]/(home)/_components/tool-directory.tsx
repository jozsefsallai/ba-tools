import type { LucideIcon } from "lucide-react";
import {
  ArmchairIcon,
  BookOpenTextIcon,
  CakeIcon,
  CalculatorIcon,
  CalendarRangeIcon,
  ClipboardMinusIcon,
  CoffeeIcon,
  DicesIcon,
  GamepadIcon,
  GemIcon,
  GraduationCapIcon,
  Grid2X2Icon,
  HeartIcon,
  IdCardIcon,
  ImagePlayIcon,
  ListOrderedIcon,
  MapIcon,
  RectangleEllipsisIcon,
  ScanLineIcon,
  SquareText,
  SwordsIcon,
  TrainTrackIcon,
  UsersIcon,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type Tool = {
  path: string;
  icon: LucideIcon;
  iconClassName: string;
  name: string;
  description?: string;
  badge?: "new" | "hot";
};

type ToolGroup = {
  id: string;
  title: string;
  tools: Tool[];
};

type ToolGroupSectionProps = {
  group: ToolGroup;
  badgeText: Record<NonNullable<Tool["badge"]>, string>;
};

function ToolRow({ tool, badgeText }: { tool: Tool; badgeText?: string }) {
  return (
    <li>
      <Link
        href={tool.path}
        className="group -mx-2 flex items-start gap-3 rounded-md p-2 hover:bg-accent focus-visible:bg-accent"
      >
        <tool.icon
          className={cn("mt-0.5 size-6 shrink-0", tool.iconClassName)}
        />

        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex items-baseline gap-2 font-semibold leading-snug">
            {tool.name}

            {badgeText && (
              <span
                className={cn(
                  "font-nexon-football-gothic text-xs italic",
                  tool.badge === "new"
                    ? "text-red-500 dark:text-red-400"
                    : "text-amber-500 dark:text-yellow-400",
                )}
              >
                {badgeText}
              </span>
            )}
          </span>

          {tool.description && (
            <span className="text-sm text-muted-foreground">
              {tool.description}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

function ToolGroupSection({ group, badgeText }: ToolGroupSectionProps) {
  return (
    <section
      aria-labelledby={`tools-${group.id}`}
      className="flex flex-col gap-2"
    >
      <h2
        id={`tools-${group.id}`}
        className="border-b pb-2 text-xl font-semibold"
      >
        {group.title}
      </h2>

      <ul className="flex flex-col gap-1">
        {group.tools.map((tool) => (
          <ToolRow
            key={tool.path}
            tool={tool}
            badgeText={tool.badge ? badgeText[tool.badge] : undefined}
          />
        ))}
      </ul>
    </section>
  );
}

export async function ToolDirectory() {
  const t = await getTranslations();

  const groups: ToolGroup[] = [
    {
      id: "gameplay",
      title: t("common.header.nav.gameplay.title"),
      tools: [
        {
          path: "/bond",
          icon: HeartIcon,
          iconClassName: "text-red-600",
          name: t("static.home.toollist.bond.title"),
          description: t("static.home.toollist.bond.description"),
        },
        {
          path: "/timeline-visualizer",
          icon: ListOrderedIcon,
          iconClassName: "text-yellow-500",
          name: t("static.home.toollist.timelineVisualizer.title"),
          description: t("static.home.toollist.timelineVisualizer.description"),
        },
        {
          path: "/pvp",
          icon: SwordsIcon,
          iconClassName: "text-indigo-500",
          name: t("static.home.toollist.pvp.title"),
          description: t("static.home.toollist.pvp.description"),
        },
        {
          path: "/inventory-scanner",
          icon: ScanLineIcon,
          iconClassName: "text-sky-500",
          name: t("static.home.toollist.inventoryScanner.title"),
          description: t("static.home.toollist.inventoryScanner.description"),
        },
        {
          path: "/inventory-management",
          icon: Grid2X2Icon,
          iconClassName: "text-purple-400",
          name: t("static.home.toollist.inventoryManagement.title"),
          description: t(
            "static.home.toollist.inventoryManagement.description",
          ),
          badge: "hot",
        },
        {
          path: "/raid-score-calculator",
          icon: CalculatorIcon,
          iconClassName: "text-blue-500",
          name: t("static.home.toollist.raidScore.title"),
          description: t("static.home.toollist.raidScore.description"),
        },
        {
          path: "/student-exp-calculator",
          icon: ClipboardMinusIcon,
          iconClassName: "text-emerald-500",
          name: t("static.home.toollist.studentExp.title"),
          description: t("static.home.toollist.studentExp.description"),
        },
        {
          path: "/railroad-puzzle-solver",
          icon: TrainTrackIcon,
          iconClassName: "text-green-500",
          name: t("static.home.toollist.railroadPuzzleSolver.title"),
          description: t(
            "static.home.toollist.railroadPuzzleSolver.description",
          ),
        },
      ],
    },
    {
      id: "misc",
      title: t("common.header.nav.misc.title"),
      tools: [
        {
          path: "/rosters",
          icon: IdCardIcon,
          iconClassName: "text-teal-500",
          name: t("static.home.toollist.roster.title"),
          description: t("static.home.toollist.roster.description"),
        },
        {
          path: "/recruitment-tracker",
          icon: SquareText,
          iconClassName: "text-cyan-500",
          name: t("static.home.toollist.recruitment.title"),
          description: t("static.home.toollist.recruitment.description"),
        },
        {
          path: "/cafe-visit-tracker",
          icon: CoffeeIcon,
          iconClassName: "text-amber-600",
          name: t("static.home.toollist.cafeVisits.title"),
          description: t("static.home.toollist.cafeVisits.description"),
          badge: "new",
        },
        {
          path: "/cafe-planner",
          icon: ArmchairIcon,
          iconClassName: "text-rose-500",
          name: t("static.home.toollist.cafePlanner.title"),
          description: t("static.home.toollist.cafePlanner.description"),
          badge: "new",
        },
        {
          path: "/formation-display",
          icon: UsersIcon,
          iconClassName: "text-orange-500",
          name: t("static.home.toollist.formationDisplay.title"),
          description: t("static.home.toollist.formationDisplay.description"),
        },
        {
          path: "/title-generator",
          icon: RectangleEllipsisIcon,
          iconClassName: "text-[#8fc9ff]",
          name: t("static.home.toollist.titleGenerator.title"),
          description: t("static.home.toollist.titleGenerator.description"),
        },
        {
          path: "/scenario-image-generator",
          icon: BookOpenTextIcon,
          iconClassName: "text-violet-500",
          name: t("static.home.toollist.scenarioImageGenerator.title"),
          description: t(
            "static.home.toollist.scenarioImageGenerator.description",
          ),
        },
        {
          path: "/recollection-lobbies",
          icon: ImagePlayIcon,
          iconClassName: "text-rose-400",
          name: t("static.home.toollist.recollectionLobbies.title"),
          description: t(
            "static.home.toollist.recollectionLobbies.description",
          ),
          badge: "new",
        },
        {
          path: "/gacha-rate-stats",
          icon: DicesIcon,
          iconClassName: "text-blue-400",
          name: t("static.home.toollist.gachaRateStats.title"),
          description: t("static.home.toollist.gachaRateStats.description"),
        },
      ],
    },
    {
      id: "resources",
      title: t("common.header.nav.resouces.title"),
      tools: [
        {
          path: "/students",
          icon: GraduationCapIcon,
          iconClassName: "text-sky-600",
          name: t("static.home.toollist.students.title"),
          description: t("static.home.toollist.students.description"),
        },
        {
          path: "/missions",
          icon: MapIcon,
          iconClassName: "text-amber-600",
          name: t("static.home.toollist.missions.title"),
          description: t("static.home.toollist.missions.description"),
        },
        {
          path: "/global/roadmap",
          icon: CalendarRangeIcon,
          iconClassName: "text-emerald-400",
          name: t("static.home.toollist.glRoadmap.title"),
          description: t("static.home.toollist.glRoadmap.description"),
        },
        {
          path: "/global/banners",
          icon: GemIcon,
          iconClassName: "text-blue-300",
          name: t("static.home.toollist.glBanners.title"),
          description: t("static.home.toollist.glBanners.description"),
        },
        {
          path: "/birthdays",
          icon: CakeIcon,
          iconClassName: "text-pink-400",
          name: t("static.home.toollist.birthdays.title"),
          description: t("static.home.toollist.birthdays.description"),
        },
      ],
    },
    {
      id: "games",
      title: t("common.header.nav.games.title"),
      tools: [
        {
          path: "/games/flappy-peroro",
          icon: GamepadIcon,
          iconClassName: "text-yellow-500",
          name: t("common.header.nav.games.flappyPeroro"),
        },
      ],
    },
  ];

  const badgeText: ToolGroupSectionProps["badgeText"] = {
    new: t("common.new"),
    hot: t("common.hot"),
  };

  const [gameplay, misc, resources, games] = groups;

  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
      <ToolGroupSection group={gameplay} badgeText={badgeText} />
      <ToolGroupSection group={misc} badgeText={badgeText} />

      <div className="flex flex-col gap-8 md:col-span-2 md:grid md:grid-cols-2 lg:col-span-1 lg:flex">
        <ToolGroupSection group={resources} badgeText={badgeText} />
        <ToolGroupSection group={games} badgeText={badgeText} />
      </div>
    </div>
  );
}
