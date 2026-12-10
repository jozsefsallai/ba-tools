import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";
import { PVP_STATS_REFRESH_INTERVAL_HOURS } from "./pvpStats";

const crons = cronJobs();

crons.interval(
  "refresh public PVP statistics",
  {
    hours: PVP_STATS_REFRESH_INTERVAL_HOURS,
  },
  internal.pvpStats.start,
);

export default crons;
