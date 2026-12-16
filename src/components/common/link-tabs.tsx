"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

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

export function LinkTabs({ tabs, label, secondary = false }: LinkTabsProps) {
  const containerRef = useRef<HTMLDivElement>(null);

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

  return (
    <div
      ref={containerRef}
      className="relative max-w-full overflow-x-auto overflow-y-hidden whitespace-nowrap"
    >
      <nav
        aria-label={label}
        className={cn("flex w-max min-w-full gap-1", !secondary && "border-b")}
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
  );
}
