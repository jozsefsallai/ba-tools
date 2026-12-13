import type { ReactNode } from "react";
import {
  type OgFeaturedStudent,
  OgStudentCard,
} from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_components/og-student-card";
import type { OgAssetUrls } from "@/lib/og-assets.server";

// Dark theme tokens from globals.css (oklch approximated for satori)
const COLORS = {
  background: "#2f3038",
  card: "#383942",
  foreground: "#f2f2f2",
  primary: "#8f4fae",
  primaryForeground: "#ffffff",
  secondary: "#43444f",
  secondaryForeground: "#f2f2f2",
  mutedForeground: "#b3b3b3",
  border: "#52525c",
};

const SIDE_COLUMN_WIDTH = 200;

export type FeaturedBorrowCategory = {
  label: string;
  students: OgFeaturedStudent[];
};

export type RosterOgImageProps = {
  name: string;
  introduction?: string;
  friendCode: string;
  serverName: string;
  accountLevel: number;
  repPortraitUrl?: string;
  featuredBorrowCategories: FeaturedBorrowCategory[];
  assets: OgAssetUrls;
};

type OgPillProps = {
  color: string;
  backgroundColor: string;
  border?: string;
  children: ReactNode;
};

function normalizeIntroduction(
  introduction?: string,
  maxLength = 150,
): string | undefined {
  if (!introduction) {
    return undefined;
  }

  const joinedLines = introduction.split("\n").join(" ").trim();

  if (joinedLines.length > maxLength) {
    return `${joinedLines.slice(0, maxLength - 3)}...`;
  }

  return joinedLines;
}

function OgPill({ color, backgroundColor, border, children }: OgPillProps) {
  return (
    <div
      tw="flex items-center justify-center text-center font-semibold rounded-3xl"
      style={{
        width: SIDE_COLUMN_WIDTH,
        fontSize: 26,
        paddingTop: 8,
        paddingBottom: 8,
        color,
        backgroundColor,
        ...(border && {
          border,
        }),
      }}
    >
      {children}
    </div>
  );
}

export function RosterOgImage({
  name,
  introduction,
  friendCode,
  serverName,
  accountLevel,
  repPortraitUrl,
  featuredBorrowCategories,
  assets,
}: RosterOgImageProps) {
  const normalizedIntroduction = normalizeIntroduction(introduction);

  return (
    <div
      tw="flex w-full h-full items-center justify-center px-8 py-5"
      style={{
        backgroundColor: COLORS.background,
        fontFamily: "Noto Sans",
      }}
    >
      <div tw="flex items-start w-full">
        <div
          tw="flex flex-col shrink-0"
          style={{
            width: SIDE_COLUMN_WIDTH,
            gap: 12,
          }}
        >
          {repPortraitUrl ? (
            <img
              src={repPortraitUrl}
              alt=""
              tw="flex shrink-0"
              style={{
                width: SIDE_COLUMN_WIDTH,
                height: 260,
                objectFit: "cover",
                objectPosition: "top",
              }}
            />
          ) : (
            <div
              tw="flex shrink-0 items-center justify-center rounded-lg"
              style={{
                width: SIDE_COLUMN_WIDTH,
                height: 260,
                backgroundColor: COLORS.card,
                border: `1px solid ${COLORS.border}`,
              }}
            >
              <div
                tw="flex text-6xl"
                style={{
                  color: COLORS.mutedForeground,
                }}
              >
                ?
              </div>
            </div>
          )}

          <div
            tw="flex flex-col"
            style={{
              gap: 8,
            }}
          >
            <OgPill
              color={COLORS.primaryForeground}
              backgroundColor={COLORS.primary}
            >
              {friendCode.slice(0, 8)}
            </OgPill>

            <OgPill
              color={COLORS.secondaryForeground}
              backgroundColor={COLORS.secondary}
            >
              {serverName}
            </OgPill>

            <OgPill
              color={COLORS.foreground}
              backgroundColor="transparent"
              border={`1px solid ${COLORS.border}`}
            >
              Lv.{accountLevel}
            </OgPill>
          </div>
        </div>

        <div tw="flex flex-col flex-1 ml-10">
          <div
            tw="flex"
            style={{
              fontFamily: "Nexon Football Gothic",
              fontSize: 56,
              fontWeight: 700,
              transform: "skewX(-12deg)",
              color: COLORS.foreground,
              lineHeight: 1.1,
              marginBottom: 6,
            }}
          >
            {name}
          </div>

          {normalizedIntroduction && (
            <div
              tw="flex"
              style={{
                fontSize: 24,
                color: COLORS.mutedForeground,
                lineHeight: 1.25,
                marginBottom: 16,
              }}
            >
              {normalizedIntroduction}
            </div>
          )}

          {featuredBorrowCategories.length > 0 && (
            <div
              tw="flex flex-wrap"
              style={{
                marginTop: 24,
                gap: 8,
              }}
            >
              {featuredBorrowCategories.map((category) => (
                <div
                  key={category.label}
                  tw="flex flex-col"
                  style={{
                    width: 440,
                    gap: 6,
                    padding: 14,
                    paddingLeft: 20,
                    borderRadius: 10,
                    backgroundColor: COLORS.card,
                    border: `1px solid ${COLORS.border}`,
                  }}
                >
                  <div
                    tw="flex"
                    style={{
                      fontSize: 22,
                      fontWeight: 700,
                      color: COLORS.foreground,
                      lineHeight: 1.25,
                      marginBottom: 6,
                    }}
                  >
                    {category.label}
                  </div>

                  <div
                    tw="flex"
                    style={{
                      gap: 2,
                    }}
                  >
                    {category.students.map((student) => (
                      <OgStudentCard
                        key={student.iconUrl}
                        student={student}
                        assets={assets}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
