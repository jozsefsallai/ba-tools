import type {
  SeparatorItem,
  TextItem,
} from "@/app/[locale]/timeline-visualizer/_components/timeline-preview";
import type { RaidInfo } from "@/lib/raid-info";
import { Storage } from "@/lib/storage";
import type { TimelineFormationData } from "@/lib/timeline-formation";

export const DEFAULT_EXPORT_WITH_TRANSPARENT_BACKGROUND = true;
export const DEFAULT_EXPORT_BACKGROUND_COLOR = "#000000";
export const DEFAULT_EXPORT_BACKGROUND_OPACITY = 100;

type RawBaseItem = {
  type: "student" | "separator" | "text";
};

type RawTimelineStudentItem = RawBaseItem & {
  type: "student";
  studentId: string;
  targetId?: string;
  extraTargetIds?: string[];
  trigger?: string;
  copy?: boolean;
  variantId?: string;
  notes?: string;
  highlightColor?: string;
};

export type TimelineStorageData = {
  name?: string;
  description?: string;
  items: Array<
    RawTimelineStudentItem | Omit<SeparatorItem, "id"> | Omit<TextItem, "id">
  >;
  scale: number;
  itemSpacing: number;
  verticalSeparatorSize: number;
  horizontalSeparatorSize: number;
  wrapNotes?: boolean;
  exportWithTransparentBackground?: boolean;
  exportBackgroundColor?: string;
  exportBackgroundOpacity?: number;
  formation?: TimelineFormationData;
  exportIncludeFormation?: boolean;
  raid?: RaidInfo;
  autoName?: boolean;
};

class TimelineStorage extends Storage<TimelineStorageData> {
  constructor() {
    super("timeline");
  }
}

export const timelineStorage = new TimelineStorage();
