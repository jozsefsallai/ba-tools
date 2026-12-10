import { createContext, useContext } from "react";
import type { LayoutStudent } from "@/lib/data/layout-students";
import type { SkillCardVariantData } from "@/lib/skill-card";

export type StudentsContext = {
  students: LayoutStudent[];
  studentMap: Record<string, LayoutStudent>;
  skillCardVariants: Record<string, SkillCardVariantData[]>;
};

export const studentsContext = createContext<StudentsContext>({
  students: [],
  studentMap: {},
  skillCardVariants: {},
});

export function useStudents() {
  const context = useContext(studentsContext);
  return context;
}

const NO_VARIANTS: SkillCardVariantData[] = [];

export function useSkillCardVariants(studentId: string | undefined) {
  const { skillCardVariants } = useContext(studentsContext);
  return (studentId && skillCardVariants[studentId]) || NO_VARIANTS;
}
