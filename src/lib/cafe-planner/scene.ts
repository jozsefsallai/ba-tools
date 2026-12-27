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
import {
  type BatchInstance,
  type BatchRole,
  createOutlineMaterial,
  createOutlineUniforms,
  createTintUniforms,
  ModelBatch,
} from "@/lib/cafe-planner/batch";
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
  WALL_HEIGHT,
} from "@/lib/cafe-planner/layout";
import { type Model, ModelLibrary } from "@/lib/cafe-planner/model";
import type { CafePiece, CafeSurface } from "@/lib/game-data/contract";

const CELL = 0.6;
const ROOM = FLOOR_SIZE * CELL;
const WALL = WALL_HEIGHT * CELL;
const CORNER_OFFSET = 0.15;

// Just enough to keep flat things from flickering through each other
const RUG_HEIGHT = 0.005;
const FOOTPRINT_HEIGHT = 0.02;
const GRID_HEIGHT = 0.012;

const FIELD_OF_VIEW = 22;
const VIEW_MARGIN = 0.94;
const MAX_PIXEL_RATIO = 2;
const DRAG_THRESHOLD = 5;
const DEGREE = Math.PI / 180;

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

// For reduced motion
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
const UP = new Vector3(0, 1, 0);

const SURFACE_PLANES: Record<CafeSurface, Plane> = {
  floor: new Plane(new Vector3(0, 1, 0), 0),
  left: new Plane(new Vector3(0, 0, -1), 0),
  right: new Plane(new Vector3(1, 0, 0), 0),
};

export type CafeView = "angled" | "top";

export type CafeSceneCallbacks = {
  onSelect: (key: string | null) => void;
  onMove: (key: string, spot: Spot) => void;
};

export type CafeSceneState = {
  layout: CafeLayout;
  selectedKey: string | null;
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

type SurfaceHit = {
  surface: CafeSurface;
  x: number;
  y: number;
  distance: number;
};

function surfacePoint(surface: CafeSurface, x: number, y: number, lift = 0) {
  if (surface === "left") {
    return new Vector3(x * CELL, y * CELL, -lift);
  }

  if (surface === "right") {
    return new Vector3(lift, y * CELL, -x * CELL);
  }

  return new Vector3(x * CELL, lift, -y * CELL);
}

function toCells(surface: CafeSurface, point: Vector3) {
  if (surface === "left") {
    return new Vector2(point.x / CELL, point.y / CELL);
  }

  if (surface === "right") {
    return new Vector2(-point.z / CELL, point.y / CELL);
  }

  return new Vector2(point.x / CELL, -point.z / CELL);
}

function turnAround(degrees: number) {
  return new Quaternion().setFromAxisAngle(UP, degrees * DEGREE);
}

function pieceMatrix(piece: CafePiece, spot: Spot) {
  const { x, y, width, depth } = placedRect(piece, spot);

  const position = surfacePoint(
    spot.surface,
    x + width / 2,
    y + depth / 2,
    piece.kind === "rug" ? RUG_HEIGHT : 0,
  );

  const rotation = turnAround(spot.surface === "left" ? 90 : -spot.rotation);

  return new Matrix4().compose(position, rotation, new Vector3(1, 1, 1));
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
  private readonly tint = createTintUniforms();
  private readonly outline = createOutlineMaterial(
    this.outlineUniforms,
    this.tint,
  );
  private readonly batches = new Map<string, ModelBatch>();
  private readonly library = new ModelLibrary(() => this.sync());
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

  private state: CafeSceneState;
  private preview: Preview | null = null;
  private drag: Drag | null = null;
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
    private readonly callbacks: CafeSceneCallbacks | null,
  ) {
    this.state = initial;

    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      stencil: true,
    });

    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    // Only `sync` moves anything that casts one
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.setClearColor(new Color("#000000"), 0);

    this.addLights();

    this.placeholders.frustumCulled = false;
    this.footprint.visible = false;
    this.footprint.renderOrder = 1;

    this.scene.add(
      this.models,
      this.placeholders,
      this.footprint,
      this.floorGrid,
      this.wallGrid,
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
    this.sync();
  }

  update(state: CafeSceneState) {
    this.state = state;
    this.sync();
  }

  resize(width: number, height: number) {
    const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio);

    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.outlineUniforms.resolution.value.set(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    if (this.fitted) {
      this.fit();
    }

    this.renderNow();
  }

  setView(view: CafeView) {
    this.view = view;
    this.setUpControls();
    this.fit();
    this.render();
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

  /** A picture of the view, without the selection. */
  capture() {
    const { state } = this;

    this.update({
      ...state,
      selectedKey: null,
    });

    this.renderNow();

    const picture = this.canvas.toDataURL("image/png");

    this.update(state);

    return picture;
  }

  dispose() {
    this.abort.abort();
    cancelAnimationFrame(this.frame);
    this.controls.dispose();

    for (const batch of this.batches.values()) {
      batch.dispose();
    }

    this.batches.clear();
    this.library.dispose();
    this.outline.dispose();
    this.placeholders.dispose();

    for (const { geometry, material } of [
      this.placeholders,
      this.footprint,
      this.floorGrid,
      this.wallGrid,
    ]) {
      geometry.dispose();
      material.dispose();
    }

    this.renderer.dispose();
  }

  private addLights() {
    const ambient = new AmbientLight("#ffffff", 2.35);
    const sun = new DirectionalLight("#fff6ea", 1.35);

    sun.position.set(ROOM * 1.05, ROOM * 1.5, -ROOM * 0.35);
    sun.target.position.set(ROOM / 2, 0, -ROOM / 2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 3;
    sun.shadow.intensity = 0.55;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;

    const { camera } = sun.shadow;

    camera.left = -ROOM * 0.85;
    camera.right = ROOM * 0.85;
    camera.top = ROOM * 0.85;
    camera.bottom = -ROOM * 0.85;
    camera.near = 1;
    camera.far = ROOM * 4;

    this.scene.add(ambient, sun, sun.target);
  }

  private setUpControls() {
    const { controls } = this;
    const top = this.view === "top";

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

  private render() {
    if (this.frame === 0) {
      this.frame = requestAnimationFrame(() => {
        this.renderNow();
      });
    }
  }

  private renderNow() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.tint.tintStrength.value = this.pulse();
    this.renderer.render(this.scene, this.camera);

    if (this.highlightedKey && !this.reducedMotion.matches) {
      this.render();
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

  private sync() {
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

    for (const placed of this.shownPieces()) {
      const piece = this.index.get(placed.pieceId);

      if (!piece) {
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

    for (const { name, matrices } of this.roomTiles()) {
      const model = this.model(name);

      if (name) {
        used.add(name);
      }

      for (const matrix of model && name ? matrices : []) {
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
          this.models,
        );

        this.batches.set(id, batch);
      }

      batch.set(instances);
    }

    this.library.trim(used);

    this.placeholders.count = boxes.length;

    boxes.forEach((matrix, index) => {
      this.placeholders.setMatrixAt(index, matrix);
    });

    this.placeholders.instanceMatrix.needsUpdate = true;

    this.renderer.shadowMap.needsUpdate = true;
    this.syncFootprint();
    this.render();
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
            },
          ]
        : []),
      ...(wallpaper
        ? [
            {
              name: wallpaper.models.main,
              matrices: panelMatrices(wallpaper, "right"),
            },
            {
              name: wallpaper.models.left,
              matrices: panelMatrices(wallpaper, "left"),
            },
            {
              name: wallpaper.models.corner,
              matrices: [
                new Matrix4().setPosition(-CORNER_OFFSET, 0, CORNER_OFFSET),
              ],
            },
          ]
        : []),
    ];
  }

  private footprintSpot() {
    if (this.preview) {
      return {
        piece: this.preview.piece,
        spot: this.preview.spot,
        color: this.preview.valid ? VALID_COLOR : INVALID_COLOR,
      };
    }

    const selected = this.state.layout.pieces.find(
      ({ key }) => key === this.state.selectedKey,
    );

    const piece = selected && this.index.get(selected.pieceId);

    return piece
      ? {
          piece,
          spot: selected,
          color: VALID_COLOR,
        }
      : null;
  }

  private syncFootprint() {
    const shown = this.footprintSpot();
    const surface = shown?.spot.surface;

    this.footprint.visible = shown !== null;
    this.floorGrid.visible = surface === "floor";
    this.wallGrid.visible = surface === "left" || surface === "right";

    if (!shown) {
      return;
    }

    const { piece, spot, color } = shown;
    const { x, y, width, depth } = placedRect(piece, spot);

    const corners = [
      surfacePoint(spot.surface, x, y, FOOTPRINT_HEIGHT),
      surfacePoint(spot.surface, x + width, y, FOOTPRINT_HEIGHT),
      surfacePoint(spot.surface, x, y + depth, FOOTPRINT_HEIGHT),
      surfacePoint(spot.surface, x + width, y + depth, FOOTPRINT_HEIGHT),
    ];

    const positions = this.footprint.geometry.getAttribute("position");

    corners.forEach((corner, index) => {
      positions.setXYZ(index, corner.x, corner.y, corner.z);
    });

    positions.needsUpdate = true;

    this.footprint.geometry.computeBoundingSphere();
    this.footprint.material.color.set(color);
  }

  private pointer(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();

    return new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((clientY - rect.top) / rect.height) * 2,
    );
  }

  private pick(pointer: Vector2) {
    this.raycaster.setFromCamera(pointer, this.camera);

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

    return hit?.key ?? null;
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
    this.preview = spot && {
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

    this.sync();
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

    // After a crash of the graphics driver, or when the browser gave the memory away
    canvas.addEventListener(
      "webglcontextrestored",
      () => {
        this.renderer.shadowMap.needsUpdate = true;
        this.render();
      },
      options,
    );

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

  private onDown(event: PointerEvent) {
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

    const key = this.callbacks ? this.pick(pointer) : null;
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

  private onMove(event: PointerEvent) {
    const { drag } = this;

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
    const { drag, preview, pressed } = this;

    if (!event.isPrimary || !pressed) {
      return;
    }

    const travelled = pressed.distanceTo(
      new Vector2(event.clientX, event.clientY),
    );

    this.cancel();

    if (drag?.moving) {
      if (preview?.valid) {
        this.callbacks?.onMove(drag.placed.key, preview.spot);
      }

      this.callbacks?.onSelect(drag.placed.key);

      return;
    }

    if (travelled < DRAG_THRESHOLD) {
      this.callbacks?.onSelect(
        this.pick(this.pointer(event.clientX, event.clientY)),
      );
    }
  }

  private cancel() {
    this.drag = null;
    this.pressed = null;
    this.controls.enabled = true;

    if (this.preview) {
      this.preview = null;
      this.sync();
    }
  }
}
