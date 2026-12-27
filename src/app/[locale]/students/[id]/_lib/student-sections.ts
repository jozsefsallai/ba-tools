import {
  AudioLinesIcon,
  BarChart3Icon,
  BookHeartIcon,
  GiftIcon,
  HeartIcon,
  IdCardIcon,
  ImagesIcon,
  Layers2Icon,
  type LucideIcon,
  MailOpenIcon,
  SwordsIcon,
  ToolboxIcon,
} from "lucide-react";

export const STUDENT_SECTIONS = {
  profile: {
    id: "profile",
    icon: IdCardIcon,
  },
  combat: {
    id: "combat",
    icon: SwordsIcon,
  },
  gifts: {
    id: "gifts",
    icon: GiftIcon,
  },
  stats: {
    id: "stats",
    icon: BarChart3Icon,
  },
  skills: {
    id: "skills",
    icon: ToolboxIcon,
  },
  engrave: {
    id: "engrave",
    icon: MailOpenIcon,
  },
  bondStory: {
    id: "relationship-story",
    icon: BookHeartIcon,
  },
  memorialLobby: {
    id: "recollection-lobby",
    icon: HeartIcon,
  },
  voiceLines: {
    id: "voice-lines",
    icon: AudioLinesIcon,
  },
  variants: {
    id: "variants",
    icon: Layers2Icon,
  },
  media: {
    id: "media",
    icon: ImagesIcon,
  },
} as const satisfies Record<
  string,
  {
    id: string;
    icon: LucideIcon;
  }
>;

export type StudentSectionKey = keyof typeof STUDENT_SECTIONS;
