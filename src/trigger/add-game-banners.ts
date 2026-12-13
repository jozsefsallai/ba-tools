import { logger, type Task, task } from "@trigger.dev/sdk";
import { ARONABOT_BANNER_SYNC_DEBOUNCE } from "../lib/aronabot/banner-sync";
import { db } from "../lib/db";
import type { Student } from "../lib/db/client";
import { syncAronaBotBannersTask } from "./aronabot-sync-banners";
import { type AddGameBannersPayload, addGameBannersPayload } from "./schemas";

export const addGameBannersTask: Task<
  "add-game-banners",
  AddGameBannersPayload,
  void
> = task({
  id: "add-game-banners",
  run: async (payload: AddGameBannersPayload) => {
    const parsed = addGameBannersPayload.safeParse(payload);

    if (!parsed.success) {
      logger.error("Invalid payload for addGameBannersTask", {
        error: parsed.error,
      });

      return;
    }

    const students = await db.student.findMany();

    for (const banner of parsed.data.banners) {
      const [startYear, startMonth, startDay] = banner.start;
      const [endYear, endMonth, endDay] = banner.end;

      const startDate = new Date(
        Date.UTC(startYear, startMonth - 1, startDay, 2, 0, 0),
      );

      const endDate = new Date(
        Date.UTC(endYear, endMonth - 1, endDay, 1, 59, 59),
      );

      const studentsToAdd: Student[] = [];

      for (const studentId of banner.students) {
        const student = students.find((s) => s.id === studentId);

        if (student) {
          studentsToAdd.push(student);
        } else {
          console.warn(`Student not found: ${studentId}`);
        }
      }

      if (studentsToAdd.length === 0) {
        logger.warn(
          `No students found for banner ${startDate.toISOString()} to ${endDate.toISOString()}`,
        );

        continue;
      }

      await db.gameBanner.create({
        data: {
          name: banner.name,
          startDate,
          endDate,
          pickupStudents: {
            connect: studentsToAdd.map((s) => ({
              id: s.id,
            })),
          },
          freePulls: banner.freePulls,
          isSelectablePickup: banner.isSelectablePickup,
        },
      });

      const studentNames = studentsToAdd.map((s) => s.name).join(", ");

      logger.info(
        `Created game banner from ${startDate.toISOString()} to ${endDate.toISOString()} for students: ${studentNames}`,
      );
    }

    await syncAronaBotBannersTask.trigger(
      {
        source: "banners-changed",
      },
      {
        debounce: ARONABOT_BANNER_SYNC_DEBOUNCE,
      },
    );
  },
});
