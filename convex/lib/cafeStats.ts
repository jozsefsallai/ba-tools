import { v } from "convex/values";

// Months are stored packed, since an account has one per month for as long as
// it's tracked and "All time" reads every one of them: a field name per
// student would make up most of a month's size.

export const STUDENT_COUNTS = 4;

export const FURNITURE_COUNTS = 3;

export const cafeMonthStats = v.object({
  cycles: v.number(),
  visits: v.number(),
  invites: v.number(),
  firstCycle: v.union(v.number(), v.null()),
  lastCycle: v.union(v.number(), v.null()),
  // The students who visited or were invited, and for each of them in turn:
  // visits, the last cycle they visited (0 for none), normal invites and
  // bonus invites
  studentIds: v.array(v.string()),
  studentCounts: v.array(v.number()),
  // For each student with interactive furniture out, and each number of copies:
  // the student, and in turn the copies, the cycles and the visits in them
  furnitureStudentIds: v.array(v.string()),
  furnitureCounts: v.array(v.number()),
});

export const cafeMonthTotals = v.object({
  month: v.number(),
  cycles: v.number(),
  visits: v.number(),
  invites: v.number(),
  firstCycle: v.union(v.number(), v.null()),
  lastCycle: v.union(v.number(), v.null()),
});
