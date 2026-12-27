"use client";

import {
  SignInButton,
  UNSAFE_PortalProvider,
  UserButton,
  useUser,
} from "@clerk/nextjs";
import { Authenticated, Unauthenticated, useQuery } from "convex/react";
import type { LucideIcon } from "lucide-react";
import {
  ArmchairIcon,
  BookOpenTextIcon,
  CakeIcon,
  CalculatorIcon,
  CalendarCogIcon,
  CalendarRangeIcon,
  ChartNoAxesGanttIcon,
  ClipboardMinusIcon,
  CoffeeIcon,
  CogIcon,
  DicesIcon,
  EllipsisIcon,
  GamepadIcon,
  GemIcon,
  GraduationCapIcon,
  Grid2x2Icon,
  HeartIcon,
  IdCardIcon,
  ImagePlayIcon,
  ListOrderedIcon,
  LogIn,
  MapIcon,
  MessageCircleHeartIcon,
  RectangleEllipsisIcon,
  RefreshCwIcon,
  ScanLineIcon,
  ShieldIcon,
  SquareText,
  SwordsIcon,
  TrainTrackIcon,
  UsersIcon,
} from "lucide-react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef } from "react";
import plana from "@/assets/plana-logo.png";
import { UserPreferences } from "@/components/common/user-preferences";
import { SidebarFeedbackButton } from "@/components/feedback/feedback-button";
import { LocaleToggle } from "@/components/locale-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { getPathname, Link, usePathname } from "@/i18n/navigation";
import type { Translate } from "@/i18n/types";
import { canAccessPlanaAi } from "@/lib/ai/plana-access";
import { canManageContent } from "@/lib/auth/roles";
import { api } from "~convex/api";

type RecentItemType = "timeline" | "formation";

type NavLink = {
  href: string;
  text: string;
  icon: LucideIcon;
  isRoute?: boolean;
  recentItems?: {
    type: RecentItemType;
    viewAllHref: string;
  };
};

type NavigationGroup = {
  id: string;
  name: string;
  links: NavLink[];
};

type NavigationAccess = {
  canShowPlanaAi: boolean;
  canShowContentManagementItems: boolean;
};

type RecentItemListProps = {
  items:
    | {
        _id: string;
        name?: string;
      }[]
    | undefined;
  editorHref: string;
  untitledLabel: string;
  viewAllHref: string;
};

type RecentItemsProps = Pick<RecentItemListProps, "editorHref" | "viewAllHref">;

function useCloseMobileSidebar() {
  const { isMobile, setOpenMobile } = useSidebar();

  return useCallback(() => {
    if (isMobile) {
      setOpenMobile(false);
    }
  }, [
    isMobile,
    setOpenMobile,
  ]);
}

function RecentItemList({
  items,
  editorHref,
  untitledLabel,
  viewAllHref,
}: RecentItemListProps) {
  const t = useTranslations();

  const closeMobileSidebar = useCloseMobileSidebar();

  const recent = items?.slice(0, 5);

  if (!recent || recent.length === 0) {
    return null;
  }

  return (
    <>
      {recent.map((item) => (
        <SidebarMenuSubItem key={item._id}>
          <SidebarMenuSubButton asChild size="sm">
            <Link
              href={`${editorHref}?id=${item._id}`}
              onClick={closeMobileSidebar}
            >
              <span
                className={
                  item.name
                    ? "truncate"
                    : "truncate italic text-muted-foreground"
                }
              >
                {item.name || untitledLabel}
              </span>
            </Link>
          </SidebarMenuSubButton>
        </SidebarMenuSubItem>
      ))}

      <SidebarMenuSubItem>
        <SidebarMenuSubButton asChild size="sm">
          <Link
            href={viewAllHref}
            onClick={closeMobileSidebar}
            className="text-muted-foreground"
          >
            <EllipsisIcon className="size-3" />
            <span>{t("common.viewAll")}</span>
          </Link>
        </SidebarMenuSubButton>
      </SidebarMenuSubItem>
    </>
  );
}

function RecentTimelines({ editorHref, viewAllHref }: RecentItemsProps) {
  const t = useTranslations();

  const timelines = useQuery(api.timeline.getOwn, {});

  return (
    <RecentItemList
      items={timelines}
      editorHref={editorHref}
      untitledLabel={t("common.untitledTimeline")}
      viewAllHref={viewAllHref}
    />
  );
}

function RecentFormations({ editorHref, viewAllHref }: RecentItemsProps) {
  const t = useTranslations();

  const formations = useQuery(api.formation.getOwn, {});

  return (
    <RecentItemList
      items={formations}
      editorHref={editorHref}
      untitledLabel={t("common.untitledFormation")}
      viewAllHref={viewAllHref}
    />
  );
}

function RecentItems({
  type,
  ...props
}: RecentItemsProps & {
  type: RecentItemType;
}) {
  if (type === "timeline") {
    return <RecentTimelines {...props} />;
  }

  return <RecentFormations {...props} />;
}

function NavItem({ link, isActive }: { link: NavLink; isActive: boolean }) {
  const closeMobileSidebar = useCloseMobileSidebar();

  const recentItems = isActive ? link.recentItems : undefined;

  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={isActive} tooltip={link.text}>
        {link.isRoute ? (
          <a href={link.href}>
            <link.icon />
            <span>{link.text}</span>
          </a>
        ) : (
          <Link href={link.href} onClick={closeMobileSidebar}>
            <link.icon />
            <span>{link.text}</span>
          </Link>
        )}
      </SidebarMenuButton>

      {recentItems && (
        <Authenticated>
          <SidebarMenuSub>
            <RecentItems
              type={recentItems.type}
              editorHref={link.href}
              viewAllHref={recentItems.viewAllHref}
            />
          </SidebarMenuSub>
        </Authenticated>
      )}
    </SidebarMenuItem>
  );
}

function getNavigationGroups(t: Translate, access: NavigationAccess) {
  const gameplayTools: NavLink[] = [
    {
      href: "/bond",
      text: t("common.header.nav.gameplay.bond"),
      icon: HeartIcon,
    },
    {
      href: "/timeline-visualizer",
      text: t("common.header.nav.gameplay.timelineVisualizer"),
      icon: ListOrderedIcon,
      recentItems: {
        type: "timeline",
        viewAllHref: "/user/timelines",
      },
    },
    {
      href: "/inventory-management",
      text: t("common.header.nav.gameplay.inventoryManagement"),
      icon: Grid2x2Icon,
    },
    {
      href: "/railroad-puzzle-solver",
      text: t("common.header.nav.gameplay.railroadPuzzleSolver"),
      icon: TrainTrackIcon,
    },
    {
      href: "/raid-score-calculator",
      text: t("common.header.nav.gameplay.raidScore"),
      icon: CalculatorIcon,
    },
    {
      href: "/student-exp-calculator",
      text: t("common.header.nav.gameplay.studentExp"),
      icon: ClipboardMinusIcon,
    },
    {
      href: "/inventory-scanner",
      text: t("common.header.nav.gameplay.inventoryScanner"),
      icon: ScanLineIcon,
    },
    {
      href: "/pvp",
      text: t("common.header.nav.gameplay.pvp"),
      icon: SwordsIcon,
    },
  ];

  const miscTools: NavLink[] = [
    {
      href: "/formation-display",
      text: t("common.header.nav.misc.formationDisplay"),
      icon: UsersIcon,
      recentItems: {
        type: "formation",
        viewAllHref: "/user/formations",
      },
    },
    {
      href: "/rosters",
      text: t("common.header.nav.misc.roster"),
      icon: IdCardIcon,
    },
    {
      href: "/recruitment-tracker",
      text: t("common.header.nav.misc.recruitment"),
      icon: SquareText,
    },
    {
      href: "/cafe-visit-tracker",
      text: t("common.header.nav.misc.cafeVisits"),
      icon: CoffeeIcon,
    },
    {
      href: "/cafe-planner",
      text: t("common.header.nav.misc.cafePlanner"),
      icon: ArmchairIcon,
    },
    {
      href: "/title-generator",
      text: t("common.header.nav.misc.titleGenerator"),
      icon: RectangleEllipsisIcon,
    },
    {
      href: "/gacha-rate-stats",
      text: t("common.header.nav.misc.gachaRateStats"),
      icon: DicesIcon,
    },
    {
      href: "/scenario-image-generator",
      text: t("common.header.nav.misc.scenarioImageGenerator"),
      icon: BookOpenTextIcon,
    },
    {
      href: "/recollection-lobbies",
      text: t("common.header.nav.misc.recollectionLobbies"),
      icon: ImagePlayIcon,
    },
    ...(access.canShowPlanaAi
      ? [
          {
            href: "/plana-ai",
            text: t("common.header.nav.misc.planaAi"),
            icon: MessageCircleHeartIcon,
          },
        ]
      : []),
  ];

  const resources: NavLink[] = [
    {
      href: "/students",
      text: t("common.header.nav.resouces.students"),
      icon: GraduationCapIcon,
    },
    {
      href: "/missions",
      text: t("common.header.nav.resouces.missions"),
      icon: MapIcon,
    },
    {
      href: "/global/banners",
      text: t("common.header.nav.resouces.glBanners"),
      icon: GemIcon,
    },
    {
      href: "/global/roadmap",
      text: t("common.header.nav.resouces.glRoadmap"),
      icon: CalendarRangeIcon,
    },
    {
      href: "/birthdays",
      text: t("common.header.nav.resouces.birthdays"),
      icon: CakeIcon,
    },
  ];

  const games: NavLink[] = [
    {
      href: "/games/flappy-peroro",
      text: t("common.header.nav.games.flappyPeroro"),
      icon: GamepadIcon,
    },
  ];

  const contentManagement: NavLink[] = access.canShowContentManagementItems
    ? [
        {
          href: "/admin/banners",
          text: t("common.header.nav.admin.banners"),
          icon: ShieldIcon,
        },
        {
          href: "/admin/roadmap",
          text: t("common.header.nav.admin.roadmap"),
          icon: CalendarCogIcon,
        },
        {
          href: "/api/admin/revalidate-game-data",
          text: t("common.header.nav.admin.invalidateDbCache"),
          icon: RefreshCwIcon,
          isRoute: true,
        },
      ]
    : [];

  const navigationGroups: NavigationGroup[] = [
    {
      id: "gameplay-tools",
      name: t("common.header.nav.gameplay.title"),
      links: gameplayTools,
    },
    {
      id: "misc-tools",
      name: t("common.header.nav.misc.title"),
      links: miscTools,
    },
    {
      id: "resources",
      name: t("common.header.nav.resouces.title"),
      links: resources,
    },
    {
      id: "games",
      name: t("common.header.nav.games.title"),
      links: games,
    },
    ...(access.canShowContentManagementItems
      ? [
          {
            id: "admin",
            name: t("common.header.nav.admin.title"),
            links: contentManagement,
          },
        ]
      : []),
  ];

  return navigationGroups;
}

function findActiveHref(groups: NavigationGroup[], pathname: string) {
  return groups
    .flatMap((group) => group.links)
    .filter(
      (link) => pathname === link.href || pathname.startsWith(`${link.href}/`),
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

export function AppSidebar() {
  const t = useTranslations();

  const locale = useLocale();

  const pathname = usePathname();

  const { user } = useUser();

  const { isMobile, setOpenMobile } = useSidebar();

  const closeMobileSidebar = useCloseMobileSidebar();

  const userButtonContainerRef = useRef<HTMLDivElement>(null);

  // Links in the user menu are rendered by Clerk, so we can't attach click
  // handlers to them. Close the mobile sidebar whenever the route changes.
  const previousPathnameRef = useRef(pathname);

  useEffect(() => {
    if (previousPathnameRef.current !== pathname) {
      previousPathnameRef.current = pathname;
      setOpenMobile(false);
    }
  }, [
    pathname,
    setOpenMobile,
  ]);

  // On mobile, the sidebar is a modal sheet that blocks pointer events outside
  // of itself, so Clerk's popovers must be portaled into the sheet in order to
  // be interactive.
  const getUserButtonPortalContainer = useCallback(() => {
    if (!isMobile) {
      return null;
    }

    return (
      userButtonContainerRef.current?.closest<HTMLElement>(
        '[data-mobile="true"]',
      ) ?? null
    );
  }, [
    isMobile,
  ]);

  const navigationGroups = getNavigationGroups(t, {
    canShowPlanaAi: canAccessPlanaAi(user),
    canShowContentManagementItems: canManageContent(user),
  });

  const activeNavigationHref = findActiveHref(navigationGroups, pathname);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/" onClick={closeMobileSidebar}>
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg">
                  <Image src={plana} alt="Plana" width={32} height={32} />
                </div>

                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-bold">
                    {t("common.appName")}
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {navigationGroups.map((group) => (
          <SidebarGroup key={group.id}>
            <SidebarGroupLabel>{group.name}</SidebarGroupLabel>

            <SidebarGroupContent>
              <SidebarMenu>
                {group.links.map((link) => (
                  <NavItem
                    key={link.href}
                    link={link}
                    isActive={activeNavigationHref === link.href}
                  />
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="gap-2">
        <SidebarFeedbackButton />

        <div className="flex items-center justify-center gap-2 group-data-[collapsible=icon]:flex-col">
          <LocaleToggle />
          <ThemeToggle />

          <Authenticated>
            <div
              ref={userButtonContainerRef}
              className="contents"
              data-kikoe-ignore
            >
              <UNSAFE_PortalProvider
                getContainer={getUserButtonPortalContainer}
              >
                <UserButton>
                  <UserButton.MenuItems>
                    <UserButton.Link
                      href={getPathname({
                        href: "/user/game-accounts",
                        locale,
                      })}
                      label={t("common.gameAccounts.title")}
                      labelIcon={<IdCardIcon className="size-4" />}
                    />

                    <UserButton.Link
                      href={getPathname({
                        href: "/user/formations",
                        locale,
                      })}
                      label="My formations"
                      labelIcon={<UsersIcon className="size-4" />}
                    />

                    <UserButton.Link
                      href={getPathname({
                        href: "/user/timelines",
                        locale,
                      })}
                      label="My timelines"
                      labelIcon={<ChartNoAxesGanttIcon className="size-4" />}
                    />
                  </UserButton.MenuItems>

                  <UserButton.UserProfilePage
                    label="Preferences"
                    url="preferences"
                    labelIcon={<CogIcon className="size-4" />}
                  >
                    <UserPreferences />
                  </UserButton.UserProfilePage>
                </UserButton>
              </UNSAFE_PortalProvider>
            </div>
          </Authenticated>
        </div>

        <Unauthenticated>
          <SignInButton mode="modal" oauthFlow="popup">
            <Button className="w-full group-data-[collapsible=icon]:size-9 group-data-[collapsible=icon]:px-0">
              <LogIn className="h-[1.2rem] w-[1.2rem]" />

              <span className="group-data-[collapsible=icon]:sr-only">
                {t("common.signIn")}
              </span>
            </Button>
          </SignInButton>
        </Unauthenticated>
      </SidebarFooter>
    </Sidebar>
  );
}
