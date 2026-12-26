import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function ScenePlate({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "relative h-70 min-w-187 -skew-x-[10deg] cursor-pointer rounded-[--spacing(8)] bg-[#f0f3f6] px-36 text-[length:--spacing(38)] leading-none font-bold whitespace-nowrap text-[#2b435b] shadow-md transition-colors after:absolute after:-inset-x-1 after:-inset-y-20 outline-none hover:bg-white focus-visible:ring-[3px] focus-visible:ring-[#2b7fb8] active:bg-[#dbe4ec] disabled:cursor-default disabled:opacity-60 dark:focus-visible:ring-[#7accf9]",
        className,
      )}
      {...props}
    />
  );
}
