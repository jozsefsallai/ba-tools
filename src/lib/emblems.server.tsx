import { Resvg } from "@resvg/resvg-js";
import type { ReactNode } from "react";
import satori from "satori";
import { EMBLEM_HEIGHT, EMBLEM_WIDTH } from "@/lib/emblems";
import { clamp } from "@/lib/math";
import { loadNotoSansFonts } from "@/lib/og-image.server";

export function processTrailingPart(trailing: string) {
  const parts = trailing.split(".");

  if (parts.length === 1) {
    return {
      content: trailing,
      isPng: false,
      width: undefined,
    };
  }

  const extensionWithWidth = parts.slice(-1)[0];
  const content = parts.slice(0, -1).join(".");

  const extensionAndWidthParts = extensionWithWidth.split("@w");
  const isPng = extensionAndWidthParts[0] === "png";

  if (extensionAndWidthParts.length === 1) {
    return {
      content,
      isPng,
      width: undefined,
    };
  }

  const parsedWidth = Number.parseInt(extensionAndWidthParts[1], 10);

  return {
    content,
    isPng,
    width: Number.isNaN(parsedWidth)
      ? undefined
      : clamp(parsedWidth, 64, EMBLEM_WIDTH),
  };
}

function generatePNG(svgData: string, width = EMBLEM_WIDTH) {
  const resvg = new Resvg(svgData, {
    fitTo: {
      mode: "width",
      value: width,
    },
  });

  return resvg.render().asPng();
}

export async function makeEmblem(
  children: ReactNode,
  png = false,
  width = EMBLEM_WIDTH,
) {
  const fonts = await loadNotoSansFonts();

  const svg = await satori(children, {
    width: EMBLEM_WIDTH,
    height: EMBLEM_HEIGHT,
    fonts,
  });

  if (!png) {
    return svg;
  }

  return generatePNG(svg, width);
}
