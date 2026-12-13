"use client";

import dynamic from "next/dynamic";
import type { PlanaExpression } from "@/lib/plana-expressions";

type PlanaProps = {
  centered?: boolean;
  expression?: PlanaExpression;
  inline?: boolean;
};

const PlanaCanvas = dynamic(
  () => import("@/components/plana-canvas").then((m) => m.PlanaCanvas),
  {
    ssr: false,
  },
);

export function Plana(props: PlanaProps) {
  return <PlanaCanvas {...props} />;
}
