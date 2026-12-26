import { StudentPageSampler } from "@/lib/roster-scan/page-sampler";
import { FrameSampler, type VideoSampler } from "@/lib/scan-video/video";

export type SamplerKind = "list" | "studentPage";

// Workers can only be sent the kind, not a sampler
export function createSampler(kind: SamplerKind): VideoSampler {
  return kind === "list" ? new FrameSampler() : new StudentPageSampler();
}
