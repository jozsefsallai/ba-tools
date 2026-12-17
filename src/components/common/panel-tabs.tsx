"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import type { ReactNode } from "react";
import {
  centerTab,
  TabBar,
  tabClassName,
  tabListClassName,
} from "@/components/common/tab-bar";
import { cn } from "@/lib/utils";

type PanelTabListProps = {
  label?: string;
  centered?: boolean;
  children: ReactNode;
};

type PanelTabProps = {
  value: string;
  children: ReactNode;
};

export function PanelTabList({
  label,
  centered = false,
  children,
}: PanelTabListProps) {
  return (
    <TabBar>
      <TabsPrimitive.List
        aria-label={label}
        className={cn(tabListClassName(), centered && "justify-center")}
      >
        {children}
      </TabsPrimitive.List>
    </TabBar>
  );
}

export function PanelTab({ value, children }: PanelTabProps) {
  return (
    <TabsPrimitive.Trigger
      value={value}
      onClick={(event) => centerTab(event.currentTarget, "smooth")}
      className={cn(tabClassName(), "flex items-center gap-1.5")}
    >
      {children}
    </TabsPrimitive.Trigger>
  );
}
