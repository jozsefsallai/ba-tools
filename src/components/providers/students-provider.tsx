"use client";

import { type Locale, useLocale } from "next-intl";
import { type PropsWithChildren, useEffect, useMemo, useState } from "react";
import { studentsContext } from "@/hooks/use-students";
import type { LayoutStudent } from "@/lib/data/layout-students";
import type { SkillCardVariantData } from "@/lib/skill-card";

function getStudentName(student: LayoutStudent, locale: Locale) {
  switch (locale) {
    case "en":
      return student.name;
    case "ja":
      return student.nameJP;
    default:
      return student.name;
  }
}

export function StudentsProvider({
  loadedStudents,
  skillCardVariants,
  children,
}: PropsWithChildren<{
  loadedStudents: LayoutStudent[];
  skillCardVariants: Record<string, SkillCardVariantData[]>;
}>) {
  const locale = useLocale();

  const [students, setStudents] = useState(loadedStudents);

  const studentMap = useMemo(() => {
    const map: Record<string, LayoutStudent> = {};

    for (const student of students) {
      map[student.id] = student;
    }

    return map;
  }, [
    students,
  ]);

  useEffect(() => {
    const newStudents = loadedStudents.slice().map((student) => ({
      ...student,
      name: getStudentName(student, locale),
    }));

    setStudents(newStudents);
  }, [
    locale,
  ]);

  return (
    <studentsContext.Provider
      value={{
        students,
        studentMap,
        skillCardVariants,
      }}
    >
      {children}
    </studentsContext.Provider>
  );
}
