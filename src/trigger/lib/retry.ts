import type { RetryOptions } from "@trigger.dev/sdk";

type Machine = NonNullable<NonNullable<RetryOptions["outOfMemory"]>["machine"]>;

export const defaultRetry = {
  maxAttempts: 3,
  minTimeoutInMs: 1000,
  maxTimeoutInMs: 10000,
  factor: 2,
  randomize: true,
} satisfies RetryOptions;

export function retryOnLargerMachine(machine: Machine): RetryOptions {
  return {
    ...defaultRetry,
    outOfMemory: {
      machine,
    },
  };
}
