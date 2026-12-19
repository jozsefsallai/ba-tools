import { useTranslations } from "next-intl";
import type { PropsWithChildren } from "react";
import {
  STUDENT_SECTIONS,
  type StudentSectionKey,
} from "@/app/[locale]/students/[id]/_lib/student-sections";
import { cn } from "@/lib/utils";

type DetailSectionProps = PropsWithChildren<{
  section: StudentSectionKey;
  className?: string;
}>;

export function DetailSection({
  section,
  className,
  children,
}: DetailSectionProps) {
  const t = useTranslations();

  const { id, icon: Icon } = STUDENT_SECTIONS[section];

  return (
    <section
      id={id}
      className={cn("bg-card scroll-mt-28 rounded-xl border p-4", className)}
    >
      <div className="mb-4 flex items-center gap-2">
        <Icon className="text-sky-500 size-4" />
        <h2 className="font-semibold">
          {t(`tools.students.detail.sections.${section}`)}
        </h2>
      </div>

      {children}
    </section>
  );
}

export function DetailField({
  label,
  className,
  children,
}: PropsWithChildren<{
  label: string;
  className?: string;
}>) {
  return (
    <div className={cn("flex flex-col gap-0.5", className)}>
      <dt className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
        {label}
      </dt>

      <dd className="text-sm">{children}</dd>
    </div>
  );
}
