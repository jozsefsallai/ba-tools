"use client";

import { useEffect, useRef } from "react";

import { Plana as PlanaInstance } from "@/lib/plana";
import type { PlanaExpression } from "@/lib/plana-expressions";
import { cn } from "@/lib/utils";

export type PlanaCanvasProps = {
  centered?: boolean;
  expression?: PlanaExpression;
  inline?: boolean;
  resolution?: number;
};

export function PlanaCanvas({
  centered,
  expression,
  inline = false,
  resolution = 1,
}: PlanaCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const planaRef = useRef<PlanaInstance | null>(null);

  useEffect(() => {
    async function initPlana() {
      if (!canvasRef.current) {
        return;
      }

      planaRef.current = new PlanaInstance(canvasRef.current, {
        expression,
        resolution,
      });

      await planaRef.current.init();
    }

    initPlana();
  }, [
    canvasRef,
  ]);

  useEffect(() => {
    if (!expression) {
      return;
    }

    planaRef.current?.setExpression(expression);
  }, [
    expression,
  ]);

  useEffect(() => {
    planaRef.current?.setResolution(resolution);
  }, [
    resolution,
  ]);

  useEffect(() => {
    return () => {
      planaRef.current?.deinit();
    };
  }, []);

  return (
    <div
      className={cn("select-none z-20 bottom-0", {
        fixed: !inline,
        "-right-8": !centered,
        "left-1/2 transform -translate-x-1/2": centered,
      })}
    >
      <canvas ref={canvasRef} />
    </div>
  );
}
