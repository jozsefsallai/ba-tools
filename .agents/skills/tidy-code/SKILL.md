---
name: tidy-code
description: Clean up code so it follows the repo's code style (docs/code-style.md) - spacing, file order, comments, nested functions, duplicated types, nested ternaries, generic components. Covers the files changed in the worktree unless given files or a directory. Use when asked to tidy, clean up or restyle code, or after a large change written in a hurry.
---

# Tidy code

Bring code in line with `docs/code-style.md` without changing what it does. Read that guide first; this skill is the procedure.

## 1. Pick the files

If you were given files or a directory, use those. Otherwise take the files changed in the worktree, committed or not, compared with the last commit, plus new files:

```bash
git diff --name-only HEAD
git ls-files --others --exclude-standard
```

Keep the source files (`.ts`, `.tsx`, `.js`, `.cjs`, `.mjs`) and leave out `src/components/ui/`, generated code (`convex/_generated/`, `src/lib/db/generated/`) and `vendor/`. In files that were only edited, not created, tidy the code the change touched and what's around it; don't rewrite the rest of the file unless asked to.

## 2. Let the tools do the mechanical part

```bash
npx biome check --write <files>
```

Biome flags nested ternaries, `interface`s and arrow functions assigned to variables. Fix those by hand in step 3, or, rarely, keep one with a `// biome-ignore lint/<group>/<rule>: reason` comment.

## 3. Read each file top to bottom and fix

Work through the code, not just the lint output:

- **Spacing**: put empty lines around multi-line statements, before commented statements, between groups of different hooks, between multi-line JSX siblings, and between logical steps (before a `return` that follows a computation, between unrelated statements).
- **Order**: imports, then `SCREAMING_SNAKE_CASE` constants, then types, then code. A constant that needs a function of the file stays below it.
- **Nested types and constants**: move them to the top level. A "constant" that needs props or `t` isn't one: rename it camelCase or build it with a function taking what it needs.
- **Inline props**: props with more than two fields get a named `...Props` type above the component.
- **Nested ternaries**: turn them into a function with early returns, a lookup object, or a small component. Name the function after what it returns.
- **Functions**: named functions are `function` declarations, handlers inside components too. A function declared inside another that doesn't use the outer function's variables moves to the top level. Hoisted declarations lose TypeScript's narrowing of outer variables: pass the narrowed value in, or assign it to a `const` first.
- **Comments**: delete comments that restate the code, JSDoc that repeats a name, section banners, and commented-out code. Keep (and tighten) comments that explain a non-obvious why or a complex model (OCR, solver, renderers, the mx-data-sync contract). When in doubt about domain knowledge (game rules, browser quirks), keep it.
- **Duplicated types**: search for an existing type before keeping a local one (Prisma models, Convex `Doc<>`/validators, `src/lib/game-data/contract.ts`, the feature's `_lib`). Replace copies with the original or a derivation (`Pick`, `Omit`, indexed access). Give repeated inline shapes one named type.
- **Generic components**: a feature component that isn't tied to its feature (a pill, badge, card shell, stat row, empty state) moves to `src/components/common/` with props that make it reusable; update the imports. Check `src/components/common/` first and reuse what's there instead of adding a near-copy.
- **Writing**: three dots (`...`), not `…`; PVP, not PvP, in comments and text.

Don't rename exports, change behavior, restructure working algorithms, or touch `src/components/ui/`, generated code or `vendor/`. Leave translation keys, analytics events and public API shapes alone.

## 4. Verify

```bash
npx biome check --write <files>
npx tsc --noEmit
```

Both must be clean. Mention anything you weren't sure about, such as a moved component or a deleted comment that might have held knowledge.
