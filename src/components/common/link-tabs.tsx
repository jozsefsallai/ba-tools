"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const SCROLL_STEP = 0.75;

export type LinkTab = {
  href: string;
  label: ReactNode;
  active: boolean;
};

type LinkTabsProps = {
  tabs: LinkTab[];
  label?: string;
  secondary?: boolean;
};

type ScrollArrowProps = {
  side: "left" | "right";
  onClick: () => void;
};

function tabClassName(active: boolean, secondary: boolean) {
  if (secondary) {
    return cn(
      "rounded-md px-3 py-1.5",
      active
        ? "bg-accent text-accent-foreground"
        : "text-muted-foreground hover:text-foreground",
    );
  }

  return cn(
    "-mb-px border-b-2 px-3 py-2",
    active
      ? "border-primary text-foreground"
      : "border-transparent text-muted-foreground hover:text-foreground",
  );
}

function ScrollArrow({ side, onClick }: ScrollArrowProps) {
  const Icon = side === "left" ? ChevronLeftIcon : ChevronRightIcon;

  return (
    <button
      type="button"
      aria-hidden
      tabIndex={-1}
      onClick={onClick}
      className={cn(
        "absolute inset-y-0 flex w-8 items-center text-muted-foreground transition-colors hover:text-foreground",
        side === "left" ? "left-0 justify-start" : "right-0 justify-end",
      )}
    >
      <Icon className="size-4" />
    </button>
  );
}

export function LinkTabs({ tabs, label, secondary = false }: LinkTabsProps) {
  const [overflowsLeft, setOverflowsLeft] = useState(false);
  const [overflowsRight, setOverflowsRight] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);

  const activeHref = tabs.find((tab) => tab.active)?.href;

  // scrollIntoView would scroll the page too.
  useEffect(() => {
    const container = containerRef.current;

    const tab = container?.querySelector<HTMLElement>(
      `[data-tab="${activeHref}"]`,
    );

    if (container && tab) {
      container.scrollLeft =
        tab.offsetLeft - (container.clientWidth - tab.offsetWidth) / 2;
    }
  }, [
    activeHref,
  ]);

  useEffect(() => {
    const container = containerRef.current;
    const nav = navRef.current;

    if (!container || !nav) {
      return;
    }

    const observer = new ResizeObserver(updateOverflow);

    observer.observe(container);
    observer.observe(nav);

    return () => observer.disconnect();
  }, []);

  function updateOverflow() {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    const { scrollLeft, scrollWidth, clientWidth } = container;

    // scrollLeft can be fractional, so it may never reach the exact end.
    setOverflowsLeft(scrollLeft > 1);
    setOverflowsRight(scrollLeft + clientWidth < scrollWidth - 1);
  }

  function scrollTabs(direction: -1 | 1) {
    const container = containerRef.current;

    container?.scrollBy({
      left: direction * container.clientWidth * SCROLL_STEP,
      behavior: "smooth",
    });
  }

  return (
    <div className="relative min-w-0 max-w-full">
      <div
        ref={containerRef}
        onScroll={updateOverflow}
        className={cn(
          "relative scroll-px-12 overflow-x-auto overflow-y-hidden whitespace-nowrap [scrollbar-width:none]",
          overflowsLeft &&
            "mask-l-from-[calc(100%-3.5rem)] mask-l-to-[calc(100%-1.25rem)]",
          overflowsRight &&
            "mask-r-from-[calc(100%-3.5rem)] mask-r-to-[calc(100%-1.25rem)]",
        )}
      >
        <nav
          ref={navRef}
          aria-label={label}
          className={cn(
            "flex w-max min-w-full gap-1",
            !secondary && "border-b",
          )}
        >
          {tabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              data-tab={tab.href}
              aria-current={tab.active ? "page" : undefined}
              className={cn(
                "text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                tabClassName(tab.active, secondary),
              )}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      </div>

      {overflowsLeft && (
        <ScrollArrow side="left" onClick={() => scrollTabs(-1)} />
      )}

      {overflowsRight && (
        <ScrollArrow side="right" onClick={() => scrollTabs(1)} />
      )}
    </div>
  );
}
