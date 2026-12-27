import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getLocalizedStudentNames } from "@/app/[locale]/students/_lib/student-display";
import { MemorialLobbySection } from "@/app/[locale]/students/[id]/_components/memorial-lobby-section";
import { StudentBondStorySection } from "@/app/[locale]/students/[id]/_components/student-bond-story-section";
import { StudentBreadcrumbs } from "@/app/[locale]/students/[id]/_components/student-breadcrumbs";
import { StudentEngraveSection } from "@/app/[locale]/students/[id]/_components/student-engrave-section";
import {
  StudentHeader,
  StudentSpritePanel,
} from "@/app/[locale]/students/[id]/_components/student-hero";
import {
  StudentCombatSection,
  StudentGiftsSection,
  StudentProfileSection,
  StudentStatsSection,
} from "@/app/[locale]/students/[id]/_components/student-info-sections";
import { StudentSectionNav } from "@/app/[locale]/students/[id]/_components/student-section-nav";
import { StudentSkillsSection } from "@/app/[locale]/students/[id]/_components/student-skills-section";
import { StudentVariantsSection } from "@/app/[locale]/students/[id]/_components/student-variants-section";
import { StudentVoiceLinesSection } from "@/app/[locale]/students/[id]/_components/student-voice-lines-section";
import {
  getStudentDetail,
  getStudentRelatives,
  resolveStudent,
} from "@/app/[locale]/students/[id]/_lib/student-detail.server";
import type { StudentSectionKey } from "@/app/[locale]/students/[id]/_lib/student-sections";
import { permanentRedirect } from "@/i18n/navigation";
import { getStudentEngrave } from "@/lib/data/engrave.server";
import { getStudentSkills } from "@/lib/data/student-skills.server";
import { db } from "@/lib/db";
import { OG_DESIGN_VERSION } from "@/lib/og/registry";
import { localizedPath, sharingMetadata } from "@/lib/og-metadata.server";
import { buildStudentIconUrl } from "@/lib/url";

type PageParams = {
  id: string;
};

type StudentPageProps = {
  params: Promise<PageParams>;
};

export const revalidate = 86_400;

export async function generateStaticParams(): Promise<PageParams[]> {
  const students = await db.student.findMany({
    select: {
      id: true,
    },
  });

  return students.map((student) => ({
    id: student.id,
  }));
}

export async function generateMetadata({
  params,
}: StudentPageProps): Promise<Metadata> {
  const { id } = await params;

  const resolved = await resolveStudent(id);

  const student = resolved ? await getStudentDetail(resolved.id) : null;

  if (!student) {
    return {};
  }

  const locale = await getLocale();
  const t = await getTranslations();

  const { name } = getLocalizedStudentNames(student, locale);

  return sharingMetadata({
    title: t("common.sharing.title", {
      title: name,
      appName: t("common.appName"),
    }),
    description: t("tools.students.detail.metaDescription", {
      name,
    }),
    image: `${localizedPath(`/students/${student.id}/opengraph-image`, locale)}?v=${OG_DESIGN_VERSION}`,
    locale,
    alt: name,
  });
}

export default async function StudentPage({ params }: StudentPageProps) {
  const { id } = await params;

  const locale = await getLocale();
  const resolved = await resolveStudent(id);

  if (!resolved) {
    notFound();
  }

  if (!resolved.canonical) {
    permanentRedirect({
      href: `/students/${resolved.id}`,
      locale,
    });
  }

  const student = await getStudentDetail(resolved.id);

  if (!student) {
    notFound();
  }

  const { name } = getLocalizedStudentNames(student, locale);

  const [{ skills }, engrave] = await Promise.all([
    getStudentSkills(student.id, locale),
    getStudentEngrave(student.id),
  ]);

  const sections: StudentSectionKey[] = [
    "profile",
    "combat",
    "gifts",
    "stats",
    ...(skills.length > 0
      ? ([
          "skills",
        ] as const)
      : []),
    ...(engrave
      ? ([
          "engrave",
        ] as const)
      : []),
    ...(student.bondStories.length > 0
      ? ([
          "bondStory",
        ] as const)
      : []),
    "memorialLobby",
    "voiceLines",
    ...(getStudentRelatives(student).length > 0
      ? ([
          "variants",
        ] as const)
      : []),
  ];

  return (
    <StudentBreadcrumbs name={name} iconUrl={buildStudentIconUrl(student)}>
      <div className="group/student grid grid-cols-1 gap-6 lg:grid-cols-3 lg:has-data-sprites-collapsed:grid-cols-[auto_minmax(0,1fr)]">
        <aside className="lg:col-span-1">
          <StudentSpritePanel student={student} />
        </aside>

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2 lg:group-has-data-sprites-collapsed/student:col-span-1">
          <StudentHeader student={student} />
          <StudentSectionNav sections={sections} />
          <StudentProfileSection student={student} />

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <StudentCombatSection student={student} />
            <StudentGiftsSection student={student} />
          </div>

          <StudentStatsSection student={student} />

          <StudentSkillsSection
            studentId={student.id}
            attackType={student.attackType}
          />

          <StudentEngraveSection studentId={student.id} />

          <StudentBondStorySection stories={student.bondStories} />

          <MemorialLobbySection
            studentId={student.id}
            memorobiLevel={student.memorobiLevel}
          />

          <StudentVoiceLinesSection studentId={student.id} />

          <StudentVariantsSection student={student} />
        </div>
      </div>
    </StudentBreadcrumbs>
  );
}
