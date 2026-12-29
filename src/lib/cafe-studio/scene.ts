import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MOUSE,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  Scene,
  TOUCH,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { AdaptiveScale } from "@/lib/cafe-studio/adaptive-scale";
import { cafeAssets } from "@/lib/cafe-studio/assets";
import {
  type BatchInstance,
  type BatchRole,
  createOutlineMaterial,
  createOutlineUniforms,
  createTintUniforms,
  ModelBatch,
} from "@/lib/cafe-studio/batch";
import { CafeVisit, type VisitActivity } from "@/lib/cafe-studio/cafe-visit";
import { createEffectUniforms } from "@/lib/cafe-studio/effect-material";
import {
  FirstPerson,
  type FirstPersonCallbacks,
} from "@/lib/cafe-studio/first-person";
import { FrameMeter } from "@/lib/cafe-studio/frame-meter";
import {
  type CafeLayout,
  canPlace,
  clampSpot,
  FLOOR_SIZE,
  type PieceIndex,
  type PlacedPiece,
  placedRect,
  placedSize,
  type Spot,
  surfaceSize,
  surfacesOf,
} from "@/lib/cafe-studio/layout";
import { type Model, ModelLibrary } from "@/lib/cafe-studio/model";
import { FULL_SHADOW_SIZE, type SceneQuality } from "@/lib/cafe-studio/quality";
import { RigLibrary } from "@/lib/cafe-studio/rig";
import {
  CARRY_MARGIN,
  CELL,
  DEGREE,
  pieceMatrix,
  ROOM,
  SUN_DIRECTION,
  SURFACE_PLANES,
  surfacePoint,
  toCells,
  turnAround,
  WALL,
} from "@/lib/cafe-studio/room-space";
import { TextureLibrary } from "@/lib/cafe-studio/textures";
import type { Cell } from "@/lib/cafe-studio/walk-grid";
import { headingTo } from "@/lib/cafe-studio/walker";
import type {
  CafePiece,
  CafeSurface,
  StudentModel,
} from "@/lib/game-data/contract";
import { studentModelAssets } from "@/lib/student-models";

const CORNER_OFFSET = 0.15;
const CEILING_COLOR = "#f3e9f1";

// Just enough to keep flat things from flickering through each other
const FOOTPRINT_HEIGHT = 0.02;
const GRID_HEIGHT = 0.012;

/** In linear colors, measured in the game. */
const SHADOW_COLOR = [
  0.73,
  0.75,
  0.84,
] as const;

const FIELD_OF_VIEW = 22;
const VIEW_MARGIN = 0.94;
const MAX_PIXEL_RATIO = 2;
const DRAG_THRESHOLD = 5;

// The camera stays on the open side of the room
const MIN_AZIMUTH = 92 * DEGREE;
const MAX_AZIMUTH = 178 * DEGREE;
const MIN_POLAR = 12 * DEGREE;
const MAX_POLAR = 84 * DEGREE;
const DEFAULT_AZIMUTH = 135 * DEGREE;
const DEFAULT_POLAR = 58 * DEGREE;
const TOP_AZIMUTH = 90 * DEGREE;
const TOP_POLAR = 0.001;

const VALID_COLOR = "#22c55e";
const INVALID_COLOR = "#ef4444";
const PLACEHOLDER_COLOR = "#8aa0b8";

// The game's own pulse, measured from a recording
const PULSE_MS = 1720;

const STILL_TINT = 0.75;

const VALID_TINT = {
  scale: new Vector3(0.68, 0.87, 0.78),
  offset: new Vector3(0.07, 0.2, 0.12),
};

// The game's tint with red and green swapped
const INVALID_TINT = {
  scale: new Vector3(0.87, 0.68, 0.78),
  offset: new Vector3(0.2, 0.07, 0.12),
};

const PREVIEW_KEY = "preview";

const STUDENT_TOUCH_RADIUS = 0.42;

// How far furniture may overlap a student who's close to it
const STUDENT_COVER = 0.35;

const MAX_FRAME_SECONDS = 0.1;

// Skips every second frame of a 120 Hz screen. A limit of exactly 60 a second would stutter
// on screens between the two.
const MIN_FRAME_MS = 9;
const IDLE_FRAME_MS = 32;

// Things move too little in this time for anyone to notice that their shadows are behind
const SHADOW_MS = 45;

const REST_MS = 250;

const SHADOW_BLUR = 3;
const SHADOW_NORMAL_BIAS = 0.02;

const TAP_REACH = 1.8;

const CARRY_HEIGHT = 0.5;

export type CafeView = "angled" | "top" | "first-person";

export type CafeSceneCallbacks = FirstPersonCallbacks & {
  onSelect?: (key: string | null) => void;
  onMove?: (key: string, spot: Spot) => void;
  onActivity?: (activity: VisitActivity) => void;
  onHeadpat?: (characterId: number, view: CafeView) => void;
  onPickUp?: (characterId: number, view: CafeView) => void;
};

export type CafeSceneState = {
  layout: CafeLayout;
  selectedKey: string | null;
  isEditable: boolean;
  /** Null when there's only furniture. */
  students: StudentModel[] | null;
};

type Preview = {
  piece: CafePiece;
  /** The placed piece being moved, or null for one that's new. */
  key: string | null;
  spot: Spot;
  valid: boolean;
};

type Drag = {
  placed: PlacedPiece;
  piece: CafePiece;
  pointerId: number;
  start: Vector2;
  /** From the piece's first cell to where it was grabbed, in cells. */
  grab: Vector2;
  moving: boolean;
};

type Carry = {
  characterId: number;
  pointerId: number;
  start: Vector2;
  grabHeight: number;
  isUp: boolean;
};

type SurfaceHit = {
  surface: CafeSurface;
  x: number;
  y: number;
  distance: number;
};

function isSamePreview(a: Preview | null, b: Preview | null) {
  if (!a || !b) {
    return a === b;
  }

  return (
    a.piece === b.piece &&
    a.key === b.key &&
    a.valid === b.valid &&
    a.spot.surface === b.spot.surface &&
    a.spot.x === b.spot.x &&
    a.spot.y === b.spot.y &&
    a.spot.rotation === b.spot.rotation
  );
}

function placeholderMatrix(piece: CafePiece, spot: Spot) {
  const { x, y, width, depth } = placedRect(piece, spot);
  const height = Math.max(0.1, piece.kind === "rug" ? 0 : piece.height) * CELL;

  const center = surfacePoint(
    spot.surface,
    x + width / 2,
    y + depth / 2,
    height / 2,
  );

  const sizes: Record<CafeSurface, Vector3> = {
    floor: new Vector3(width * CELL, height, depth * CELL),
    left: new Vector3(width * CELL, depth * CELL, height),
    right: new Vector3(height, depth * CELL, width * CELL),
  };

  return new Matrix4().compose(center, new Quaternion(), sizes[spot.surface]);
}

function tileMatrices(piece: CafePiece) {
  const matrices: Matrix4[] = [];

  // A tile's origin is the middle of its first cell
  for (let y = 0; y < FLOOR_SIZE; y += piece.depth) {
    for (let x = 0; x < FLOOR_SIZE; x += piece.width) {
      matrices.push(
        new Matrix4().setPosition(surfacePoint("floor", x + 0.5, y + 0.5)),
      );
    }
  }

  return matrices;
}

function panelMatrices(piece: CafePiece, surface: CafeSurface) {
  const matrices: Matrix4[] = [];

  for (let x = 0; x < FLOOR_SIZE; x += piece.width) {
    matrices.push(new Matrix4().setPosition(surfacePoint(surface, x + 0.5, 0)));
  }

  return matrices;
}

function opposite(matrix: Matrix4) {
  return new Matrix4()
    .compose(new Vector3(ROOM, 0, -ROOM), turnAround(180), new Vector3(1, 1, 1))
    .multiply(matrix);
}

function createCeiling() {
  const ceiling = new Mesh(
    new PlaneGeometry(ROOM + CELL, ROOM + CELL),
    new MeshBasicMaterial({
      color: CEILING_COLOR,
    }),
  );

  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(ROOM / 2, WALL, -ROOM / 2);
  ceiling.visible = false;

  return ceiling;
}

function gridLines(surfaces: CafeSurface[]) {
  const points: Vector3[] = [];

  for (const surface of surfaces) {
    const { width, depth } = surfaceSize(surface);

    for (let x = 0; x <= width; x++) {
      points.push(
        surfacePoint(surface, x, 0, GRID_HEIGHT),
        surfacePoint(surface, x, depth, GRID_HEIGHT),
      );
    }

    for (let y = 0; y <= depth; y++) {
      points.push(
        surfacePoint(surface, 0, y, GRID_HEIGHT),
        surfacePoint(surface, width, y, GRID_HEIGHT),
      );
    }
  }

  const lines = new LineSegments(
    new BufferGeometry().setFromPoints(points),
    new LineBasicMaterial({
      color: "#000000",
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
  );

  lines.visible = false;

  return lines;
}

export class CafeScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 200);
  private readonly controls: OrbitControls;
  private readonly raycaster = new Raycaster();
  private readonly models = new Group();
  private readonly outlineUniforms = createOutlineUniforms();
  private readonly effectUniforms = createEffectUniforms();
  private readonly tint = createTintUniforms();
  private readonly outline = createOutlineMaterial(
    this.outlineUniforms,
    this.tint,
  );
  private readonly batches = new Map<string, ModelBatch>();
  private hasScrollingPieces = false;
  private readonly library: ModelLibrary;
  private readonly rigs: RigLibrary;
  private readonly studentRigs: RigLibrary;
  private readonly sun: DirectionalLight;
  private readonly resolution = new AdaptiveScale();
  private readonly meter: FrameMeter | null;

  private readonly abort = new AbortController();
  private readonly reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );
  private readonly floorGrid = gridLines([
    "floor",
  ]);
  private readonly wallGrid = gridLines([
    "left",
    "right",
  ]);
  private readonly footprint = new Mesh(
    new PlaneGeometry(),
    new MeshBasicMaterial({
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      side: 2,
    }),
  );
  private readonly placeholders = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    new MeshBasicMaterial({
      color: PLACEHOLDER_COLOR,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
    1024,
  );

  private readonly ceiling = createCeiling();

  private state: CafeSceneState;
  private visit: CafeVisit | null = null;
  private firstPerson: FirstPerson | null = null;
  private lastFrame = 0;
  private drawnAt = 0;
  private busyAt = 0;
  private shadowsAt = 0;
  private hadShadows = false;
  private areShadowsStale = false;
  private isStale = false;
  private isChanged = false;
  private isContinuous = false;
  private preview: Preview | null = null;
  private drag: Drag | null = null;
  private carry: Carry | null = null;

  private landing: Cell | null = null;

  private pressed: Vector2 | null = null;
  private view: CafeView = "angled";
  private frame = 0;
  private highlightedKey: string | null = null;
  private pulseStart = 0;
  private fitted = true;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly index: PieceIndex,
    initial: CafeSceneState,
    private readonly quality: SceneQuality,
    private readonly callbacks: CafeSceneCallbacks,
  ) {
    this.state = initial;

    const { hasFurnitureOutlines, halvesTextures, maxUnusedModels } = quality;

    const textures = new TextureLibrary(cafeAssets, {
      halves: halvesTextures,
    });

    this.library = new ModelLibrary({
      textures,
      hasFurnitureOutlines,
      maxUnusedModels,
      onLoad: () => this.sync(),
    });

    this.rigs = new RigLibrary(cafeAssets, textures, hasFurnitureOutlines);

    this.studentRigs = new RigLibrary(
      studentModelAssets,
      new TextureLibrary(studentModelAssets, {
        halves: halvesTextures,
      }),
      hasFurnitureOutlines,
    );

    this.renderer = new WebGLRenderer({
      canvas,
      antialias: quality.isAntialiased,
      alpha: true,
      stencil: true,
    });

    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.setClearColor(new Color("#000000"), 0);

    this.meter =
      process.env.NODE_ENV === "development"
        ? new FrameMeter(this.renderer)
        : null;

    this.sun = this.addLights();

    this.placeholders.frustumCulled = false;
    this.footprint.visible = false;
    this.footprint.renderOrder = 1;

    this.scene.add(
      this.models,
      this.placeholders,
      this.footprint,
      this.floorGrid,
      this.wallGrid,
      this.ceiling,
    );

    // Before the camera's own listeners, so grabbing a piece can stop them
    this.listen();
    this.controls = new OrbitControls(this.camera, canvas);

    this.controls.addEventListener("change", () => this.render());

    this.controls.addEventListener("start", () => {
      this.fitted = false;
    });

    this.setUpControls();
    this.fit();
    this.update(initial);
  }

  update(state: CafeSceneState) {
    this.state = state;
    this.syncVisit();
    this.sync();
  }

  resize(width: number, height: number) {
    this.resolution.retry();
    this.renderer.setSize(width, height, false);
    this.outlineUniforms.resolution.value.set(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.syncFirstPersonCamera();

    if (this.fitted) {
      this.fit();
    }

    // Right away, since a new size clears the canvas
    this.draw(this.pixelRatio);
    this.drawnAt = performance.now();
    this.requestFrame();
  }

  focus() {
    this.canvas.focus({
      preventScroll: true,
    });
  }

  readStats() {
    return this.meter?.read() ?? null;
  }

  setView(view: CafeView) {
    this.cancel();
    this.view = view;
    this.resolution.retry();
    this.syncFirstPerson();
    this.setUpControls();
    this.fit();
    this.sync();
  }

  headpat() {
    this.firstPerson?.pat();
  }

  toggleCarry() {
    this.firstPerson?.toggleCarry();
  }

  toggleNoclip() {
    this.firstPerson?.toggleNoclip();
  }

  zoom(factor: number) {
    const offset = this.camera.position.clone().sub(this.controls.target);

    offset.setLength(
      Math.max(
        this.controls.minDistance,
        Math.min(this.controls.maxDistance, offset.length() * factor),
      ),
    );

    this.camera.position.copy(this.controls.target).add(offset);
    this.fitted = false;
    this.controls.update();
    this.render();
  }

  resetView() {
    this.fit();
    this.render();
  }

  previewNew(piece: CafePiece, clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();

    const over =
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom;

    const size = placedSize(piece, {
      rotation: 0,
    });

    const spot = over
      ? this.spotAt(
          piece,
          0,
          this.pointer(clientX, clientY),
          new Vector2(size.width / 2, size.depth / 2),
        )
      : null;

    this.setPreview(piece, null, spot);
  }

  /** Ends `previewNew`, with where the piece can go. */
  dropNew() {
    const spot = this.preview?.valid ? this.preview.spot : null;

    this.preview = null;
    this.sync();

    return spot;
  }

  capture() {
    const { state } = this;

    this.update({
      ...state,
      selectedKey: null,
    });

    this.shadowsAt = 0;
    this.hadShadows = false;
    this.draw(this.fullPixelRatio);

    const picture = this.canvas.toDataURL("image/png");

    this.update(state);

    return picture;
  }

  dispose() {
    this.abort.abort();
    cancelAnimationFrame(this.frame);
    this.controls.dispose();
    this.firstPerson?.dispose();
    this.visit?.dispose();

    for (const batch of this.batches.values()) {
      batch.dispose();
    }

    this.batches.clear();
    this.library.dispose();
    this.outline.dispose();
    this.placeholders.dispose();
    this.sun.dispose();

    for (const { geometry, material } of [
      this.placeholders,
      this.footprint,
      this.floorGrid,
      this.wallGrid,
      this.ceiling,
    ]) {
      geometry.dispose();
      material.dispose();
    }

    this.renderer.dispose();
  }

  private addLights() {
    const shadow = new Color(...SHADOW_COLOR);
    const sun = new DirectionalLight(new Color(1, 1, 1).sub(shadow));
    const { shadowMapSize } = this.quality;
    const shadowScale = shadowMapSize / FULL_SHADOW_SIZE;
    const { target } = sun;

    target.position.set(ROOM / 2, 0, -ROOM / 2);

    sun.position
      .copy(target.position)
      .addScaledVector(SUN_DIRECTION, ROOM * 1.6);

    // Lit floors get the color of their texture: surfaces give back a π-th of the light
    sun.intensity = Math.PI / SUN_DIRECTION.y;
    sun.castShadow = true;
    sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    sun.shadow.radius = SHADOW_BLUR * shadowScale;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = SHADOW_NORMAL_BIAS / shadowScale;

    const { camera } = sun.shadow;

    camera.left = -ROOM * 0.85;
    camera.right = ROOM * 0.85;
    camera.top = ROOM * 0.85;
    camera.bottom = -ROOM * 0.85;
    camera.near = 1;
    camera.far = ROOM * 4;

    this.scene.add(new AmbientLight(shadow, Math.PI), sun, target);

    return sun;
  }

  private syncVisit() {
    const { students, layout } = this.state;

    if (!students) {
      this.letGo();
      this.visit?.dispose();
      this.visit = null;
      this.syncLanding(null);
      this.canvas.style.cursor = "";
    } else {
      if (!this.visit) {
        this.resolution.retry();
      }

      this.visit ??= new CafeVisit({
        parent: this.scene,
        furnitureLibrary: this.rigs,
        studentLibrary: this.studentRigs,
        index: this.index,
        outline: this.outlineUniforms,
        effects: this.effectUniforms,
        wanders: () => !this.reducedMotion.matches,
        onChange: () => {
          this.callbacks.onActivity?.(this.visit?.activity ?? new Map());
          this.sync();
        },
      });

      this.visit.update(layout, students);
    }

    this.syncFirstPerson();
  }

  private syncFirstPerson() {
    const { visit } = this;
    const isWanted = this.view === "first-person" && visit !== null;

    this.ceiling.visible = isWanted;

    if (!isWanted) {
      this.firstPerson?.dispose();
      this.firstPerson = null;
    } else if (!this.firstPerson) {
      this.firstPerson = new FirstPerson({
        canvas: this.canvas,
        room: () => ({
          grid: visit.walkGrid,
          bystanders: visit.bystanders,
        }),
        onPat: (characterId) => this.pat(characterId),
        onPickUp: (characterId) => this.pickUp(characterId),
        onCarry: (characterId, at) => visit.carry(characterId, at),
        onSetDown: (characterId) => visit.setDown(characterId),
        onTap: (clientX, clientY) => this.tap(clientX, clientY),
        onStick: this.callbacks.onStick,
        onReach: this.callbacks.onReach,
        onHold: this.callbacks.onHold,
        onNoclip: this.callbacks.onNoclip,
      });

      this.syncFirstPersonCamera();
    }
  }

  private syncFirstPersonCamera() {
    const camera = this.firstPerson?.camera;

    if (camera) {
      camera.aspect = this.camera.aspect;
      camera.updateProjectionMatrix();
    }
  }

  private get shownCamera() {
    return this.firstPerson?.camera ?? this.camera;
  }

  private setUpControls() {
    const { controls } = this;
    const top = this.view === "top";

    controls.enabled = this.firstPerson === null;
    controls.enableDamping = false;
    controls.enableRotate = !top;
    controls.screenSpacePanning = true;
    controls.zoomToCursor = true;
    controls.minDistance = 6;
    controls.maxDistance = 90;
    controls.minAzimuthAngle = top ? TOP_AZIMUTH : MIN_AZIMUTH;
    controls.maxAzimuthAngle = top ? TOP_AZIMUTH : MAX_AZIMUTH;
    controls.minPolarAngle = top ? TOP_POLAR : MIN_POLAR;
    controls.maxPolarAngle = top ? TOP_POLAR : MAX_POLAR;

    controls.mouseButtons = {
      LEFT: top ? MOUSE.PAN : MOUSE.ROTATE,
      MIDDLE: MOUSE.PAN,
      RIGHT: MOUSE.PAN,
    };

    controls.touches = {
      ONE: top ? TOUCH.PAN : TOUCH.ROTATE,
      TWO: TOUCH.DOLLY_PAN,
    };
  }

  private fit() {
    const top = this.view === "top";
    const polar = top ? TOP_POLAR : DEFAULT_POLAR;
    const target = new Vector3(ROOM / 2, top ? 0 : WALL * 0.35, -ROOM / 2);

    const direction = new Vector3().setFromSphericalCoords(
      1,
      polar,
      top ? TOP_AZIMUTH : DEFAULT_AZIMUTH,
    );

    const corners = [
      0,
      ROOM,
    ].flatMap((x) =>
      [
        0,
        -ROOM,
      ].flatMap((z) =>
        x === ROOM && z === -ROOM
          ? [
              new Vector3(x, 0, z),
            ]
          : [
              new Vector3(x, 0, z),
              new Vector3(x, WALL, z),
            ],
      ),
    );

    let near = 5;
    let far = 200;

    for (let step = 0; step < 24; step++) {
      const distance = (near + far) / 2;

      this.camera.position
        .copy(target)
        .add(direction.clone().multiplyScalar(distance));

      this.camera.lookAt(target);
      this.camera.updateMatrixWorld();

      const visible = corners.every((corner) => {
        const { x, y } = corner.clone().project(this.camera);

        return Math.max(Math.abs(x), Math.abs(y)) <= VIEW_MARGIN;
      });

      if (visible) {
        far = distance;
      } else {
        near = distance;
      }
    }

    this.controls.target.copy(target);
    this.controls.maxDistance = Math.max(60, far * 1.4);
    this.controls.update();
    this.fitted = true;
  }

  private get hasStudents() {
    return (this.state.students ?? []).length > 0;
  }

  private get fullPixelRatio() {
    return Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio);
  }

  private get pixelRatio() {
    return this.fullPixelRatio * this.resolution.scale;
  }

  private render() {
    this.isChanged = true;
    this.requestFrame();
  }

  private requestFrame() {
    // Disposing the first person view can still change the room
    if (this.frame === 0 && !this.abort.signal.aborted) {
      this.frame = requestAnimationFrame((now) => this.onFrame(now));
    }
  }

  private onFrame(now: number) {
    this.frame = 0;

    const isBusy =
      this.isChanged ||
      this.areShadowsStale ||
      this.firstPerson !== null ||
      this.hasStudents;

    const isAnimated =
      (this.highlightedKey !== null || this.hasScrollingPieces) &&
      !this.reducedMotion.matches;

    if (isBusy) {
      this.busyAt = now;
    }

    const isResting = now - this.busyAt > REST_MS;
    const ratio = isResting ? this.fullPixelRatio : this.pixelRatio;
    const isResized = ratio !== this.renderer.getPixelRatio();
    const minBusyFrame = this.quality.limitsFrameRate ? MIN_FRAME_MS : 0;
    const minFrame = isBusy ? minBusyFrame : IDLE_FRAME_MS;
    const gap = now - this.drawnAt;

    if (!isBusy) {
      this.isContinuous = false;
    }

    if ((isBusy || isAnimated || isResized) && gap >= minFrame) {
      this.drawMeasured(ratio, this.isContinuous ? gap : null);
      this.drawnAt = now;
      this.isContinuous = isBusy;
    }

    // One frame more than needed, which tells a pause from a slow frame
    if (
      isBusy ||
      isAnimated ||
      this.renderer.getPixelRatio() !== this.fullPixelRatio
    ) {
      this.requestFrame();
    }
  }

  private drawMeasured(pixelRatio: number, gap: number | null) {
    if (gap !== null && this.quality.adaptsResolution) {
      this.resolution.add(gap);
    }

    if (this.meter) {
      this.meter.measure(gap, () => this.draw(pixelRatio));
    } else {
      this.draw(pixelRatio);
    }
  }

  private draw(pixelRatio: number) {
    this.advance();

    if (this.isStale) {
      this.syncPieces();
    }

    this.isChanged = false;
    this.tint.tintStrength.value = this.pulse();

    if (pixelRatio !== this.renderer.getPixelRatio()) {
      this.renderer.setPixelRatio(pixelRatio);
    }

    const hasShadows = this.areShadowsDue();

    this.renderer.shadowMap.needsUpdate = hasShadows;
    this.hadShadows = hasShadows;

    if (hasShadows) {
      this.areShadowsStale = false;
      this.shadowsAt = performance.now();
    }

    this.renderer.render(this.scene, this.shownCamera);

    return hasShadows;
  }

  private areShadowsDue() {
    return (
      (this.areShadowsStale || this.hasStudents) &&
      !this.hadShadows &&
      performance.now() - this.shadowsAt >= SHADOW_MS
    );
  }

  private advance() {
    const now = performance.now();

    // Tabs in the background don't get any frames
    const delta = Math.min(MAX_FRAME_SECONDS, (now - this.lastFrame) / 1000);

    this.lastFrame = now;

    if (!this.reducedMotion.matches) {
      this.effectUniforms.time.value += delta;
    }

    if (this.visit) {
      this.visit.advance(delta);
      this.firstPerson?.advance(delta);
      this.syncLanding(this.visit.landing);
    }
  }

  private syncLanding(landing: Cell | null) {
    if (landing?.x !== this.landing?.x || landing?.y !== this.landing?.y) {
      this.landing = landing;
      this.syncFootprint();
    }
  }

  private pulse() {
    if (this.reducedMotion.matches) {
      return STILL_TINT;
    }

    const turns = (performance.now() - this.pulseStart) / PULSE_MS;

    return (1 - Math.cos(turns * 2 * Math.PI)) / 2;
  }

  private highlight(key: string | null) {
    const { scale, offset } =
      this.preview?.valid === false ? INVALID_TINT : VALID_TINT;

    this.tint.tintScale.value.copy(scale);
    this.tint.tintOffset.value.copy(offset);

    if (key !== this.highlightedKey) {
      this.highlightedKey = key;
      this.pulseStart = performance.now();
    }
  }

  private model(name: string | null | undefined) {
    return name ? this.library.get(name) : null;
  }

  private shownPieces(): PlacedPiece[] {
    const { preview } = this;
    const { pieces } = this.state.layout;

    if (!preview) {
      return pieces;
    }

    const { key, piece, spot } = preview;

    if (key) {
      return pieces.map((placed) =>
        placed.key === key
          ? {
              ...placed,
              ...spot,
            }
          : placed,
      );
    }

    return [
      ...pieces,
      {
        ...spot,
        key: PREVIEW_KEY,
        pieceId: piece.id,
      },
    ];
  }

  /** Models load one by one and pointers move often, so the next frame updates the room once. */
  private sync() {
    this.isStale = true;
    this.render();
  }

  private syncPieces() {
    this.isStale = false;

    const wanted = new Map<
      string,
      {
        model: Model;
        role: BatchRole;
        instances: BatchInstance[];
      }
    >();

    const boxes: Matrix4[] = [];
    const used = new Set<string>();

    function add(
      name: string,
      model: Model,
      role: BatchRole,
      instance: BatchInstance,
    ) {
      const id = `${role}:${name}`;
      const batch = wanted.get(id);

      if (batch) {
        batch.instances.push(instance);
      } else {
        wanted.set(id, {
          model,
          role,
          instances: [
            instance,
          ],
        });
      }
    }

    const selectedKey = this.preview
      ? (this.preview.key ?? PREVIEW_KEY)
      : this.state.selectedKey;

    this.highlight(selectedKey);

    const movingPieces = this.visit?.movingPieces;

    for (const placed of this.shownPieces()) {
      const piece = this.index.get(placed.pieceId);

      if (!piece || movingPieces?.has(placed.key)) {
        continue;
      }

      const name = piece.models.main;
      const model = this.model(name);

      if (name) {
        used.add(name);
      }

      if (name && model) {
        add(name, model, piece.kind === "rug" ? "room" : "piece", {
          key: placed.key,
          matrix: pieceMatrix(piece, placed),
          highlighted: placed.key === selectedKey,
        });
      } else {
        boxes.push(placeholderMatrix(piece, placed));
      }
    }

    for (const { name, matrices, isWall } of this.roomTiles()) {
      const model = this.model(name);

      const shown = this.firstPerson
        ? [
            ...matrices,
            ...(isWall ? matrices.map(opposite) : []),
          ]
        : matrices;

      if (name) {
        used.add(name);
      }

      for (const matrix of model && name ? shown : []) {
        add(name as string, model as Model, "room", {
          key: null,
          matrix,
          highlighted: false,
        });
      }
    }

    for (const [id, batch] of this.batches) {
      if (!wanted.has(id)) {
        batch.dispose();
        this.batches.delete(id);
      }
    }

    for (const [id, { model, role, instances }] of wanted) {
      let batch = this.batches.get(id);

      if (!batch) {
        batch = new ModelBatch(
          model,
          role,
          role === "piece" ? this.outline : null,
          this.tint,
          this.effectUniforms,
          this.models,
        );

        this.batches.set(id, batch);
      }

      batch.set(instances);
    }

    this.hasScrollingPieces = [
      ...this.batches.values(),
    ].some((batch) => batch.isScrolling);

    this.library.trim(used);

    this.placeholders.count = boxes.length;

    boxes.forEach((matrix, index) => {
      this.placeholders.setMatrixAt(index, matrix);
    });

    this.placeholders.instanceMatrix.needsUpdate = true;

    this.areShadowsStale = true;
    this.syncFootprint();
  }

  private roomTiles() {
    const { room } = this.state.layout;
    const floor = this.index.get(room.floor ?? 0);
    const wallpaper = this.index.get(room.wallpaper ?? 0);

    return [
      ...(floor
        ? [
            {
              name: floor.models.main,
              matrices: tileMatrices(floor),
              isWall: false,
            },
          ]
        : []),
      ...(wallpaper
        ? [
            {
              name: wallpaper.models.main,
              matrices: panelMatrices(wallpaper, "right"),
              isWall: true,
            },
            {
              name: wallpaper.models.left,
              matrices: panelMatrices(wallpaper, "left"),
              isWall: true,
            },
            {
              name: wallpaper.models.corner,
              matrices: [
                new Matrix4().setPosition(-CORNER_OFFSET, 0, CORNER_OFFSET),
              ],
              isWall: true,
            },
          ]
        : []),
    ];
  }

  private shownFootprint() {
    if (this.landing) {
      return {
        surface: "floor" as const,
        rect: {
          ...this.landing,
          width: 1,
          depth: 1,
        },
        color: VALID_COLOR,
      };
    }

    if (this.preview) {
      const { piece, spot } = this.preview;

      return {
        surface: spot.surface,
        rect: placedRect(piece, spot),
        color: this.preview.valid ? VALID_COLOR : INVALID_COLOR,
      };
    }

    const selected = this.state.layout.pieces.find(
      ({ key }) => key === this.state.selectedKey,
    );

    const piece = selected && this.index.get(selected.pieceId);

    return piece
      ? {
          surface: selected.surface,
          rect: placedRect(piece, selected),
          color: VALID_COLOR,
        }
      : null;
  }

  private syncFootprint() {
    const shown = this.shownFootprint();
    const surface = shown?.surface;

    this.footprint.visible = shown !== null;
    this.floorGrid.visible = surface === "floor" && !this.firstPerson;
    this.wallGrid.visible = surface === "left" || surface === "right";

    if (!shown) {
      return;
    }

    const { x, y, width, depth } = shown.rect;

    const corners = [
      surfacePoint(shown.surface, x, y, FOOTPRINT_HEIGHT),
      surfacePoint(shown.surface, x + width, y, FOOTPRINT_HEIGHT),
      surfacePoint(shown.surface, x, y + depth, FOOTPRINT_HEIGHT),
      surfacePoint(shown.surface, x + width, y + depth, FOOTPRINT_HEIGHT),
    ];

    const positions = this.footprint.geometry.getAttribute("position");

    corners.forEach((corner, index) => {
      positions.setXYZ(index, corner.x, corner.y, corner.z);
    });

    positions.needsUpdate = true;

    this.footprint.geometry.computeBoundingSphere();
    this.footprint.material.color.set(shown.color);
  }

  private pointer(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();

    return new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((clientY - rect.top) / rect.height) * 2,
    );
  }

  private get isEditable() {
    return this.state.isEditable && this.visit === null;
  }

  private pat(characterId: number) {
    if (this.visit?.pat(characterId, this.shownCamera.position)) {
      this.callbacks.onHeadpat?.(characterId, this.view);
    }
  }

  private pickUp(characterId: number) {
    const isUp = this.visit?.pickUp(characterId) ?? false;

    if (isUp) {
      this.callbacks.onPickUp?.(characterId, this.view);
    }

    return isUp;
  }

  private carryTo({ characterId, grabHeight }: Carry, pointer: Vector2) {
    this.raycaster.setFromCamera(pointer, this.camera);

    const point = this.raycaster.ray.intersectPlane(
      new Plane(new Vector3(0, 1, 0), -(grabHeight + CARRY_HEIGHT)),
      new Vector3(),
    );

    // Above the horizon, they stay where they are
    if (!point) {
      return;
    }

    const { x, z } = this.camera.getWorldDirection(new Vector3());

    const isHeld = this.visit?.carry(characterId, {
      x: MathUtils.clamp(point.x, CARRY_MARGIN, ROOM - CARRY_MARGIN),
      z: MathUtils.clamp(point.z, CARRY_MARGIN - ROOM, -CARRY_MARGIN),
      height: CARRY_HEIGHT,
      heading: headingTo(-x, -z),
    });

    if (!isHeld) {
      this.cancel();
    }
  }

  private pickStudent(clientX: number, clientY: number, radius?: number) {
    const pointer = this.pointer(clientX, clientY);

    this.raycaster.setFromCamera(pointer, this.shownCamera);

    const student = this.visit?.pick(this.raycaster.ray, radius);

    if (!student) {
      return null;
    }

    const covering = this.pick(pointer);

    return covering && covering.distance + STUDENT_COVER < student.distance
      ? null
      : student;
  }

  private tap(clientX: number, clientY: number) {
    const student = this.pickStudent(clientX, clientY, STUDENT_TOUCH_RADIUS);

    if (student && (!this.firstPerson || student.distance < TAP_REACH)) {
      this.pat(student.characterId);
    }
  }

  private pick(pointer: Vector2) {
    this.raycaster.setFromCamera(pointer, this.shownCamera);

    const batches = [
      ...this.batches.values(),
    ];

    const [hit] = batches
      .flatMap((batch) =>
        this.raycaster.intersectObjects(batch.pickable, false).map((found) => ({
          distance: found.distance,
          key: batch.keyOf(found.instanceId ?? -1),
        })),
      )
      .filter(({ key }) => key !== null)
      .sort((a, b) => a.distance - b.distance);

    return hit ?? null;
  }

  private hitSurface(
    pointer: Vector2,
    surface: CafeSurface,
  ): SurfaceHit | null {
    this.raycaster.setFromCamera(pointer, this.camera);

    const point = this.raycaster.ray.intersectPlane(
      SURFACE_PLANES[surface],
      new Vector3(),
    );

    if (!point) {
      return null;
    }

    const cell = toCells(surface, point);

    return {
      surface,
      x: cell.x,
      y: cell.y,
      distance: point.distanceTo(this.camera.position),
    };
  }

  /** Where a piece goes when it's held at `grab` under the pointer. */
  private spotAt(
    piece: CafePiece,
    rotation: number,
    pointer: Vector2,
    grab: Vector2,
  ): Spot | null {
    const hits = surfacesOf(piece).flatMap(
      (surface) => this.hitSurface(pointer, surface) ?? [],
    );

    // Over the corner, the wall whose plane is hit within the room wins
    const hit =
      hits.find(({ x }) => x >= 0 && x <= FLOOR_SIZE) ??
      hits.sort((a, b) => a.distance - b.distance)[0];

    if (!hit) {
      return null;
    }

    return clampSpot(piece, {
      surface: hit.surface,
      x: Math.round(hit.x - grab.x),
      y: Math.round(hit.y - grab.y),
      rotation,
    });
  }

  private setPreview(piece: CafePiece, key: string | null, spot: Spot | null) {
    const preview = spot && {
      piece,
      key,
      spot,
      valid: canPlace(
        this.state.layout.pieces,
        this.index,
        piece,
        spot,
        key ?? undefined,
      ),
    };

    if (!isSamePreview(this.preview, preview)) {
      this.preview = preview;
      this.sync();
    }
  }

  private listen() {
    const options = {
      signal: this.abort.signal,
    };

    const { canvas } = this;

    canvas.addEventListener("pointerdown", (e) => this.onDown(e), options);
    canvas.addEventListener("pointermove", (e) => this.onMove(e), options);
    canvas.addEventListener("pointerup", (e) => this.onUp(e), options);
    canvas.addEventListener("pointercancel", () => this.cancel(), options);
    canvas.addEventListener("pointermove", (e) => this.onHover(e), options);

    // After a crash of the graphics driver, or when the browser gave the memory away
    canvas.addEventListener(
      "webglcontextrestored",
      () => {
        this.areShadowsStale = true;
        this.render();
      },
      options,
    );

    this.reducedMotion.addEventListener("change", () => this.render(), options);

    canvas.addEventListener(
      "wheel",
      () => {
        this.fitted = false;
      },
      {
        ...options,
        passive: true,
      },
    );
  }

  private onHover(event: PointerEvent) {
    if (
      !this.visit ||
      this.firstPerson ||
      this.carry?.isUp ||
      event.pointerType !== "mouse"
    ) {
      return;
    }

    const student =
      event.buttons === 0 && this.pickStudent(event.clientX, event.clientY);

    this.canvas.style.cursor = student ? "grab" : "";
  }

  private onDown(event: PointerEvent) {
    if (this.firstPerson) {
      return;
    }

    if (!event.isPrimary) {
      // A second finger moves the camera, not the piece
      this.cancel();

      return;
    }

    if (event.button !== 0) {
      return;
    }

    const pointer = this.pointer(event.clientX, event.clientY);

    this.pressed = new Vector2(event.clientX, event.clientY);

    if (this.visit) {
      this.press(event, this.pressed);

      return;
    }

    const key = this.isEditable ? this.pick(pointer)?.key : null;
    const placed = this.state.layout.pieces.find((piece) => piece.key === key);
    const piece = placed && this.index.get(placed.pieceId);

    // On touch screens, swiping over the room moves the camera, so a piece has
    // to be tapped before it can be moved
    if (
      !placed ||
      !piece ||
      (event.pointerType !== "mouse" && key !== this.state.selectedKey)
    ) {
      return;
    }

    const hit = this.hitSurface(pointer, placed.surface);

    if (!hit) {
      return;
    }

    this.drag = {
      placed,
      piece,
      pointerId: event.pointerId,
      start: this.pressed,
      grab: new Vector2(hit.x - placed.x, hit.y - placed.y),
      moving: false,
    };

    this.controls.enabled = false;
    this.canvas.setPointerCapture(event.pointerId);
  }

  private press({ pointerId, pointerType }: PointerEvent, start: Vector2) {
    const student = this.pickStudent(
      start.x,
      start.y,
      pointerType === "mouse" ? undefined : STUDENT_TOUCH_RADIUS,
    );

    if (!student) {
      return;
    }

    this.carry = {
      characterId: student.characterId,
      pointerId,
      start,
      grabHeight: student.grabHeight,
      isUp: false,
    };

    this.controls.enabled = false;
    this.canvas.setPointerCapture(pointerId);
  }

  private onCarryMove(carry: Carry, { clientX, clientY }: PointerEvent) {
    const travelled = carry.start.distanceTo(new Vector2(clientX, clientY));

    if (!carry.isUp) {
      if (travelled < DRAG_THRESHOLD) {
        return;
      }

      // They may have started using furniture in the meantime
      if (!this.pickUp(carry.characterId)) {
        this.cancel();

        return;
      }

      carry.isUp = true;
      this.canvas.style.cursor = "grabbing";
    }

    this.carryTo(carry, this.pointer(clientX, clientY));
  }

  private onMove(event: PointerEvent) {
    const { drag, carry } = this;

    if (carry?.pointerId === event.pointerId) {
      this.onCarryMove(carry, event);

      return;
    }

    if (!drag || event.pointerId !== drag.pointerId) {
      return;
    }

    const travelled = drag.start.distanceTo(
      new Vector2(event.clientX, event.clientY),
    );

    if (!drag.moving && travelled < DRAG_THRESHOLD) {
      return;
    }

    drag.moving = true;

    this.setPreview(
      drag.piece,
      drag.placed.key,
      this.spotAt(
        drag.piece,
        drag.placed.rotation,
        this.pointer(event.clientX, event.clientY),
        drag.grab,
      ) ?? drag.placed,
    );
  }

  private onUp(event: PointerEvent) {
    const { drag, preview, pressed, carry } = this;

    if (!event.isPrimary || !pressed) {
      return;
    }

    const travelled = pressed.distanceTo(
      new Vector2(event.clientX, event.clientY),
    );

    this.letGo();
    this.cancel();

    if (carry?.isUp) {
      return;
    }

    if (drag?.moving) {
      if (preview?.valid) {
        this.callbacks.onMove?.(drag.placed.key, preview.spot);
      }

      this.callbacks.onSelect?.(drag.placed.key);

      return;
    }

    if (travelled >= DRAG_THRESHOLD) {
      return;
    }

    if (this.isEditable) {
      const hit = this.pick(this.pointer(event.clientX, event.clientY));

      this.callbacks.onSelect?.(hit?.key ?? null);
    } else if (event.pointerType === "mouse") {
      const student = this.pickStudent(event.clientX, event.clientY);

      if (student) {
        this.pat(student.characterId);
      }
    } else {
      this.tap(event.clientX, event.clientY);
    }
  }

  private letGo(isBack = false) {
    if (this.carry?.isUp) {
      this.visit?.setDown(this.carry.characterId, isBack);
      this.canvas.style.cursor = "";
    }

    this.carry = null;
  }

  private cancel() {
    this.letGo(true);
    this.drag = null;
    this.pressed = null;
    this.controls.enabled = this.firstPerson === null;

    if (this.preview) {
      this.preview = null;
      this.sync();
    }
  }
}
