import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { cache } from "react";
import { RecollectionLobbyBrowser } from "@/app/[locale]/recollection-lobbies/_components/recollection-lobby-browser";
import { getLocalizedStudentNames } from "@/app/[locale]/students/_lib/student-display";
import { db } from "@/lib/db";
import {
  LOBBY_STILL_MANIFEST_KEY,
  type LobbyStillManifest,
  lobbyStillKey,
} from "@/lib/memorial-lobby/still-manifest";
import { getCardMetadata, sharingMetadata } from "@/lib/og-metadata.server";
import { buildCDNUrl } from "@/lib/url";

const STILL_MANIFEST_REVALIDATE_SECONDS = 3600;

type RecollectionLobbiesPageProps = {
  params: Promise<{
    student?: string[];
  }>;
};

export const revalidate = 3600;

async function getStillHash(studentId: string) {
  try {
    const res = await fetch(buildCDNUrl(LOBBY_STILL_MANIFEST_KEY), {
      next: {
        revalidate: STILL_MANIFEST_REVALIDATE_SECONDS,
      },
    });

    if (!res.ok) {
      return null;
    }

    const manifest: LobbyStillManifest = await res.json();

    return manifest.stills[studentId] ?? null;
  } catch {
    return null;
  }
}

const getStudentWithLobby = cache(async (studentId: string) => {
  return await db.student.findFirst({
    where: {
      id: studentId,
      memorobiLevel: {
        gt: 0,
      },
    },
    select: {
      id: true,
      name: true,
      nameJP: true,
      firstName: true,
      firstNameJP: true,
      lastName: true,
      lastNameJP: true,
    },
  });
});

async function resolvePickedStudent(
  params: RecollectionLobbiesPageProps["params"],
) {
  const { student: segments = [] } = await params;

  if (segments.length === 0) {
    return null;
  }

  if (segments.length > 1) {
    return undefined;
  }

  return (await getStudentWithLobby(segments[0])) ?? undefined;
}

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: RecollectionLobbiesPageProps): Promise<Metadata> {
  const locale = await getLocale();
  const student = await resolvePickedStudent(params);

  const hash = student && (await getStillHash(student.id));

  if (!student || !hash) {
    return getCardMetadata("recollection-lobbies", locale);
  }

  const t = await getTranslations();
  const { name } = getLocalizedStudentNames(student, locale);

  const title = t("tools.recollectionLobbies.studentTitle", {
    name,
  });

  return sharingMetadata({
    title: t("common.sharing.title", {
      title,
      appName: t("common.appName"),
    }),
    description: t("static.home.toollist.recollectionLobbies.description"),
    image: `${buildCDNUrl(lobbyStillKey(student.id))}?v=${hash.slice(0, 8)}`,
    locale,
    alt: title,
  });
}

export default async function RecollectionLobbiesPage({
  params,
}: RecollectionLobbiesPageProps) {
  const t = await getTranslations();
  const picked = await resolvePickedStudent(params);

  if (picked === undefined) {
    notFound();
  }

  const students = await db.student.findMany({
    where: {
      memorobiLevel: {
        gt: 0,
      },
    },
    select: {
      id: true,
      memorobiLevel: true,
    },
  });

  const unlockRanks = Object.fromEntries(
    students.map((student) => [
      student.id,
      student.memorobiLevel,
    ]),
  );

  return (
    <div className="flex flex-col gap-6 lg:min-h-0 lg:flex-1">
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-bold">
          {t("tools.recollectionLobbies.title")}
        </h1>

        <p className="text-muted-foreground max-w-prose text-sm">
          {t("tools.recollectionLobbies.description")}
        </p>
      </div>

      <RecollectionLobbyBrowser unlockRanks={unlockRanks} />
    </div>
  );
}
