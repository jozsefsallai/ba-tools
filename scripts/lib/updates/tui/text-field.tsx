import { Text, useInput, usePaste } from "ink";
import { useReducer, useRef } from "react";

const SEGMENTER = new Intl.Segmenter();

const CLEAR_KEY = "\u0015";

const ERASE_KEYS = [
  "\u0008",
  "\u007f",
];

// biome-ignore lint/suspicious/noControlCharactersInRegex: these are the keys' characters
const EDITING_KEYS_RE = /([\u0008\u0015\u007f])/;

// biome-ignore lint/suspicious/noControlCharactersInRegex: pasted text can have line breaks and escapes
const CONTROL_RE = /[\u0000-\u001f\u007f]/g;

type TextFieldProps = {
  value: string;
  onChange: (value: string) => void;
};

// Whole characters, so that Thai vowels aren't split from their consonants
function splitCharacters(text: string) {
  return [
    ...SEGMENTER.segment(text),
  ].map(({ segment }) => segment);
}

/** An edited line of text; mount it only while its field has the focus. */
export function TextField({ value, onChange }: TextFieldProps) {
  const [, rerender] = useReducer((count: number) => count + 1, 0);

  // Keys that arrive together are all handled before the next render, so each
  // has to see what the one before it did.
  const draft = useRef({
    characters: splitCharacters(value),
    cursor: splitCharacters(value).length,
  });

  const { characters, cursor } = draft.current;

  function moveTo(position: number) {
    const { characters: current } = draft.current;

    draft.current.cursor = Math.max(0, Math.min(current.length, position));
    rerender();
  }

  function replace(before: string, after: string) {
    draft.current = {
      characters: splitCharacters(before + after),
      cursor: splitCharacters(before).length,
    };

    rerender();
    onChange(before + after);
  }

  function split(beforeEnd: number, afterStart: number) {
    const { characters: current } = draft.current;

    return [
      current.slice(0, Math.max(0, beforeEnd)).join(""),
      current.slice(afterStart).join(""),
    ] as const;
  }

  function eraseBack() {
    const position = draft.current.cursor;

    if (position > 0) {
      replace(...split(position - 1, position));
    }
  }

  function eraseForward() {
    const { characters: current, cursor: position } = draft.current;

    if (position < current.length) {
      replace(...split(position, position + 1));
    }
  }

  function insert(text: string) {
    const position = draft.current.cursor;
    const [before, after] = split(position, position);

    replace(before + text.replace(CONTROL_RE, ""), after);
  }

  // Ink hands over keys pressed at once as one text, control characters and all
  function type(text: string) {
    for (const part of text.split(EDITING_KEYS_RE)) {
      if (part === CLEAR_KEY) {
        replace("", "");
      } else if (ERASE_KEYS.includes(part)) {
        eraseBack();
      } else if (part) {
        insert(part);
      }
    }
  }

  usePaste(insert);

  useInput((input, key) => {
    const position = draft.current.cursor;

    if (key.leftArrow) {
      moveTo(position - 1);
    } else if (key.rightArrow) {
      moveTo(position + 1);
    } else if (key.home) {
      moveTo(0);
    } else if (key.end) {
      moveTo(Number.POSITIVE_INFINITY);
    } else if (key.backspace) {
      eraseBack();
    } else if (key.delete) {
      eraseForward();
    } else if (key.ctrl && input === "u") {
      replace("", "");
    } else if (input && !key.ctrl && !key.meta && !key.return && !key.tab) {
      type(input);
    }
  });

  return (
    <Text wrap={cursor < characters.length ? "truncate-end" : "truncate-start"}>
      {characters.slice(0, cursor).join("")}
      <Text inverse>{characters[cursor] ?? " "}</Text>
      {characters.slice(cursor + 1).join("")}
    </Text>
  );
}
