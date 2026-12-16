type ChartTooltipRowProps = {
  color?: string;
  label: string;
  value: string;
};

export function ChartTooltipRow({ color, label, value }: ChartTooltipRowProps) {
  return (
    <div className="flex w-full items-center justify-between gap-4">
      <span className="flex items-center gap-2 text-muted-foreground">
        {color && (
          <span
            className="size-2.5 rounded-[2px]"
            style={{
              backgroundColor: color,
            }}
          />
        )}

        {label}
      </span>

      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}
