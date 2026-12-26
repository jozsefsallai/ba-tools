"use client";

import dynamic from "next/dynamic";
import type { PlanaCanvasProps } from "@/components/plana-canvas";

const PlanaCanvas = dynamic(
  () => import("@/components/plana-canvas").then((m) => m.PlanaCanvas),
  {
    ssr: false,
  },
);

export function Plana(props: PlanaCanvasProps) {
  return <PlanaCanvas {...props} />;
}
