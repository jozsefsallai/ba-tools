"use client";

import type { ReactNode } from "react";
import {
  TabBar,
  tabClassName,
  tabListClassName,
} from "@/components/common/tab-bar";
import { Link } from "@/i18n/navigation";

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

export function LinkTabs({ tabs, label, secondary = false }: LinkTabsProps) {
  return (
    <TabBar activeTab={tabs.find((tab) => tab.active)?.href}>
      <nav aria-label={label} className={tabListClassName(secondary)}>
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.active ? "page" : undefined}
            className={tabClassName(secondary)}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
    </TabBar>
  );
}
