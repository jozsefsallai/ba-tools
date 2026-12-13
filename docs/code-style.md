# Code style

How code in this repo is written, by people and agents alike. Read the whole page before writing or cleaning up code. These are guidelines, not a gate: follow them, and use judgment where they don't fit.

The goal is code that reads easily: short steps with room between them, the file's vocabulary (constants and types) at the top, and no cleverness that needs a comment to follow.

Biome checks three of the rules (`pnpm lint`): `type` over `interface` (`style/useConsistentTypeDefinitions`), function declarations over arrow assignments (`nursery/useConsistentFunctionStyle`) and no nested ternaries (`style/noNestedTernary`). When one has to be broken, say why next to it: `// biome-ignore lint/<group>/<rule>: reason`. Everything else is left to whoever writes and reviews the code. To bring existing files in line, agents can use the `tidy-code` skill (`.agents/skills/tidy-code/SKILL.md`).

## Spacing

Separate the steps of the code with empty lines, so each one can be read on its own. Put an empty line:

- around every statement that spans more than one line (`if`, loops, `try`, multi-line declarations and calls);
- before a statement with a comment above it;
- between hooks with different names (see [Hooks](#hooks));
- between top-level statements of different kinds (imports, constants, types, functions) and around multi-line ones;
- between class members when either spans more than one line;
- between `case` clauses when either has more than one statement;
- between JSX siblings when either spans more than one line (not inside runs of text, `{" "}` or `<br />`).

Short single-line statements may sit together when they belong together. Add an empty line between them when they're separate steps.

```tsx
// Bad
const rows = parseRows(text);
if (rows.length === 0) {
  return [];
}
const header = rows[0];
return rows.slice(1).map((row) => toEntry(header, row));

// Good
const rows = parseRows(text);

if (rows.length === 0) {
  return [];
}

const header = rows[0];

return rows.slice(1).map((row) => toEntry(header, row));
```

```tsx
// Good
<div className="flex flex-col gap-2">
  <PlateLabel>{label}</PlateLabel>

  <Link
    href={`/students/${student.id}`}
    className="flex items-center gap-4"
  >
    {student.name}
  </Link>
</div>
```

## File order

A file reads top to bottom as: imports, SCREAMING_SNAKE_CASE constants, types, then the code (functions, components, other values, exports). A constant whose value needs code further down (a function of the file, another value) stays below it.

```ts
import { clamp } from "@/lib/math";

const MAX_SCALE = 1.75;
const ENEMY_RADIUS = 0.5;

type BoardProps = {
  scale: number;
};

export function Board({ scale }: BoardProps) {
  // ...
}
```

## Constants

- Fixed values (limits, sizes, lookup tables, colors, keys) are top-level `SCREAMING_SNAKE_CASE` constants, above the types.
- Don't declare them inside functions or components. If a value can't be top-level (it needs a translation function or props), it's not a constant: give it a camelCase name, or build it with a function.
- A computed value inside a function is camelCase, whatever it holds.

## Types

- Use `type`, not `interface`. Interfaces are only for declaration merging and module augmentation (`declare global`, `declare module`), with a `biome-ignore` saying so.
- Declare types at the top level, above the code, never inside a function.
- Before declaring a type, look for one that already holds the same data: the Prisma models (`~prisma`), Convex's `Doc<"...">` and validators (`Infer<typeof ...>`), `src/lib/game-data/contract.ts`, the feature's `_lib`, and the types of the functions you're calling. Derive from them (`Pick`, `Omit`, `Parameters`, `ReturnType`, indexed access like `MissionMapUnit["grade"]`) instead of writing a copy. Repeated shapes like `{ x: number; y: number }` get one named type.
- Props with one or two fields may be typed inline. More than that gets a named `ComponentNameProps` type above the component.

```tsx
// Bad
export function StudentFace({
  student,
  caption,
  isOwn,
}: {
  student: LayoutStudent;
  caption: string;
  isOwn?: boolean;
}) {}

// Good
type StudentFaceProps = {
  student: LayoutStudent;
  caption: string;
  isOwn?: boolean;
};

export function StudentFace({ student, caption, isOwn }: StudentFaceProps) {}
```

## Functions

- Every named function is a `function` declaration, wherever it is: top level, inside components (event handlers too) and inside other functions. Arrow functions are for function arguments and inline values: callbacks, `useCallback`/`useMemo` bodies, JSX props, object properties.
- An arrow assigned to a variable is only fine when the variable needs a declared function type (`const handleNavigate: LinkProps["onNavigate"] = (event) => {...}`), or when it uses the surrounding `this`.
- Don't declare a function inside another unless it needs the outer function's variables (handlers that use state and props, an effect's listeners). Otherwise make it a top-level function and pass in what it needs.
- A function declaration is hoisted, so TypeScript doesn't narrow outer variables inside it. When it reads something narrowed outside (`if (!worker) return;`), pass the value in as a parameter, or assign the narrowed value to a `const` first.

```tsx
// Bad
const isBeacon = (object: MissionMapObject) => object.type === "Beacon";

function Board() {
  const handleClick = () => setOpen(true);
}

// Good
function isBeacon(object: MissionMapObject) {
  return object.type === "Beacon";
}

function Board() {
  function handleClick() {
    setOpen(true);
  }
}
```

## Conditionals

No nested ternaries. Use a function with `if`s and early returns, a lookup object, or for JSX a small component or an early `return`.

```tsx
// Bad
const label = score > 90 ? "great" : score > 50 ? "good" : "poor";

// Good
function scoreLabel(score: number) {
  if (score > 90) {
    return "great";
  }

  if (score > 50) {
    return "good";
  }

  return "poor";
}
```

```tsx
// Bad
{loading ? <Spinner /> : error ? <ErrorNote error={error} /> : <List items={items} />}

// Good
function Results({ loading, error, items }: ResultsProps) {
  if (loading) {
    return <Spinner />;
  }

  if (error) {
    return <ErrorNote error={error} />;
  }

  return <List items={items} />;
}
```

## Hooks

Group calls to the same hook and put an empty line between groups: `useTranslations` first, then data and context hooks, `useState`, `useRef`, derived values (`useMemo`), callbacks and effects. Statements that use a hook's result can follow it in its group.

```tsx
const t = useTranslations();

const { students } = useStudents();

const [open, setOpen] = useState(false);
const [query, setQuery] = useState("");

const inputRef = useRef<HTMLInputElement>(null);
```

## Comments

Code should explain itself through names and structure. Comment only what it can't say:

- why something is done in a non-obvious way (a browser quirk, a game rule, a workaround and what it works around);
- the model behind complex logic: the mx-data-sync contract, the OCR and screenshot scanners, the mission solver, the renderers.

Don't comment what the next line plainly does, don't put JSDoc on exports, parameters or properties whose names already say it all, and don't leave commented-out code. `biome-ignore` reasons are always welcome.

## Writing

This goes for comments, docs, user-facing text, prompts and API or MCP descriptions:

- Write three dots (`...`), not the ellipsis character (`…`). Translators may use whatever their language does.
- Write PVP in capitals, not PvP. This is about text: lowercase names (`/pvp`, `pvpMatches`, `list_pvp_seasons`) stay lowercase, and identifiers follow the code around them.

## Components

- A component that isn't tied to its feature (a pill, a badge, a stat row, an empty state, an icon wrapper) goes in `src/components/common/` with props that make it reusable, not in the feature's `_components`. Check `src/components/common/` and `src/components/ui/` before writing a new one.
- Components shared by a few features of one area go in that area's folder under `src/components/` (`roadmap/`, `timelines/`, `raid/`).
- `_components` and `_lib` folders hold what only their route uses.
- Split a component when a part of its JSX is its own piece of UI with its own state or logic, instead of growing one long return.
