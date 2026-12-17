"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const SCROLL_STEP = 0.75;

const ACTIVE_TAB_SELECTOR = "[aria-current=page], [data-state=active]";

type TabBarProps = {
  activeTab?: string;
  children: ReactNode;
};

type ScrollArrowProps = {
  side: "left" | "right";
  onClick: () => void;
};

export function tabListClassName(secondary = false) {
  return cn("flex w-max min-w-full gap-1", !secondary && "border-b");
}

export function tabClassName(secondary = false) {
  return cn(
    "px-3 text-sm font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
    secondary
      ? "rounded-md py-1.5 aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground data-[state=active]:bg-accent data-[state=active]:text-accent-foreground"
      : "-mb-px border-b-2 border-transparent py-2 aria-[current=page]:border-primary aria-[current=page]:text-foreground data-[state=active]:border-primary data-[state=active]:text-foreground",
  );
}

// scrollIntoView would scroll the page too.
export function centerTab(tab: HTMLElement, behavior?: ScrollBehavior) {
  const container = tab.closest("[data-tab-bar]");

  container?.scrollTo({
    left: tab.offsetLeft - (container.clientWidth - tab.offsetWidth) / 2,
    behavior,
  });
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

export function TabBar({ activeTab, children }: TabBarProps) {
  const [overflowsLeft, setOverflowsLeft] = useState(false);
  const [overflowsRight, setOverflowsRight] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tab =
      containerRef.current?.querySelector<HTMLElement>(ACTIVE_TAB_SELECTOR);

    if (tab) {
      centerTab(tab);
    }
  }, [
    activeTab,
  ]);

  useEffect(() => {
    const container = containerRef.current;
    const content = contentRef.current;

    if (!container || !content) {
      return;
    }

    const observer = new ResizeObserver(updateOverflow);

    observer.observe(container);
    observer.observe(content);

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
        data-tab-bar
        onScroll={updateOverflow}
        className={cn(
          "relative scroll-px-12 overflow-x-auto overflow-y-hidden whitespace-nowrap [scrollbar-width:none]",
          overflowsLeft &&
            "mask-l-from-[calc(100%-3.5rem)] mask-l-to-[calc(100%-1.25rem)]",
          overflowsRight &&
            "mask-r-from-[calc(100%-3.5rem)] mask-r-to-[calc(100%-1.25rem)]",
        )}
      >
        <div ref={contentRef} className="w-max min-w-full">
          {children}
        </div>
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
