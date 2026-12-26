import type { ReactNode } from "react";

type RosterBottomBarProps = {
  children: ReactNode;
  actions: ReactNode;
};

export function RosterBottomBar({ children, actions }: RosterBottomBarProps) {
  return (
    <div className="bg-background animate-in fade-in slide-in-from-bottom-2 sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] duration-200 motion-reduce:animate-none">
      <div className="text-sm">{children}</div>
      <div className="ml-auto flex gap-2">{actions}</div>
    </div>
  );
}
