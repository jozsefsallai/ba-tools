// Source for most of this: https://github.com/tizee/gatsby-remark-b23/blob/master/src/transformer/Bilibili.ts

import type { Root, Text } from "mdast";
import { visit } from "unist-util-visit";

const DEFAULT_WIDTH = 560;
const DEFAULT_HEIGHT = 315;

const BILIBILI_HOSTS = [
  "b23.tv",
  "bilibili.tv",
  "www.bilibili.tv",
  "bilibili.com",
  "www.bilibili.com",
];

export type RemarkBilibiliPluginOptions = {
  width?: number;
  height?: number;
};

function isBilibiliUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl.toLowerCase());

    return (
      BILIBILI_HOSTS.includes(url.host) &&
      (url.pathname.includes("av") || url.pathname.includes("bv"))
    );
  } catch {
    return false;
  }
}

function getAid(pathname: string) {
  if (!/(av|Av)[0-9]+/.test(pathname)) {
    return undefined;
  }

  return pathname.match(/\/(av|AV)([0-9]+)/)?.[2];
}

function getBvid(pathname: string) {
  if (!/(BV|bv)[0-9A-Za-z]+/.test(pathname)) {
    return undefined;
  }

  const group = pathname.match(/\/(BV|bv)([0-9A-Za-z]+)/);

  return group ? `BV${group[2]}` : undefined;
}

function getPlayerSrc(urlStr: string): string | null {
  const url = new URL(urlStr);
  const page = url.searchParams.get("p");
  const aid = getAid(url.pathname);
  const bvid = getBvid(url.pathname);

  if (!bvid && !aid) {
    return null;
  }

  const playerUrl = new URL("https://player.bilibili.com/player.html");

  playerUrl.searchParams.append("isOutside", "1");
  playerUrl.searchParams.append("autoplay", "0");

  if (bvid) {
    playerUrl.searchParams.append("bvid", bvid);
  } else if (aid) {
    playerUrl.searchParams.append("aid", aid);
  }

  if (page && /^[0-9]+$/.test(page)) {
    playerUrl.searchParams.append("page", page);
  }

  return playerUrl.toString();
}

export default function remarkBilibiliPlugin(
  options?: RemarkBilibiliPluginOptions,
) {
  return (tree: Root) => {
    visit(tree, "paragraph", (node) => {
      let playerSrc: string | null = null;

      for (const child of node.children) {
        if (child.type === "text" || child.type === "link") {
          const urlStr = child.type === "link" ? child.url : child.value;

          if (isBilibiliUrl(urlStr)) {
            playerSrc = getPlayerSrc(urlStr);

            if (playerSrc) {
              break;
            }
          }
        }
      }

      if (!playerSrc) {
        return;
      }

      const iframe: Text = {
        type: "text",
        value: playerSrc,
        data: {
          hName: "iframe",
          hProperties: {
            width: options?.width ?? DEFAULT_WIDTH,
            height: options?.height ?? DEFAULT_HEIGHT,
            src: playerSrc,
            frameborder: "0",
            allowfullscreen: true,
          },
          hChildren: [],
        },
      };

      node.children = [
        iframe,
      ];
    });
  };
}
