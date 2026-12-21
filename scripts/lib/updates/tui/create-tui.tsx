import { render } from "ink";

import { printPlan, printResults } from "../report";
import type { StepInfo, UpdateUi } from "../types";
import { App } from "./app";
import { createRow, createStore } from "./store";

type TuiOptions = {
  verbose: boolean;
};

/** A full screen view of the run, which leaves the plain report behind. */
export function createTui({ verbose }: TuiOptions): UpdateUi {
  const store = createStore();

  let hasDeclined = false;

  // Render workers and libraries write to stderr themselves, over the screen
  const writeToStderr = process.stderr.write;

  process.stderr.write = (chunk: Uint8Array | string, ...rest: unknown[]) => {
    store.log(
      typeof chunk === "string" ? chunk : Buffer.from(chunk).toString(),
    );

    // After an optional encoding
    const callback = rest.at(-1);

    if (typeof callback === "function") {
      process.nextTick(callback as () => void);
    }

    return true;
  };

  const app = render(<App store={store} onCancel={cancel} />, {
    alternateScreen: true,
    exitOnCtrlC: false,
    incrementalRendering: true,
  });

  function close() {
    app.unmount();
    process.stderr.write = writeToStderr;
  }

  function cancel() {
    const { phase } = store.getState();

    close();

    console.error(
      phase === "applying"
        ? "Stopped. What was already saved stays; run pnpm game-data update again for the rest."
        : "Stopped, nothing was saved.",
    );

    process.exit(130);
  }

  function startStep({ id }: StepInfo) {
    store.update({
      activeId: id,
    });

    store.updateRow(id, {
      status: "running",
      startedAt: Date.now(),
      log: [],
    });
  }

  function ask<T>(show: (answer: (value: T) => void) => void) {
    return new Promise<T>((resolve) => {
      show((value) => {
        store.update({
          question: null,
        });

        resolve(value);
      });
    });
  }

  return {
    logger: {
      info: store.log,
      warn: (message) => store.log(`warn: ${message}`),
      error: (message) => store.log(`error: ${message}`),
    },
    canAsk: true,
    start: (mode, steps) =>
      store.update({
        mode,
        phase: "checking",
        problems: [],
        rows: steps.map(createRow),
      }),
    setGameVersion: (gameVersion) =>
      store.update({
        gameVersion,
      }),
    stepStarted: startStep,
    stepPlanned: (planned) => {
      const { plan, step } = planned;

      store.updateRow(step.id, {
        status: "planned",
        planned,
        choice: plan?.fullSync ? null : "full",
      });

      store.update({
        activeId: null,
      });
    },
    planReady: ({ problems }) =>
      store.update({
        problems: [
          ...problems,
        ],
      }),
    offerUpdate: async () => {
      store.update({
        phase: "finished",
      });

      const accepted = await ask<boolean>((answer) =>
        store.update({
          question: {
            kind: "offer",
            answer,
          },
        }),
      );

      if (accepted) {
        store.update({
          mode: "update",
        });
      }

      hasDeclined = !accepted;

      return accepted;
    },
    askNewStudent: (data, known) =>
      ask((answer) =>
        store.update({
          question: {
            kind: "student",
            data,
            known,
            answer,
          },
        }),
      ),
    askNames: (update) =>
      ask((answer) =>
        store.update({
          question: {
            kind: "names",
            update,
            answer,
          },
        }),
      ),
    chooseSteps: () =>
      ask((answer) =>
        store.update({
          question: {
            kind: "choices",
            answer,
          },
        }),
      ),
    applyStarted: (steps) => {
      store.update({
        phase: "applying",
      });

      for (const { id } of steps) {
        store.updateRow(id, {
          status: "waiting",
        });
      }
    },
    stepApplying: startStep,
    stepDone: (outcome) => {
      store.updateRow(outcome.step.id, {
        status: "done",
        outcome,
      });

      store.update({
        activeId: null,
      });
    },
    finish: async (report) => {
      store.update({
        phase: "finished",
        problems: report.problems,
      });

      // Quitting instead of choosing what to update is an answer already
      const hasQuit =
        hasDeclined ||
        (report.outcomes.length > 0 &&
          report.outcomes.every(({ status }) => status === "skipped"));

      if (!hasQuit) {
        await ask<void>((answer) =>
          store.update({
            question: {
              kind: "close",
              answer,
            },
          }),
        );
      }

      close();

      printPlan(report, verbose);
      printResults(report);
    },
    abort: close,
  };
}
