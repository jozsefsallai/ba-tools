import { type Object3D, type Ray, Vector3 } from "three";
import type { OutlineUniforms } from "@/lib/cafe-studio/batch";
import type { EffectUniforms } from "@/lib/cafe-studio/effect-material";
import {
  type PlannedInteraction,
  planInteractions,
} from "@/lib/cafe-studio/interactions";
import type {
  CafeLayout,
  PieceIndex,
  PlacedPiece,
} from "@/lib/cafe-studio/layout";
import type { Interaction, Rig, RigLibrary } from "@/lib/cafe-studio/rig";
import { RigActor } from "@/lib/cafe-studio/rig-actor";
import { floorCell, pieceMatrix } from "@/lib/cafe-studio/room-space";
import { WalkGrid } from "@/lib/cafe-studio/walk-grid";
import {
  type HeldAt,
  Walker,
  type WalkerMotions,
} from "@/lib/cafe-studio/walker";
import type { StudentModel } from "@/lib/game-data/contract";

const BODY_HEIGHT = 1.05;
const BODY_RADIUS = 0.27;
const RETRY_SECONDS = 1;

export type StudentActivity = {
  status: "loading" | "failed" | "walking" | "interacting" | "noSpace";
  pieceId?: number;
};

export type VisitActivity = ReadonlyMap<number, StudentActivity>;

type Visitor = {
  student: StudentModel;
  loaded: {
    actor: RigActor;
    motions: WalkerMotions;
  } | null;
  hasFailed: boolean;
  walker: Walker | null;
};

type VisitScene = {
  plan: PlannedInteraction;
  loaded: {
    interaction: Interaction;
    furniture: RigActor | null;
  } | null;
  hasFailed: boolean;
  isPlaying: boolean;
};

type VisitOptions = {
  parent: Object3D;
  furnitureLibrary: RigLibrary;
  studentLibrary: RigLibrary;
  index: PieceIndex;
  outline: OutlineUniforms;
  effects: EffectUniforms;
  wanders: () => boolean;
  onChange: () => void;
};

export type Bystander = {
  characterId: number;
  position: Vector3;
  canBePatted: boolean;
  canBePickedUp: boolean;
};

type PickedStudent = {
  characterId: number;
  distance: number;
  grabHeight: number;
};

export class CafeVisit {
  private grid: WalkGrid;
  private pieces: PlacedPiece[] = [];
  private disabledInteractions: number[] = [];
  private visitors = new Map<number, Visitor>();
  private scenes: VisitScene[] = [];
  private retrySeconds = RETRY_SECONDS;
  private disposed = false;

  constructor(private readonly options: VisitOptions) {
    this.grid = new WalkGrid([], options.index);
  }

  get activity(): VisitActivity {
    return new Map(
      [
        ...this.visitors.values(),
      ].map((visitor) => [
        visitor.student.characterId,
        this.activityOf(visitor),
      ]),
    );
  }

  get movingPieces(): ReadonlySet<string> {
    return new Set(
      this.scenes
        .filter(({ isPlaying, loaded }) => isPlaying && loaded?.furniture)
        .map(({ plan }) => plan.placed.key),
    );
  }

  get walkGrid() {
    return this.grid;
  }

  get bystanders(): Bystander[] {
    return [
      ...this.visitors.values(),
    ].flatMap(({ student, loaded, walker }) => {
      const actor = loaded?.actor;

      if (!actor?.root.visible || walker?.isInTheAir) {
        return [];
      }

      const position = walker
        ? actor.root.position
        : actor.headPosition(new Vector3()).setY(0);

      return [
        {
          characterId: student.characterId,
          position,
          canBePatted: walker !== null && !walker.isReacting,
          canBePickedUp: walker !== null,
        },
      ];
    });
  }

  get landing() {
    for (const { walker } of this.visitors.values()) {
      if (walker?.landing) {
        return walker.landing;
      }
    }

    return null;
  }

  update(layout: Omit<CafeLayout, "room">, students: StudentModel[]) {
    const { pieces, disabledInteractions } = layout;
    const isSameRoom = pieces === this.pieces;

    const isSameGroup =
      students.length === this.visitors.size &&
      students.every(({ characterId }) => this.visitors.has(characterId));

    if (
      isSameRoom &&
      isSameGroup &&
      disabledInteractions === this.disabledInteractions
    ) {
      return;
    }

    this.pieces = pieces;
    this.disabledInteractions = disabledInteractions;
    this.setStudents(students);

    const plans = planInteractions(
      students.map(({ characterId }) => characterId),
      layout,
      this.options.index,
      this.scenes.map(({ plan }) => plan),
    );

    this.setScenes(plans);

    if (!isSameRoom) {
      this.enterRoom();
    }

    this.arrange();
  }

  advance(delta: number) {
    for (const { isPlaying, loaded, plan } of this.scenes) {
      if (!isPlaying) {
        continue;
      }

      loaded?.furniture?.update(delta);

      for (const id of plan.studentIds) {
        this.visitors.get(id)?.loaded?.actor?.update(delta);
      }
    }

    for (const { walker } of this.visitors.values()) {
      walker?.update(delta);
    }

    this.retrySeconds -= delta;

    if (this.retrySeconds <= 0) {
      this.retrySeconds = RETRY_SECONDS;
      this.retryWaiting();
    }
  }

  pick(ray: Ray, radius = BODY_RADIUS): PickedStudent | null {
    const top = new Vector3();
    const onRay = new Vector3();
    const onBody = new Vector3();

    const hits = this.bystanders.flatMap(
      ({ characterId, position, canBePickedUp }) => {
        top.copy(position).setY(BODY_HEIGHT);

        const isHit =
          canBePickedUp &&
          ray.distanceSqToSegment(position, top, onRay, onBody) < radius ** 2;

        return isHit
          ? [
              {
                characterId,
                distance: onRay.distanceTo(ray.origin),
                grabHeight: onBody.y,
              },
            ]
          : [];
      },
    );

    return hits.sort((a, b) => a.distance - b.distance)[0] ?? null;
  }

  pat(characterId: number, from: Vector3) {
    return this.visitors.get(characterId)?.walker?.pat(from) ?? false;
  }

  pickUp(characterId: number) {
    const walker = this.visitors.get(characterId)?.walker;

    walker?.pickUp();

    return Boolean(walker);
  }

  /** Returns false once they've left, or started to use furniture. */
  carry(characterId: number, at: HeldAt) {
    return this.visitors.get(characterId)?.walker?.carry(at) ?? false;
  }

  setDown(characterId: number, isBack?: boolean) {
    const visitor = this.visitors.get(characterId);

    if (visitor?.walker && !visitor.walker.setDown(isBack)) {
      visitor.walker = null;
      this.arrange();
    }
  }

  dispose() {
    this.disposed = true;
    this.setScenes([]);
    this.setStudents([]);
  }

  private activityOf({
    student,
    loaded,
    hasFailed,
    walker,
  }: Visitor): StudentActivity {
    if (hasFailed) {
      return {
        status: "failed",
      };
    }

    const scene = this.sceneOf(student.characterId);

    if (!loaded || (scene && !scene.isPlaying && !scene.hasFailed)) {
      return {
        status: "loading",
      };
    }

    if (scene?.isPlaying) {
      return {
        status: "interacting",
        pieceId: scene.plan.placed.pieceId,
      };
    }

    return {
      status: walker ? "walking" : "noSpace",
    };
  }

  private sceneOf(characterId: number) {
    return this.scenes.find(({ plan }) =>
      plan.studentIds.includes(characterId),
    );
  }

  private setStudents(students: StudentModel[]) {
    const wanted = new Set(students.map(({ characterId }) => characterId));

    for (const [id, visitor] of this.visitors) {
      if (!wanted.has(id)) {
        visitor.walker?.leave();
        visitor.loaded?.actor.dispose();
        this.options.studentLibrary.release(visitor.student.model);
        this.visitors.delete(id);
      }
    }

    for (const student of students) {
      if (!this.visitors.has(student.characterId)) {
        const visitor: Visitor = {
          student,
          loaded: null,
          hasFailed: false,
          walker: null,
        };

        this.visitors.set(student.characterId, visitor);
        void this.loadVisitor(visitor);
      }
    }
  }

  private setScenes(plans: PlannedInteraction[]) {
    const kept = plans.map((plan) =>
      this.scenes.find(
        (scene) =>
          // A piece that was moved or turned is a different object
          scene.plan.placed === plan.placed &&
          scene.plan.interaction === plan.interaction &&
          scene.plan.studentIds.join() === plan.studentIds.join(),
      ),
    );

    for (const scene of this.scenes) {
      if (!kept.includes(scene)) {
        this.endScene(scene);
      }
    }

    this.scenes = plans.map((plan, index) => {
      const known = kept[index];

      if (known) {
        return known;
      }

      const scene: VisitScene = {
        plan,
        loaded: null,
        hasFailed: false,
        isPlaying: false,
      };

      void this.loadScene(scene);

      return scene;
    });
  }

  private rigOf({ placed }: PlannedInteraction) {
    return this.options.index.get(placed.pieceId)?.rig;
  }

  private endScene(scene: VisitScene) {
    const rig = this.rigOf(scene.plan);

    if (scene.isPlaying) {
      this.hideStudents(scene);
    }

    scene.isPlaying = false;
    this.grid.leave(scene);
    scene.loaded?.furniture?.dispose();

    if (rig) {
      this.options.furnitureLibrary.release(rig);
    }
  }

  private hideStudents({ plan }: VisitScene) {
    for (const id of plan.studentIds) {
      const actor = this.visitors.get(id)?.loaded?.actor;

      if (actor) {
        actor.root.visible = false;
      }
    }
  }

  private isCurrent(item: Visitor | VisitScene) {
    return (
      !this.disposed &&
      ("student" in item
        ? this.visitors.get(item.student.characterId) === item
        : this.scenes.includes(item))
    );
  }

  private async loadVisitor(visitor: Visitor) {
    const { model, animations } = visitor.student;
    const { studentLibrary } = this.options;

    try {
      const [rig, idle, walk, headpat, pickup] = await Promise.all([
        studentLibrary.acquire(model),
        studentLibrary.motion(animations.Cafe_Idle),
        studentLibrary.motion(animations.Cafe_Walk),
        studentLibrary.motion(animations.Cafe_Reaction),
        studentLibrary.motion(animations.Formation_Pickup),
      ]);

      if (this.isCurrent(visitor)) {
        visitor.loaded = {
          actor: this.createActor(rig),
          motions: {
            idle,
            walk,
            headpat,
            pickup,
          },
        };
      }
    } catch {
      visitor.hasFailed = true;
    }

    if (this.isCurrent(visitor)) {
      this.arrange();
    }
  }

  private async loadScene(scene: VisitScene) {
    const { furnitureLibrary } = this.options;
    const name = this.rigOf(scene.plan);

    try {
      const [interaction, rig] = await Promise.all([
        furnitureLibrary.interaction(scene.plan.interaction.asset),
        name ? furnitureLibrary.acquire(name) : null,
      ]);

      if (this.isCurrent(scene)) {
        scene.loaded = {
          interaction,
          furniture: rig && this.createActor(rig),
        };
      }
    } catch {
      scene.hasFailed = true;
    }

    if (this.isCurrent(scene)) {
      this.arrange();
    }
  }

  private createActor(rig: Rig) {
    const actor = new RigActor(rig, this.options.outline, this.options.effects);

    actor.root.visible = false;
    this.options.parent.add(actor.root);

    return actor;
  }

  private enterRoom() {
    this.grid = new WalkGrid(this.pieces, this.options.index);

    for (const scene of this.scenes) {
      if (scene.isPlaying) {
        this.takeCells(scene);
      }
    }

    this.keepWalkers();
  }

  /** Those who are in the way of something get a new place in `arrange`. */
  private keepWalkers() {
    for (const visitor of this.visitors.values()) {
      if (visitor.walker && !visitor.walker.enter(this.grid)) {
        visitor.walker.leave();
        visitor.walker = null;
      }
    }
  }

  private retryWaiting() {
    const isWaiting = [
      ...this.visitors.values(),
    ].some((visitor) => this.activityOf(visitor).status === "noSpace");

    if (isWaiting && this.grid.largestArea().length > 0) {
      this.arrange();
    }
  }

  private arrange() {
    for (const scene of this.scenes) {
      const isReady = scene.plan.studentIds.every(
        (id) => this.visitors.get(id)?.loaded?.actor,
      );

      const isMissingSomeone = scene.plan.studentIds.some(
        (id) => this.visitors.get(id)?.hasFailed,
      );

      if (isMissingSomeone) {
        scene.hasFailed = true;
      }

      if (scene.loaded && isReady && !scene.isPlaying) {
        this.startScene(scene);
      }
    }

    for (const visitor of this.visitors.values()) {
      const { loaded, student, walker } = visitor;
      const scene = this.sceneOf(student.characterId);

      if (loaded && !walker && (!scene || scene.hasFailed)) {
        this.letWalk(visitor, loaded);
      }
    }

    this.options.onChange();
  }

  private startScene(scene: VisitScene) {
    const piece = this.options.index.get(scene.plan.placed.pieceId);

    if (!scene.loaded || !piece) {
      return;
    }

    const { interaction, furniture } = scene.loaded;
    const matrix = pieceMatrix(piece, scene.plan.placed);

    interaction.header.actors.forEach(({ characterId }, index) => {
      const visitor =
        characterId !== null && scene.plan.studentIds.includes(characterId)
          ? this.visitors.get(characterId)
          : null;

      const actor =
        characterId === null ? furniture : (visitor?.loaded?.actor ?? null);

      if (visitor) {
        visitor.walker?.leave();
        visitor.walker = null;
      }

      if (actor) {
        const { position, quaternion, scale } = actor.root;

        matrix.decompose(position, quaternion, scale);
        actor.root.visible = true;
        actor.setFrustumCulling(false);

        actor.play(interaction.motions[index], {
          fade: false,
        });

        actor.update(0);
        actor.root.updateMatrixWorld(true);
      }
    });

    scene.isPlaying = true;
    this.takeCells(scene);
    this.keepWalkers();
  }

  private takeCells(scene: VisitScene) {
    for (const id of scene.plan.studentIds) {
      const head = this.visitors
        .get(id)
        ?.loaded?.actor?.headPosition(new Vector3());

      if (head) {
        this.grid.take(floorCell(head.x, head.z), scene);
      }
    }
  }

  private letWalk(
    visitor: Visitor,
    { actor, motions }: NonNullable<Visitor["loaded"]>,
  ) {
    const area = this.grid.largestArea();
    const cell = area[Math.floor(Math.random() * area.length)];

    actor.root.visible = cell !== undefined;

    if (cell) {
      actor.root.scale.set(1, 1, 1);
      actor.root.rotation.set(0, 0, 0);
      actor.setFrustumCulling(true);

      visitor.walker = new Walker(
        actor,
        motions,
        this.grid,
        cell,
        this.options.wanders,
      );
    }
  }
}
