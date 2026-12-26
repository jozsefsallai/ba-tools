import {
  createKikoe,
  type Draft,
  type FieldDefinitions,
  type Report,
} from "@kikoe/react";
import { useSyncExternalStore } from "react";
import { Storage } from "@/lib/storage";
import { TERRAIN_GRADES_ASC } from "@/lib/terrain";

const KIKOE_URL = process.env.NEXT_PUBLIC_KIKOE_URL;
const KIKOE_PROJECT_KEY = process.env.NEXT_PUBLIC_KIKOE_PROJECT_KEY;

export const FEEDBACK_TOPICS = [
  "problem",
  "idea",
  "thanks",
] as const;

const DEFAULT_OPTIONS: FeedbackOptions = {
  includeConsoleErrors: true,
  namedUserId: null,
};

const NAMED_USER_STORAGE = new Storage<string>("feedback_named_user");

export type FeedbackTopic = (typeof FEEDBACK_TOPICS)[number];
export type FeedbackDraft = Draft<FeedbackTopic, Record<never, never>>;

export type FeedbackOptions = {
  includeConsoleErrors: boolean;
  // Who turned anonymous feedback off. An ID, so it doesn't apply to the next
  // person who signs in here.
  namedUserId: string | null;
};

const listeners = new Set<() => void>();

let options: FeedbackOptions = {
  ...DEFAULT_OPTIONS,
  namedUserId: readNamedUserId(),
};

// Created with the page, because Kikoe only knows the errors logged since then.
export const kikoe = startKikoe();

// Out here, an unfinished message survives closing the form.
export const feedbackDraft: FeedbackDraft | null =
  kikoe?.createDraft({
    topic: "problem",
  }) ?? null;

function readNamedUserId() {
  try {
    return NAMED_USER_STORAGE.get();
  } catch {
    return null;
  }
}

function saveNamedUserId(userId: string | null) {
  try {
    if (userId) {
      NAMED_USER_STORAGE.set(userId);
    } else {
      NAMED_USER_STORAGE.clear();
    }
  } catch {
    // Without storage, the choice lasts until the page is closed.
  }
}

function startKikoe() {
  if (!KIKOE_URL || !KIKOE_PROJECT_KEY) {
    return null;
  }

  return createKikoe({
    endpoint: KIKOE_URL,
    projectKey: KIKOE_PROJECT_KEY,
    topics: FEEDBACK_TOPICS,
    rating: {
      max: TERRAIN_GRADES_ASC.length,
    },
    capture: {
      console: true,
    },
    beforeSend: applyFeedbackOptions,
  });
}

export function applyFeedbackOptions<
  Topic extends string,
  Fields extends FieldDefinitions,
>(report: Report<Topic, Fields>): Report<Topic, Fields> {
  return {
    ...report,
    console: options.includeConsoleErrors ? report.console : [],
    user: report.user?.id === options.namedUserId ? report.user : undefined,
  };
}

function updateOptions(next: FeedbackOptions) {
  options = next;

  for (const listener of listeners) {
    listener();
  }
}

export function subscribeToFeedbackOptions(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function setFeedbackOptions(patch: Partial<FeedbackOptions>) {
  updateOptions({
    ...options,
    ...patch,
  });

  if (patch.namedUserId !== undefined) {
    saveNamedUserId(patch.namedUserId);
  }

  // After a failure, the draft sends the same bytes again, made with the old
  // options. Any change to it makes it build a new report.
  feedbackDraft?.set({});
}

export function resetFeedbackOptions() {
  updateOptions({
    ...DEFAULT_OPTIONS,
    namedUserId: options.namedUserId,
  });
}

export function useFeedbackOptions() {
  return useSyncExternalStore(
    subscribeToFeedbackOptions,
    () => options,
    () => DEFAULT_OPTIONS,
  );
}
