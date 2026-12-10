import type { LayoutStudent } from "@/lib/data/layout-students";
import type { ScopedItem } from "@/lib/inventory-scan/scope";
import type { Gift } from "~prisma";

export type StudentWithGifts = LayoutStudent & {
  giftsAdored: Gift[];
  giftsLoved: Gift[];
  giftsLiked: Gift[];
};

export type GiftWithStudents = Gift & {
  adoredBy: LayoutStudent[];
  lovedBy: LayoutStudent[];
  likedBy: LayoutStudent[];
};

export type BondViewProps = {
  students: StudentWithGifts[];
  gifts: GiftWithStudents[];
  scanItems: ScopedItem[];
};
