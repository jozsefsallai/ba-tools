import { Box, Text, useInput } from "ink";
import { useState } from "react";

import {
  type AllStudentNames,
  STUDENT_LOCALES,
} from "@/lib/game-data/students.server";
import {
  checkBase,
  checkName,
  checkStudentId,
  type KnownStudent,
  LOCALE_NAMES,
  suggestBase,
  suggestId,
  suggestNames,
} from "../students";
import { KeyHints } from "./key-hints";
import type { Question } from "./store";
import { TextField } from "./text-field";
import { COLORS } from "./theme";

const LABEL_WIDTH = 20;

const LISTED_MATCHES = 5;

const NAME_PARTS = [
  "name",
  "firstName",
  "lastName",
] as const;

// Each row of the form, with its fields' keys
const FORM_ROWS = [
  {
    label: "Base variant ID",
    fields: [
      "base",
    ],
  },
  ...STUDENT_LOCALES.map((locale) => ({
    label: LOCALE_NAMES[locale],
    fields: NAME_PARTS.map((part) => `${locale}.${part}`),
  })),
  {
    label: "Student ID",
    fields: [
      "id",
    ],
  },
];

const FIELDS = FORM_ROWS.flatMap((row) => row.fields);

type StudentFormProps = {
  question: Extract<
    Question,
    {
      kind: "student";
    }
  >;
};

type FormFieldProps = {
  value: string;
  isFocused: boolean;
  isEdited: boolean;
  hasError: boolean;
  onChange: (value: string) => void;
};

function FormField({
  value,
  isFocused,
  isEdited,
  hasError,
  onChange,
}: FormFieldProps) {
  if (isFocused) {
    return <TextField value={value} onChange={onChange} />;
  }

  if (!value) {
    return (
      <Text color={hasError ? COLORS.error : undefined} dimColor={!hasError}>
        {hasError ? "needed" : "-"}
      </Text>
    );
  }

  return (
    <Text
      color={hasError ? COLORS.error : undefined}
      dimColor={!isEdited && !hasError}
      wrap="truncate-end"
    >
      {value}
    </Text>
  );
}

/** Which student the base field means, or the ones it could become. */
function baseHint(value: string, known: KnownStudent[]) {
  if (!value) {
    return "Leave it empty for a student who is no alt.";
  }

  const student = known.find(({ id }) => id === value);

  if (student) {
    return student.names.en.name;
  }

  return known
    .filter(({ id, baseVariantId }) => !baseVariantId && id.startsWith(value))
    .slice(0, LISTED_MATCHES)
    .map(({ id }) => id)
    .join(", ");
}

/**
 * A new student's names and IDs, filled in as far as they can be told. What's
 * left untouched follows the fields it's worked out from.
 */
export function StudentForm({ question }: StudentFormProps) {
  const { data, known, answer } = question;

  const [edits, setEdits] = useState<Record<string, string>>({});
  const [focused, setFocused] = useState(0);
  const [showErrors, setShowErrors] = useState(false);

  const baseId = (edits.base ?? suggestBase(data, known)?.id ?? "").trim();
  const base = known.find(({ id }) => id === baseId);
  const suggested = suggestNames(data, base, known);

  const names = Object.fromEntries(
    STUDENT_LOCALES.map((locale) => [
      locale,
      Object.fromEntries(
        NAME_PARTS.map((part) => [
          part,
          (edits[`${locale}.${part}`] ?? suggested[locale][part]).trim(),
        ]),
      ),
    ]),
  ) as AllStudentNames;

  const id = (edits.id ?? suggestId(data, base, names, known)).trim();

  const values: Record<string, string> = {
    base: baseId,
    id,
    ...Object.fromEntries(
      STUDENT_LOCALES.flatMap((locale) =>
        NAME_PARTS.map((part) => [
          `${locale}.${part}`,
          names[locale][part],
        ]),
      ),
    ),
    // Untrimmed, or a space could never be typed at the end
    ...edits,
  };

  const errors: Record<string, string | null> = {
    base: checkBase(baseId, known),
    id: checkStudentId(id, known),
    ...Object.fromEntries(
      STUDENT_LOCALES.flatMap((locale) =>
        NAME_PARTS.map((part) => [
          `${locale}.${part}`,
          checkName(part, names[locale][part]),
        ]),
      ),
    ),
  };

  const field = FIELDS[focused];

  function moveRow(offset: number) {
    const row = FORM_ROWS.findIndex(({ fields }) => fields.includes(field));

    const next =
      FORM_ROWS[(row + offset + FORM_ROWS.length) % FORM_ROWS.length].fields;

    const column = FORM_ROWS[row].fields.indexOf(field);

    setFocused(FIELDS.indexOf(next[Math.min(column, next.length - 1)]));
  }

  function save() {
    const invalid = FIELDS.findIndex((key) => errors[key]);

    if (invalid !== -1) {
      setShowErrors(true);
      setFocused(invalid);
      return;
    }

    answer({
      id,
      baseVariantId: base?.id ?? null,
      names,
    });
  }

  useInput((input, key) => {
    if (key.ctrl && input === "s") {
      save();
    } else if (key.return && focused === FIELDS.length - 1) {
      save();
    } else if (key.return || (key.tab && !key.shift)) {
      setFocused((focused + 1) % FIELDS.length);
    } else if (key.tab) {
      setFocused((focused + FIELDS.length - 1) % FIELDS.length);
    } else if (key.downArrow) {
      moveRow(1);
    } else if (key.upArrow) {
      moveRow(-1);
    }
  });

  const error = showErrors ? errors[field] : null;

  return (
    <Box flexDirection="column" flexGrow={1} rowGap={1}>
      <Box columnGap={2}>
        <Text bold color={COLORS.accent}>
          New student: {data.Name}
        </Text>

        <Text dimColor>
          {data.DevName} {data.StarGrade}★ {data.School}
        </Text>
      </Box>

      <Box flexDirection="column">
        <Box marginLeft={LABEL_WIDTH + 2} columnGap={2}>
          {[
            "Display name",
            "First name",
            "Last name",
          ].map((heading) => (
            <Box key={heading} flexGrow={1} flexBasis={0}>
              <Text dimColor>{heading}</Text>
            </Box>
          ))}
        </Box>

        {FORM_ROWS.map((row) => (
          <Box key={row.label} columnGap={2}>
            <Box width={LABEL_WIDTH} flexShrink={0}>
              <Text bold={row.fields.includes(field)}>{row.label}</Text>
            </Box>

            {row.fields.map((key) => (
              <Box key={key} flexGrow={1} flexBasis={0} minWidth={0}>
                <FormField
                  value={values[key]}
                  isFocused={key === field}
                  isEdited={key in edits}
                  hasError={showErrors && Boolean(errors[key])}
                  onChange={(value) =>
                    setEdits((current) => ({
                      ...current,
                      [key]: value,
                    }))
                  }
                />
              </Box>
            ))}
          </Box>
        ))}
      </Box>

      <Box height={1}>
        {error ? (
          <Text color={COLORS.error}>{error}</Text>
        ) : (
          <Text dimColor>
            {field === "base" ? baseHint(baseId, known) : ""}
          </Text>
        )}
      </Box>

      <KeyHints
        hints={[
          [
            "enter/tab",
            "next field",
          ],
          [
            "↑↓",
            "row",
          ],
          [
            "ctrl+u",
            "clear",
          ],
          [
            "ctrl+s",
            "save",
          ],
          [
            "ctrl+c",
            "quit without saving",
          ],
        ]}
      />
    </Box>
  );
}
