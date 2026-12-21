import { Box, useInput, useWindowSize } from "ink";
import { useSyncExternalStore } from "react";

import { NamesQuestion } from "./names-question";
import { Overview } from "./overview";
import type { TuiState, TuiStore } from "./store";
import { StudentForm } from "./student-form";

type AppProps = {
  store: TuiStore;
  onCancel: () => void;
};

type ScreenProps = {
  state: TuiState;
  store: TuiStore;
};

function Screen({ state, store }: ScreenProps) {
  const { question } = state;

  if (question?.kind === "student") {
    return <StudentForm key={question.data.Id} question={question} />;
  }

  if (question?.kind === "names") {
    return (
      <NamesQuestion key={question.update.student.id} question={question} />
    );
  }

  return <Overview state={state} store={store} />;
}

export function App({ store, onCancel }: AppProps) {
  const { rows, columns } = useWindowSize();
  const state = useSyncExternalStore(store.subscribe, store.getState);

  useInput((input, key) => {
    if (key.ctrl && input === "c") {
      onCancel();
    }
  });

  return (
    <Box
      flexDirection="column"
      width={columns}
      height={rows - 1}
      paddingX={2}
      paddingTop={1}
      overflow="hidden"
    >
      <Screen state={state} store={store} />
    </Box>
  );
}
