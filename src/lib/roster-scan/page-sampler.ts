import type { Rect, ScanRegion } from "@/lib/roster-scan/types";
import {
  type FoundPage,
  type FrameDecision,
  readThumbnail,
  type Thumbnail,
  thumbnailContext,
  thumbnailDifference,
  type VideoSampler,
} from "@/lib/scan-video/video";

// Going through students quickly shows each one for as little as 0.08 seconds,
// and a page has to be seen twice to know that it has changed completely
const PAGE_FRAME_RATE = 30;

const PLAYBACK_RATE = 2;

const THUMB_WIDTH = 96;
const PANEL_HEIGHT = 64;
const NAME_HEIGHT = 12;
const PANEL_PIXELS = THUMB_WIDTH * PANEL_HEIGHT;

const PANEL_REGIONS: ScanRegion[] = [
  "talents",
  "skills",
  "weapon",
  "gear",
];

// Where the name is in the profile region, as shares of it
const NAME_AREA: Rect = {
  x: 0.12,
  y: 0.09,
  width: 0.48,
  height: 0.53,
};

// Mean difference of two thumbnails in a row, in levels out of 255
const STILL = 1.5;

// The same for just the name: 0.3 at most on a page that stays, and 7.5 or more when
// it changes
const SAME_NAME = 5;

// When a page that stays is read, in seconds since it settled. Recordings are
// blurry right after a change and get sharper from there
const READ_DELAYS = [
  0,
  0.2,
  0.6,
  1.2,
];

// How often frames are read while the page doesn't settle, in seconds. The first
// one is read sooner, as it can be a page that was only seen once
const MOVING_GAP = 0.25;
const FIRST_MOVING_GAP = 0.1;

// As a share of the image's size
const MAX_DRIFT = 0.01;

type PageArea = {
  panel: Rect;
  name: Rect;
};

function shareOf({ width, height }: FoundPage, rect: Rect): Rect {
  return {
    x: rect.x / width,
    y: rect.y / height,
    width: rect.width / width,
    height: rect.height / height,
  };
}

function partOf(rect: Rect, part: Rect): Rect {
  return {
    x: rect.x + part.x * rect.width,
    y: rect.y + part.y * rect.height,
    width: part.width * rect.width,
    height: part.height * rect.height,
  };
}

function nameDifference(a: Thumbnail, b: Thumbnail) {
  return thumbnailDifference(
    a.subarray(PANEL_PIXELS),
    b.subarray(PANEL_PIXELS),
  );
}

function boundsOf(rects: Rect[]): Rect {
  const x = Math.min(...rects.map((rect) => rect.x));
  const y = Math.min(...rects.map((rect) => rect.y));

  return {
    x,
    y,
    width: Math.max(...rects.map((rect) => rect.x + rect.width)) - x,
    height: Math.max(...rects.map((rect) => rect.y + rect.height)) - y,
  };
}

function isNear(a: Rect, b: Rect) {
  return (
    Math.abs(a.x - b.x) < MAX_DRIFT &&
    Math.abs(a.y - b.y) < MAX_DRIFT &&
    Math.abs(a.width - b.width) < MAX_DRIFT &&
    Math.abs(a.height - b.height) < MAX_DRIFT
  );
}

/**
 * Reads each student's page a few times once it has settled. Only looks at the
 * parts with values, as the character and the background keep moving.
 */
export class StudentPageSampler implements VideoSampler {
  readonly interval = 1 / PAGE_FRAME_RATE;
  readonly playbackRate = PLAYBACK_RATE;

  private context = thumbnailContext(THUMB_WIDTH, PANEL_HEIGHT + NAME_HEIGHT);

  private area: PageArea | null = null;
  private previous: Thumbnail | null = null;

  private read: Thumbnail | null = null;
  private settledAt: number | null = null;
  private movingSince: number | null = null;

  private page: Thumbnail | null = null;
  private pageBefore: Thumbnail | null = null;

  private reads = 0;
  private lastRead = Number.NEGATIVE_INFINITY;

  private isMoving = false;

  follow(page: FoundPage) {
    const panel = shareOf(
      page,
      boundsOf(PANEL_REGIONS.map((region) => page.regions[region])),
    );

    if (this.area && isNear(this.area.panel, panel)) {
      return;
    }

    this.area = {
      panel,
      name: shareOf(page, partOf(page.regions.profile, NAME_AREA)),
    };

    this.previous = null;
    this.read = null;
    this.page = null;
    this.pageBefore = null;
  }

  thumbnail(source: CanvasImageSource, width: number, height: number) {
    if (!this.area) {
      this.context.drawImage(
        source,
        0,
        0,
        THUMB_WIDTH,
        PANEL_HEIGHT + NAME_HEIGHT,
      );

      return readThumbnail(this.context);
    }

    const { panel, name } = this.area;

    this.context.drawImage(
      source,
      panel.x * width,
      panel.y * height,
      panel.width * width,
      panel.height * height,
      0,
      0,
      THUMB_WIDTH,
      PANEL_HEIGHT,
    );

    this.context.drawImage(
      source,
      name.x * width,
      name.y * height,
      name.width * width,
      name.height * height,
      0,
      PANEL_HEIGHT,
      THUMB_WIDTH,
      NAME_HEIGHT,
    );

    return readThumbnail(this.context);
  }

  private isSamePage(a: Thumbnail, b: Thumbnail) {
    // Until a page was found, thumbnails are of the whole image
    return this.area
      ? thumbnailDifference(
          a.subarray(0, PANEL_PIXELS),
          b.subarray(0, PANEL_PIXELS),
        ) < STILL && nameDifference(a, b) < SAME_NAME
      : thumbnailDifference(a, b) < STILL;
  }

  decide(grey: Thumbnail, time: number): FrameDecision {
    const isStill =
      this.previous !== null && this.isSamePage(grey, this.previous);

    this.previous = grey;
    this.isMoving = false;

    if (!isStill) {
      this.settledAt = null;
      this.reads = 0;
      this.movingSince ??= time;

      this.isMoving =
        this.lastRead > this.movingSince
          ? time - this.lastRead >= MOVING_GAP
          : time - this.movingSince >= FIRST_MOVING_GAP;

      return this.isMoving ? "read" : "moving";
    }

    if (this.movingSince !== null) {
      this.pageBefore = this.page;
    }

    this.page = grey;
    this.movingSince = null;
    this.settledAt ??= time;

    // It changed too slowly for two frames in a row to differ
    if (this.read && !this.isSamePage(grey, this.read)) {
      this.settledAt = time;
      this.reads = 0;
    }

    if (this.reads === 0) {
      return "read";
    }

    const isDue =
      this.reads < READ_DELAYS.length &&
      time - this.settledAt >= READ_DELAYS[this.reads];

    return isDue ? "repeat" : "unchanged";
  }

  missedChange(grey: Thumbnail) {
    return this.previous !== null && !this.isSamePage(grey, this.previous);
  }

  /** A student who was only shown for one frame, between two others. */
  isPassedPage(grey: Thumbnail) {
    const { area, page, pageBefore } = this;

    return (
      area !== null &&
      page !== null &&
      nameDifference(grey, page) >= SAME_NAME &&
      (pageBefore === null || nameDifference(grey, pageBefore) >= SAME_NAME)
    );
  }

  accept(grey: Thumbnail, time: number) {
    this.lastRead = time;
    this.read = this.isMoving ? null : grey;

    if (this.settledAt !== null) {
      this.reads++;
    }

    return !this.isMoving;
  }
}
