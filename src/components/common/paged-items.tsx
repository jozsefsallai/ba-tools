import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";

const MIN_PAGES_FOR_ENDS = 4;

type PagedItemsProps<Item> = {
  items: Item[];
  pageSize: number;
  children: (visible: Item[]) => ReactNode;
};

type PageButtonProps = {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
};

function PageButton({ label, children, ...props }: PageButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      aria-label={label}
      title={label}
      {...props}
    >
      {children}
    </Button>
  );
}

/** Needs a `key` of the sorting and filters, to go back to page 1 with them. */
export function PagedItems<Item>({
  items,
  pageSize,
  children,
}: PagedItemsProps<Item>) {
  const t = useTranslations();

  const [page, setPage] = useState(0);

  const lastPage = Math.max(Math.ceil(items.length / pageSize) - 1, 0);
  const current = Math.min(page, lastPage);

  const start = current * pageSize;
  const visible = items.slice(start, start + pageSize);
  const hasEnds = lastPage + 1 >= MIN_PAGES_FOR_ENDS;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {children(visible)}

      {lastPage > 0 && (
        <div className="flex items-center justify-end gap-3">
          <span
            aria-live="polite"
            className="text-sm text-muted-foreground tabular-nums"
          >
            {t("common.pages.range", {
              from: start + 1,
              to: start + visible.length,
              total: items.length,
            })}
          </span>

          <div className="flex gap-1">
            {hasEnds && (
              <PageButton
                label={t("common.pages.first")}
                disabled={current === 0}
                onClick={() => setPage(0)}
              >
                <ChevronsLeftIcon />
              </PageButton>
            )}

            <PageButton
              label={t("common.pages.previous")}
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
            >
              <ChevronLeftIcon />
            </PageButton>

            <PageButton
              label={t("common.pages.next")}
              disabled={current === lastPage}
              onClick={() => setPage(current + 1)}
            >
              <ChevronRightIcon />
            </PageButton>

            {hasEnds && (
              <PageButton
                label={t("common.pages.last")}
                disabled={current === lastPage}
                onClick={() => setPage(lastPage)}
              >
                <ChevronsRightIcon />
              </PageButton>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
