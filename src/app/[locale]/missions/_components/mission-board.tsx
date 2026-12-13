import * as arrowBigUpModule from "lucide-react/icons/arrow-big-up";
import * as banModule from "lucide-react/icons/ban";
import * as doorClosedModule from "lucide-react/icons/door-closed";
import * as doorOpenModule from "lucide-react/icons/door-open";
import * as eyeModule from "lucide-react/icons/eye";
import * as flagModule from "lucide-react/icons/flag";
import * as footprintsModule from "lucide-react/icons/footprints";
import * as heartPlusModule from "lucide-react/icons/heart-plus";
import * as orbitModule from "lucide-react/icons/orbit";
import * as shieldModule from "lucide-react/icons/shield";
import * as swordsModule from "lucide-react/icons/swords";
import * as toggleLeftModule from "lucide-react/icons/toggle-left";
import * as toggleRightModule from "lucide-react/icons/toggle-right";
import { type CSSProperties, createElement, useId } from "react";
import {
  attackTypeStyle,
  defenseTypeStyle,
} from "@/app/[locale]/missions/_lib/team-damage";
import bossIcon from "@/assets/images/missions/Common_Icon_Enemy_Champion.png";
import enemyIcon from "@/assets/images/missions/Common_Icon_Enemy_Elite.png";
import type {
  HexCoord,
  MissionMapData,
  MissionMapObject,
  MissionMapUnit,
} from "@/lib/game-data/contract";
import { mainArmor } from "@/lib/missions/armor";
import { hexKey, hexToPixel } from "@/lib/missions/hex";
import { startHiddenTiles } from "@/lib/missions/initial-board";
import { echelonName } from "@/lib/missions/labels";
import { isBoxObject, isStartObject } from "@/lib/missions/map-objects";
import type {
  EnemyAction,
  MissionAction,
  MissionSnapshot,
} from "@/lib/missions/solver";
import { buildGameItemIconUrl } from "@/lib/url";

const MAX_SCALE = 1.75;

const ENEMY_RADIUS = 0.5;
const BOSS_RADIUS = 0.7;

const EASE = "cubic-bezier(0.4, 0, 0.2, 1)";

const BOARD = {
  tile: "#cfe5fa",
  tileRim: "#f2f9ff",
  tileDetail: "#86c3ef",
  tileSlab: "#6f8fd6",
  start: "#dcefff",
  startRim: "#3d8eea",
  startDetail: "#3d8eea",
  startSlab: "#3f78d6",
  remove: "#f5d9ee",
  removeRim: "#f6a3d3",
  removeSlab: "#c77aa9",
  hidden: "#3a3f8f",
  hiddenDetail: "#6670c2",
  hiddenSlab: "#262a63",
  icon: "#2c5ea8",
  removeIcon: "#e0569e",
  revealIcon: "#2fa8de",
  team: "#ffd23f",
  teamPlate: "#fff4c7",
  enemyArrow: "#ff5a5f",
};

const TILE_COLORS: Record<TileKind, TileColors> = {
  start: {
    slab: BOARD.startSlab,
    top: BOARD.start,
    rim: BOARD.startRim,
    detail: BOARD.startDetail,
  },
  remove: {
    slab: BOARD.removeSlab,
    top: BOARD.remove,
    rim: BOARD.removeRim,
    detail: BOARD.removeRim,
  },
  tile: {
    slab: BOARD.tileSlab,
    top: BOARD.tile,
    rim: BOARD.tileRim,
    detail: BOARD.tileDetail,
  },
};

const GRADE_PIPS: Record<MissionMapUnit["grade"], number> = {
  Grade1: 1,
  Grade2: 2,
  Grade3: 3,
  Boss: 0,
};

type Point = {
  x: number;
  y: number;
};

type IconNode = [
  string,
  Record<string, string>,
][];

type BeaconEffect = "reveal" | "remove";

type BeaconBadge = {
  effect: BeaconEffect;
  number?: number;
};

/** What stepping on a beacon tile does, and to which tiles. */
type BeaconTargets = {
  effect: BeaconEffect;
  targets: string[];
};

/** A beacon's badge on one of the tiles it shows or removes. */
type TargetBadge = {
  key: string;
  target: string;
  badge: BeaconBadge;
  /** Badges already on the tile, so they sit side by side. */
  index: number;
  shown: boolean;
};

type TileKind = "start" | "remove" | "tile";

type TileColors = {
  slab: string;
  top: string;
  rim: string;
  detail: string;
};

type BattleMark = "fight" | "withdraw";

type BoardLabels = {
  title: string;
  boss: string;
  enemy: string;
  armor: Record<string, string>;
};

export type BoardImages = {
  boss: string;
  enemy: string;
  gem: string;
};

export type BoardMarks = {
  player: MissionAction[];
  enemy: EnemyAction[];
};

export type BoardTransition = {
  marks: BoardMarks;
  previous: MissionSnapshot;
  duration: number;
  id: number;
};

type MissionBoardProps = {
  map: MissionMapData;
  snapshot: MissionSnapshot | null;
  marks?: BoardMarks;
  transition?: BoardTransition | null;
  teamIcons?: (string | null)[];
  teamColors?: string[];
  labels: BoardLabels;
  images?: BoardImages;
  still?: boolean;
  deployment?: boolean;
};

type MissionBoardSvgProps = MissionBoardProps & {
  id: string;
};

type IconProps = {
  icon: IconNode;
  at: Point;
  size: number;
  color: string;
  strokeWidth?: number;
};

type ArrowProps = {
  from: HexCoord;
  to: HexCoord;
  color: string;
  dashed?: boolean;
  marker: string;
  curve?: boolean;
  both?: boolean;
  startGap?: number;
  endGap?: number;
};

type RankPipsProps = {
  count: number;
  at: Point;
  r: number;
};

type ArmorDiscProps = {
  at: Point;
  r: number;
  armorTypes: string[];
};

type DeployMarkProps = {
  at: Point;
  r: number;
  color: string;
};

type EchelonTokenProps = {
  echelon: number;
  icon?: string | null;
  clipId: string;
  color: string;
  at: HexCoord;
  gone?: boolean;
  teleportId: number | null;
  duration: number;
  delay?: number;
  fadeInName: string;
  still?: boolean;
  plate?: boolean;
};

type EchelonShapeProps = {
  echelon: number;
  icon?: string | null;
  clipId: string;
  color: string;
  plate?: boolean;
};

type EnemyShapeProps = {
  unit: MissionMapUnit;
  images: BoardImages;
  labels: Omit<BoardLabels, "title">;
};

type BeaconMarkProps = {
  badge: BeaconBadge;
  at: Point;
};

type MapObjectMarkProps = {
  object: MissionMapObject;
  images: BoardImages;
  switchOn: boolean;
  style: CSSProperties;
};

type BoardTileProps = {
  id: string;
  at: Point;
  kind: TileKind;
  /** Hidden from the start, to be shown by an event. */
  pending: boolean;
  /** Hidden by an event. */
  removed: boolean;
  closed: boolean;
  beacon: BeaconEffect | undefined;
  deployColor: string | null;
  duration: number;
};

/** A tile's radius, which every other size on the board is a share of. */
const R = 40;

/** The Pyroxene icon's size, at its 578×456 aspect ratio. */
const GEM = {
  width: R * 1.5,
  height: R * 1.5 * (456 / 578),
};

/** How far a tile's side shows below it. */
const SLAB = R * 0.16;

function iconNode(module: object) {
  return (
    module as {
      __iconData: {
        node: IconNode;
      };
    }
  ).__iconData.node;
}

const ArrowBigUpIcon = iconNode(arrowBigUpModule);
const BanIcon = iconNode(banModule);
const DoorClosedIcon = iconNode(doorClosedModule);
const DoorOpenIcon = iconNode(doorOpenModule);
const EyeIcon = iconNode(eyeModule);
const FlagIcon = iconNode(flagModule);
const FootprintsIcon = iconNode(footprintsModule);
const HeartPlusIcon = iconNode(heartPlusModule);
const OrbitIcon = iconNode(orbitModule);
const ShieldIcon = iconNode(shieldModule);
const SwordsIcon = iconNode(swordsModule);
const ToggleLeftIcon = iconNode(toggleLeftModule);
const ToggleRightIcon = iconNode(toggleRightModule);

const AI_BADGES: Record<MissionMapUnit["ai"], IconNode | null> = {
  Pursuit: FootprintsIcon,
  Guard: ShieldIcon,
  None: null,
};

const OBJECT_ICONS: Partial<Record<MissionMapObject["type"], IconNode>> = {
  Heal: HeartPlusIcon,
  StatBuff: ArrowBigUpIcon,
  Portal: OrbitIcon,
  PortalOneWayEnterance: DoorOpenIcon,
  PortalOneWayExit: DoorClosedIcon,
  Observatory: EyeIcon,
};

function isBeacon(o: MissionMapObject) {
  return o.type === "Beacon" || o.type === "BeaconOneTime";
}

function hexCorners(cx: number, cy: number, r: number) {
  return Array.from(
    {
      length: 6,
    },
    (_, i) => {
      const a = (Math.PI / 180) * (60 * i - 30);

      return {
        x: cx + r * Math.cos(a),
        y: cy + r * Math.sin(a),
      };
    },
  );
}

/** A hexagon whose corners are rounded off by `round` of each side. */
function hexPath(cx: number, cy: number, r: number, round = 0.14) {
  const c = hexCorners(cx, cy, r);

  let d = `M${lerpPoint(c[0], c[1], round)}`;

  for (let i = 0; i < 6; i++) {
    const v = c[(i + 1) % 6];

    d += ` L${lerpPoint(v, c[i], round)} Q${v.x.toFixed(2)},${v.y.toFixed(2)} ${lerpPoint(v, c[(i + 2) % 6], round)}`;
  }

  return `${d} Z`;
}

function lerpPoint(a: Point, b: Point, t: number) {
  return `${(a.x + (b.x - a.x) * t).toFixed(2)},${(a.y + (b.y - a.y) * t).toFixed(2)}`;
}

function px(c: HexCoord) {
  const p = hexToPixel(c);

  return {
    x: p.px * R,
    y: p.py * R,
  };
}

function Icon({ icon, at, size, color, strokeWidth = 2.25 }: IconProps) {
  return (
    <svg
      x={at.x - size / 2}
      y={at.y - size / 2}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {icon.map(([tag, { key, ...attributes }]) =>
        createElement(tag, {
          key,
          ...attributes,
        }),
      )}
    </svg>
  );
}

function Arrow({
  from,
  to,
  color,
  dashed,
  marker,
  curve,
  both,
  startGap = R * 0.55,
  endGap = R * 0.55,
}: ArrowProps) {
  const a = px(from);
  const b = px(to);

  const dx = b.x - a.x;
  const dy = b.y - a.y;

  const length = Math.hypot(dx, dy) || 1;

  // Keep at least this much line for the arrowhead.
  const minimum = R * 0.5;

  const scale = Math.min(
    1,
    Math.max(0, length - minimum) / (startGap + endGap),
  );

  const start = {
    x: a.x + (dx / length) * startGap * scale,
    y: a.y + (dy / length) * startGap * scale,
  };

  const end = {
    x: b.x - (dx / length) * endGap * scale,
    y: b.y - (dy / length) * endGap * scale,
  };

  const d = curve
    ? `M${start.x},${start.y} Q${(start.x + end.x) / 2 - dy * 0.25},${(start.y + end.y) / 2 + dx * 0.25} ${end.x},${end.y}`
    : `M${start.x},${start.y} L${end.x},${end.y}`;

  return (
    <g>
      <path
        d={d}
        fill="none"
        stroke="white"
        strokeWidth={8}
        strokeLinecap="round"
        strokeOpacity={0.85}
        strokeDasharray={dashed ? "6 7" : undefined}
      />

      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={4.5}
        strokeLinecap="round"
        strokeDasharray={dashed ? "6 7" : undefined}
        markerEnd={`url(#${marker})`}
        markerStart={both ? `url(#${marker})` : undefined}
      />
    </g>
  );
}

function RankPips({ count, at, r }: RankPipsProps) {
  const w = r * 0.32;
  const h = r * 0.78;

  const gap = r * 0.12;
  const total = count * w + (count - 1) * gap;

  return (
    <g>
      {Array.from(
        {
          length: count,
        },
        (_, i) => {
          const x = at.x - total / 2 + i * (w + gap);
          const y = at.y - h / 2;

          const skew = w * 0.45;

          return (
            <path
              key={i}
              d={`M${x + skew},${y} L${x + w + skew},${y} L${x + w - skew},${y + h} L${x - skew},${y + h} Z`}
              fill="white"
            />
          );
        },
      )}
    </g>
  );
}

function ArmorDisc({ at, r, armorTypes }: ArmorDiscProps) {
  if (armorTypes.length <= 1) {
    return (
      <circle
        cx={at.x}
        cy={at.y}
        r={r}
        fill={defenseTypeStyle(armorTypes[0] ?? null).fill}
        stroke="white"
        strokeWidth={3}
      />
    );
  }

  function point(i: number) {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / armorTypes.length;

    return `${(at.x + r * Math.cos(a)).toFixed(2)},${(at.y + r * Math.sin(a)).toFixed(2)}`;
  }

  return (
    <g>
      {armorTypes.map((type, i) => (
        <path
          key={type}
          d={`M${at.x},${at.y} L${point(i)} A${r},${r} 0 0 1 ${point(i + 1)} Z`}
          fill={defenseTypeStyle(type).fill}
        />
      ))}

      <circle
        cx={at.x}
        cy={at.y}
        r={r}
        fill="none"
        stroke="white"
        strokeWidth={3}
      />
    </g>
  );
}

function DeployMark({ at, r, color }: DeployMarkProps) {
  return (
    <>
      <path
        d={hexPath(at.x, at.y, r)}
        fill={color}
        fillOpacity={0.45}
        stroke={color}
        strokeWidth={6}
      />

      <path
        d={hexPath(at.x, at.y, r - 6)}
        fill="none"
        stroke="white"
        strokeWidth={2}
        strokeOpacity={0.9}
      />
    </>
  );
}

function offset(key: string, dx: number, dy: number) {
  const [x, y] = key.split(",").map(Number);

  const p = px({
    x,
    y,
  });

  return {
    x: p.x + dx * R,
    y: p.y + dy * R,
  };
}

function BeaconMark({ badge, at }: BeaconMarkProps) {
  const color = badge.effect === "remove" ? BOARD.removeIcon : BOARD.revealIcon;

  return (
    <g>
      <circle
        cx={at.x}
        cy={at.y}
        r={R * 0.24}
        fill={color}
        stroke="white"
        strokeWidth={2.5}
      />

      {badge.number !== undefined ? (
        <text
          x={at.x}
          y={at.y + R * 0.1}
          textAnchor="middle"
          fontSize={R * 0.3}
          fontWeight={800}
          fill="white"
        >
          {badge.number}
        </text>
      ) : (
        <Icon
          icon={badge.effect === "remove" ? BanIcon : FootprintsIcon}
          at={at}
          size={R * 0.28}
          color="white"
          strokeWidth={2.5}
        />
      )}
    </g>
  );
}

function defaultImages(): BoardImages {
  return {
    boss: bossIcon.src,
    enemy: enemyIcon.src,
    gem: buildGameItemIconUrl("Currency_Icon_Gem"),
  };
}

function moves(e: EnemyAction) {
  return e.battle !== undefined || e.from.x !== e.to.x || e.from.y !== e.to.y;
}

function sequence(marks: BoardMarks | undefined) {
  const enemies = new Map<number, number>();
  const echelons = new Map<number, number>();

  for (const e of marks?.enemy ?? []) {
    if (!moves(e)) {
      continue;
    }

    const slot = enemies.get(e.entityId) ?? enemies.size;
    enemies.set(e.entityId, slot);

    if (e.battle !== undefined) {
      echelons.set(e.battle, slot);
    }
  }

  const evacuates = (marks?.player ?? []).some((a) => a.type === "evacuate");

  return {
    enemies,
    echelons,
    evacuationSlot: enemies.size,
    steps: Math.max(1, enemies.size + (evacuates && enemies.size > 0 ? 1 : 0)),
  };
}

export function transitionLength(transition: BoardTransition) {
  return transition.duration * sequence(transition.marks).steps;
}

function placed(
  c: HexCoord,
  duration: number,
  opacity = 1,
  fadeDelay = 0,
  delay = 0,
  still = false,
): {
  transform?: string;
  style: CSSProperties;
} {
  const p = px(c);

  if (still) {
    return {
      transform: `translate(${p.x} ${p.y})`,
      style: {
        opacity,
      },
    };
  }

  return {
    style: {
      transform: `translate(${p.x}px, ${p.y}px)`,
      opacity,
      transition:
        duration > 0
          ? `transform ${duration}ms ${EASE} ${delay}ms, opacity ${duration * 0.6}ms ${EASE} ${delay + fadeDelay}ms`
          : "none",
    },
  };
}

function fade(duration: number, delay = 0): CSSProperties {
  return {
    transition:
      duration > 0 ? `opacity ${duration * 0.8}ms ${EASE} ${delay}ms` : "none",
  };
}

function EchelonToken({
  echelon,
  at,
  gone = false,
  teleportId,
  duration,
  delay = 0,
  icon,
  clipId,
  color,
  fadeInName,
  still,
  plate,
}: EchelonTokenProps) {
  const placement = placed(
    at,
    teleportId === null ? duration : 0,
    gone ? 0 : 1,
    0,
    delay,
    still,
  );

  const fadeIn =
    teleportId !== null && duration > 0
      ? `${fadeInName} ${duration * 0.45}ms ${EASE} ${delay + duration * 0.4}ms backwards`
      : undefined;

  return (
    <g {...placement}>
      <g
        key={teleportId ?? "still"}
        style={{
          animation: fadeIn,
        }}
      >
        <EchelonShape
          echelon={echelon}
          icon={icon}
          clipId={clipId}
          color={color}
          plate={plate}
        />
      </g>
    </g>
  );
}

function EchelonShape({
  echelon,
  icon,
  clipId,
  color,
  plate = true,
}: EchelonShapeProps) {
  const badge = hexPath(0, 0, R * 0.52);

  return (
    <>
      {plate && (
        <path
          d={hexPath(0, 0, R * 0.8)}
          fill={BOARD.teamPlate}
          stroke={BOARD.team}
          strokeWidth={5}
        />
      )}

      <path d={hexPath(0, 2, R * 0.52)} fill="black" fillOpacity={0.2} />

      {icon ? (
        <>
          <clipPath id={clipId}>
            <path d={badge} />
          </clipPath>

          <path d={badge} fill="white" />

          <image
            href={icon}
            x={-R * 0.56}
            y={-R * 0.56}
            width={R * 1.12}
            height={R * 1.12}
            clipPath={`url(#${clipId})`}
            preserveAspectRatio="xMidYMid slice"
          />

          <path d={badge} fill="none" stroke={color} strokeWidth={4} />

          <circle
            cx={R * 0.46}
            cy={R * 0.4}
            r={R * 0.22}
            fill={color}
            stroke="white"
            strokeWidth={2}
          />

          <text
            x={R * 0.46}
            y={R * 0.4 + R * 0.1}
            textAnchor="middle"
            fontSize={R * 0.28}
            fontWeight={800}
            fill="white"
          >
            {echelonName(echelon)}
          </text>
        </>
      ) : (
        <>
          <path d={badge} fill={color} stroke="white" strokeWidth={3} />

          <text
            x={0}
            y={R * 0.19}
            textAnchor="middle"
            fontSize={R * 0.52}
            fontWeight={800}
            fill="white"
          >
            {echelonName(echelon)}
          </text>
        </>
      )}
    </>
  );
}

function EnemyShape({ unit, labels, images }: EnemyShapeProps) {
  const boss = unit.grade === "Boss";

  const r = R * (boss ? BOSS_RADIUS : ENEMY_RADIUS);

  const at = {
    x: 0,
    y: 0,
  };

  const badge = AI_BADGES[unit.ai];

  return (
    <>
      <title>
        {`${boss ? labels.boss : labels.enemy}: ${unit.armorTypes
          .map((type) => labels.armor[type] ?? type)
          .join(", ")}`}
      </title>

      <circle cx={0} cy={2} r={r} fill="black" fillOpacity={0.2} />

      <ArmorDisc at={at} r={r} armorTypes={unit.armorTypes} />

      {boss ? (
        <image
          href={images.boss}
          x={-R * 0.52}
          y={-R * 0.48}
          width={R * 1.04}
          height={R * 1.04 * (105 / 124)}
        />
      ) : (
        <>
          <image
            href={images.enemy}
            x={-R * 0.33}
            y={-R * 0.35}
            width={R * 0.66}
            height={R * 0.66}
          />

          <rect
            x={-R * 0.3}
            y={r * 0.78}
            width={R * 0.6}
            height={R * 0.3}
            rx={R * 0.08}
            fill={defenseTypeStyle(mainArmor(unit)).fill}
            stroke="white"
            strokeWidth={1.5}
          />

          <RankPips
            count={GRADE_PIPS[unit.grade]}
            at={{
              x: 0,
              y: r * 0.78 + R * 0.15,
            }}
            r={R * 0.28}
          />
        </>
      )}

      {badge && (
        <>
          <circle
            cx={r * 0.8}
            cy={-r * 0.8}
            r={R * 0.24}
            fill="white"
            stroke={defenseTypeStyle(mainArmor(unit)).fill}
            strokeWidth={2}
          />

          <Icon
            icon={badge}
            at={{
              x: r * 0.8,
              y: -r * 0.8,
            }}
            size={R * 0.3}
            color="#334155"
          />
        </>
      )}
    </>
  );
}

function isOnBoard(objectIds: Set<number> | null, object: MissionMapObject) {
  return !objectIds || objectIds.has(object.entityId);
}

function isSwitchOn(
  switches: MissionSnapshot["switches"],
  object: MissionMapObject,
) {
  return switches[object.switchId ?? -1] ?? true;
}

/** Switch tiles that their switch's state closes. */
function closedTiles(
  objects: MissionMapObject[],
  switches: MissionSnapshot["switches"],
) {
  const closed = new Set<string>();

  for (const o of objects) {
    const on = isSwitchOn(switches, o);

    if (
      (o.type === "SwitchMovableWhenToggleOn" && !on) ||
      (o.type === "SwitchMovableWhenToggleOff" && on)
    ) {
      closed.add(hexKey(o));
    }
  }

  return closed;
}

/** Tiles whose own event (arriving on them, nothing else) shows or hides other tiles. */
function beaconTargets(map: MissionMapData) {
  const effects = new Map<string, BeaconTargets>();

  for (const event of map.events) {
    const arrive = event.conditions.find((c) => c.type === "arrive");

    if (!arrive || event.conditions.length !== 1) {
      continue;
    }

    const key = hexKey(arrive as HexCoord);

    for (const c of event.commands) {
      if (c.type !== "showTiles" && c.type !== "hideTiles") {
        continue;
      }

      const entry = effects.get(key) ?? {
        effect: c.type === "hideTiles" ? "remove" : "reveal",
        targets: [],
      };

      entry.targets.push(...c.tiles.map(hexKey).filter((t) => t !== key));
      effects.set(key, entry);
    }
  }

  return effects;
}

/**
 * The badges of beacons and of the tiles they show or remove. With more than
 * one beacon, they're numbered top to bottom so each target names its beacon.
 */
function beaconBadges(
  map: MissionMapData,
  hidden: Set<string>,
  objectIds: Set<number> | null,
) {
  const effects = beaconTargets(map);

  const beacons = map.objects
    .filter((o) => isBeacon(o) && effects.has(hexKey(o)))
    .sort((a, b) => px(a).y - px(b).y || px(a).x - px(b).x);

  const beaconTiles = new Map<string, BeaconBadge>();
  const targetBadges: TargetBadge[] = [];

  beacons.forEach((o, i) => {
    const key = hexKey(o);
    const { effect, targets } = effects.get(key) as BeaconTargets;

    const badge = {
      effect,
      number: beacons.length > 1 ? i + 1 : undefined,
    };

    beaconTiles.set(key, badge);

    for (const target of targets) {
      const index = targetBadges.filter((b) => b.target === target).length;

      targetBadges.push({
        key: `${key}>${target}`,
        target,
        badge,
        index,
        shown:
          isOnBoard(objectIds, o) &&
          hidden.has(target) === (effect === "reveal"),
      });
    }
  });

  return {
    beaconTiles,
    targetBadges,
  };
}

/** Tiles where a battle is marked, by whether the team fought or withdrew. */
function battleMarks(marks: BoardMarks | undefined) {
  const battles = new Map<string, BattleMark>();

  for (const a of marks?.player ?? []) {
    if (
      (a.type === "move" || a.type === "teleport") &&
      a.battle !== undefined
    ) {
      battles.set(hexKey(a.to), "fight");
    }

    if (a.type === "withdraw") {
      battles.set(hexKey(a.to), "withdraw");
    }
  }

  for (const e of marks?.enemy ?? []) {
    if (e.battle !== undefined) {
      battles.set(hexKey(e.to), e.withdrawn ? "withdraw" : "fight");
    }
  }

  return battles;
}

/** Where the enemies defeated in the transition fought, by entity id. */
function battleTiles(transition: BoardTransition | null | undefined) {
  const foughtAt = new Map<number, HexCoord>();

  for (const e of transition?.marks.enemy ?? []) {
    if (e.battle !== undefined) {
      foughtAt.set(e.entityId, e.to);
    }
  }

  for (const a of transition?.marks.player ?? []) {
    if (
      (a.type === "move" || a.type === "teleport") &&
      a.battle !== undefined
    ) {
      foughtAt.set(a.battle, a.to);
    }
  }

  return foughtAt;
}

/** Where echelons that teleport or evacuate in the transition left from. */
function teleportOrigins(transition: BoardTransition | null | undefined) {
  const teleports = new Map<number, HexCoord>();

  for (const a of transition?.marks.player ?? []) {
    if (a.type === "teleport" || a.type === "evacuate") {
      teleports.set(a.echelon, a.from);
    }
  }

  return teleports;
}

function enemyRadii(map: MissionMapData, snapshot: MissionSnapshot | null) {
  const radii = new Map<string, number>();

  for (const e of snapshot?.enemies ?? []) {
    const unit = map.units.find((u) => u.entityId === e.entityId);

    radii.set(
      hexKey(e),
      R * (unit?.grade === "Boss" ? BOSS_RADIUS : ENEMY_RADIUS),
    );
  }

  return radii;
}

/** The board's extent around its tile centers, with room for the tiles. */
function boardBounds(points: Point[]) {
  return {
    minX: Math.min(...points.map((p) => p.x)) - R * 1.05,
    maxX: Math.max(...points.map((p) => p.x)) + R * 1.05,
    minY: Math.min(...points.map((p) => p.y)) - R * 1.05,
    maxY: Math.max(...points.map((p) => p.y)) + R * 1.2,
  };
}

function tileKind(
  isStart: boolean,
  beacon: BeaconEffect | undefined,
): TileKind {
  if (isStart) {
    return "start";
  }

  if (beacon === "remove") {
    return "remove";
  }

  return "tile";
}

function BoardTile({
  id,
  at,
  kind,
  pending,
  removed,
  closed,
  beacon,
  deployColor,
  duration,
}: BoardTileProps) {
  const colors = TILE_COLORS[kind];

  const r = R * 0.94;

  const side = R * 0.72;
  const corners = `${side * 0.22} ${side * 0.56} ${side * 0.22} 0`;

  return (
    <g>
      {/* Hidden from the start: shown once an event reveals it */}
      <g
        style={{
          opacity: pending ? 1 : 0,
          ...fade(duration),
        }}
      >
        <path d={hexPath(at.x, at.y + SLAB, r)} fill={BOARD.hiddenSlab} />

        <path
          d={hexPath(at.x, at.y, r)}
          fill={BOARD.hidden}
          stroke={BOARD.hiddenDetail}
          strokeWidth={3}
        />

        <path
          d={hexPath(at.x, at.y, side, 0)}
          fill="none"
          stroke={BOARD.hiddenDetail}
          strokeWidth={2}
          strokeDasharray={corners}
          opacity={0.6}
        />
      </g>

      {/* Removed: only an outline is left */}
      <path
        d={hexPath(at.x, at.y, r)}
        fill="none"
        stroke={BOARD.removeRim}
        strokeOpacity={0.7}
        strokeWidth={2}
        strokeDasharray="6 6"
        style={{
          opacity: removed ? 1 : 0,
          ...fade(duration),
        }}
      />

      <g
        style={{
          opacity: pending || removed ? 0 : 1,
          ...fade(duration, duration * 0.3),
        }}
      >
        <path d={hexPath(at.x, at.y + SLAB, r)} fill={colors.slab} />

        <path
          d={hexPath(at.x, at.y, r)}
          fill={closed ? `url(#${id}-closed)` : colors.top}
          stroke={colors.rim}
          strokeWidth={kind === "start" ? 4 : 3}
        />

        <path
          d={hexPath(at.x, at.y, side, 0)}
          fill="none"
          stroke={colors.detail}
          strokeWidth={kind === "start" ? 3 : 2}
          strokeDasharray={corners}
          opacity={0.9}
        />

        {deployColor && <DeployMark at={at} r={r} color={deployColor} />}

        {beacon && (
          <>
            <Icon
              icon={FootprintsIcon}
              at={at}
              size={R * 0.82}
              color={beacon === "remove" ? BOARD.removeIcon : "#5bc0eb"}
              strokeWidth={2}
            />

            {beacon === "remove" && (
              <Icon
                icon={BanIcon}
                at={at}
                size={R * 1.15}
                color={BOARD.removeIcon}
                strokeWidth={1.75}
              />
            )}
          </>
        )}
      </g>
    </g>
  );
}

function MapObjectMark({
  object,
  images,
  switchOn,
  style,
}: MapObjectMarkProps) {
  const p = px(object);

  if (isBoxObject(object.type)) {
    return (
      <image
        href={images.gem}
        x={p.x - GEM.width / 2}
        y={p.y + R * 0.03 - GEM.height * 0.49}
        width={GEM.width}
        height={GEM.height}
        style={style}
      />
    );
  }

  if (object.type === "SwitchToggle") {
    return (
      <g style={style}>
        <Icon
          icon={switchOn ? ToggleRightIcon : ToggleLeftIcon}
          at={p}
          size={R * 0.9}
          color={BOARD.icon}
        />
      </g>
    );
  }

  const icon = OBJECT_ICONS[object.type];

  if (!icon) {
    return null;
  }

  return (
    <g style={style}>
      <Icon icon={icon} at={p} size={R * 0.78} color={BOARD.icon} />
    </g>
  );
}

export function MissionBoard(props: MissionBoardProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");

  return <MissionBoardSvg {...props} id={id} />;
}

export function MissionBoardSvg({
  id,
  map,
  snapshot,
  marks,
  transition,
  teamIcons,
  teamColors,
  labels,
  images = defaultImages(),
  still = false,
  deployment = false,
}: MissionBoardSvgProps) {
  const duration = transition?.duration ?? 0;

  const hidden = new Set((snapshot?.hidden ?? []).map(hexKey));
  const hiddenAtStart = new Set(startHiddenTiles(map).map(hexKey));

  const objectIds = snapshot ? new Set(snapshot.objects) : null;
  const objects = map.objects.filter((o) => isOnBoard(objectIds, o));

  const switches = snapshot?.switches ?? {};
  const closed = closedTiles(objects, switches);

  const { beaconTiles, targetBadges } = beaconBadges(map, hidden, objectIds);

  const startTiles = new Set(
    map.objects.filter((o) => isStartObject(o.type)).map(hexKey),
  );

  const teamTiles = new Set(
    (snapshot?.echelons ?? []).flatMap((e) =>
      e
        ? [
            hexKey(e),
          ]
        : [],
    ),
  );

  const deployedAt = new Map<string, number>();

  if (deployment) {
    snapshot?.echelons.forEach((e, echelon) => {
      if (e && startTiles.has(hexKey(e))) {
        deployedAt.set(hexKey(e), echelon);
      }
    });
  }

  const tiles = new Map(
    map.tiles.map((t) => [
      hexKey(t),
      t,
    ]),
  );

  const ordered = [
    ...tiles.entries(),
  ].sort(([, a], [, b]) => px(a).y - px(b).y || px(a).x - px(b).x);

  const { minX, maxX, minY, maxY } = boardBounds(ordered.map(([, t]) => px(t)));

  const battles = battleMarks(marks);

  const present = new Map(
    (snapshot?.enemies ?? []).map((e) => [
      e.entityId,
      e,
    ]),
  );

  const before = new Map(
    (transition?.previous.enemies ?? []).map((e) => [
      e.entityId,
      e,
    ]),
  );

  const foughtAt = battleTiles(transition);
  const teleports = teleportOrigins(transition);
  const order = sequence(transition?.marks);
  const enemyRadius = enemyRadii(map, snapshot);

  const arrowColors = [
    ...new Set([
      ...(teamColors ?? []),
      attackTypeStyle(null).fill,
      BOARD.enemyArrow,
    ]),
  ];

  function teamColor(echelon: number) {
    return teamColors?.[echelon] ?? attackTypeStyle(null).fill;
  }

  function markerFor(color: string) {
    return `${id}-arrow-${arrowColors.indexOf(color)}`;
  }

  function enemyDelay(entityId: number) {
    return (order.enemies.get(entityId) ?? 0) * duration;
  }

  function echelonDelay(echelon: number) {
    const slot = order.echelons.get(echelon);

    if (slot !== undefined) {
      return (slot + 0.6) * duration;
    }

    return teleports.has(echelon) && order.enemies.size > 0
      ? order.evacuationSlot * duration
      : 0;
  }

  /** How far from a tile's center an arrow starts or ends, to clear what stands there. */
  function gapAt(c: HexCoord) {
    return teamTiles.has(hexKey(c))
      ? R * 0.84
      : (enemyRadius.get(hexKey(c)) ?? R * 0.15) + R * 0.06;
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`}
      {...(still
        ? {
            width: maxX - minX,
            height: maxY - minY,
            fontFamily: "Noto Sans",
          }
        : {
            className:
              "mx-auto block h-auto max-h-[max(18rem,calc(100vh-29rem))] w-full",
            style: {
              maxWidth: `${(maxX - minX) * MAX_SCALE}px`,
            },
          })}
      role="img"
      aria-label={labels.title}
    >
      <defs>
        <pattern
          id={`${id}-closed`}
          width="9"
          height="9"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="9" height="9" fill="#9fb4dd" />
          <line x1="0" y1="0" x2="0" y2="9" stroke="#6f84c0" strokeWidth="4" />
        </pattern>

        {arrowColors.map((color, i) => (
          <marker
            key={color}
            id={`${id}-arrow-${i}`}
            viewBox="0 0 10 10"
            refX="6"
            refY="5"
            markerWidth="3.5"
            markerHeight="3.5"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 z" fill={color} />
          </marker>
        ))}
      </defs>

      {ordered.map(([key, t]) => {
        const isHidden = hidden.has(key);
        const removed = isHidden && !hiddenAtStart.has(key);
        const beacon = beaconTiles.get(key)?.effect;
        const deployedEchelon = deployedAt.get(key);

        const isStart =
          startTiles.has(key) &&
          !teamTiles.has(key) &&
          objects.some((o) => isStartObject(o.type) && hexKey(o) === key);

        return (
          <BoardTile
            key={key}
            id={id}
            at={px(t)}
            kind={tileKind(isStart, beacon)}
            pending={isHidden && !removed}
            removed={removed}
            closed={closed.has(key)}
            beacon={beacon}
            deployColor={
              deployedEchelon === undefined ? null : teamColor(deployedEchelon)
            }
            duration={duration}
          />
        );
      })}

      {map.objects.map((o) => (
        <MapObjectMark
          key={o.entityId}
          object={o}
          images={images}
          switchOn={isSwitchOn(switches, o)}
          style={{
            opacity: isOnBoard(objectIds, o) && !hidden.has(hexKey(o)) ? 1 : 0,
            ...fade(duration, duration * 0.4),
          }}
        />
      ))}

      {[
        ...beaconTiles,
      ].map(([key, badge]) =>
        badge.number === undefined ? null : (
          <g
            key={`bm${key}`}
            style={{
              opacity: hidden.has(key) ? 0 : 1,
              ...fade(duration),
            }}
          >
            <BeaconMark badge={badge} at={offset(key, 0.52, 0.5)} />
          </g>
        ),
      )}

      {targetBadges.map(({ key, target, badge, index, shown }) => (
        <g
          key={`bt${key}`}
          style={{
            opacity: shown ? 1 : 0,
            ...fade(duration, duration * 0.3),
          }}
        >
          <BeaconMark
            badge={badge}
            at={offset(target, 0.52 - index * 0.5, -0.52)}
          />
        </g>
      ))}

      {map.units.map((unit) => {
        const now = present.get(unit.entityId);

        const at =
          now ??
          foughtAt.get(unit.entityId) ??
          before.get(unit.entityId) ??
          unit;

        return (
          <g
            key={unit.entityId}
            {...placed(
              at,
              duration,
              now ? 1 : 0,
              now ? 0 : duration * 0.6,
              enemyDelay(unit.entityId),
              still,
            )}
          >
            <EnemyShape unit={unit} labels={labels} images={images} />
          </g>
        );
      })}

      {[
        ...teleports,
      ].map(([echelon, from]) =>
        duration > 0 ? (
          <g
            key={`ghost${transition?.id}-${echelon}`}
            style={{
              ...placed(from, 0).style,
              animation: `${id}-fade-out ${duration * 0.4}ms ${EASE} ${echelonDelay(echelon)}ms forwards`,
            }}
          >
            <EchelonShape
              echelon={echelon}
              icon={teamIcons?.[echelon]}
              clipId={`${id}-ghost-${echelon}`}
              color={teamColor(echelon)}
            />
          </g>
        ) : null,
      )}

      {!still && (
        <style>{`@keyframes ${id}-fade-out { from { opacity: 1 } to { opacity: 0 } } @keyframes ${id}-fade-in { from { opacity: 0 } to { opacity: 1 } }`}</style>
      )}

      {snapshot?.echelons.map((e, i) => {
        const at = e ?? transition?.previous.echelons[i];

        return at ? (
          <EchelonToken
            key={`t${i}`}
            echelon={i}
            at={at}
            gone={!e}
            teleportId={teleports.has(i) ? (transition?.id ?? 0) : null}
            duration={duration}
            delay={echelonDelay(i)}
            icon={teamIcons?.[i]}
            clipId={`${id}-team-${i}`}
            color={teamColor(i)}
            fadeInName={`${id}-fade-in`}
            still={still}
            plate={!(e && deployedAt.has(hexKey(e)))}
          />
        ) : null;
      })}

      {marks?.enemy.map((e, i) =>
        e.from.x === e.to.x && e.from.y === e.to.y ? null : (
          <Arrow
            key={`e${i}`}
            from={e.from}
            to={e.to}
            startGap={gapAt(e.from)}
            endGap={gapAt(e.to)}
            color={BOARD.enemyArrow}
            dashed
            marker={markerFor(BOARD.enemyArrow)}
          />
        ),
      )}

      {marks?.player.map((a, i) => {
        if (a.type === "swap") {
          return (
            <Arrow
              key={`p${i}`}
              from={a.from}
              to={a.to}
              startGap={gapAt(a.from)}
              endGap={gapAt(a.to)}
              color={teamColor(a.echelon)}
              marker={markerFor(teamColor(a.echelon))}
              both
            />
          );
        }

        return (
          <Arrow
            key={`p${i}`}
            from={a.from}
            to={a.to}
            startGap={gapAt(a.from)}
            endGap={gapAt(a.to)}
            color={teamColor(a.echelon)}
            dashed={a.type === "teleport" || a.type === "evacuate"}
            curve={a.type === "teleport" || a.type === "evacuate"}
            marker={markerFor(teamColor(a.echelon))}
          />
        );
      })}

      {[
        ...battles,
      ].map(([key, kind]) => {
        const at = offset(key, -0.55, 0.45);

        return (
          <g key={`b${key}`}>
            <circle cx={at.x} cy={at.y} r={R * 0.28} fill="white" />

            <Icon
              icon={kind === "withdraw" ? FlagIcon : SwordsIcon}
              at={at}
              size={R * 0.38}
              color={kind === "withdraw" ? "#475569" : BOARD.enemyArrow}
            />
          </g>
        );
      })}
    </svg>
  );
}
