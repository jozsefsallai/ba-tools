import { Box, type DOMElement, Text, useBoxMetrics, useInput } from "ink";
import { type ReactNode, useRef, useState } from "react";

type ScrollViewProps = {
  children: ReactNode;
  /** Keeps the end in view, for logs. */
  followEnd?: boolean;
};

function scrollHint(below: number) {
  return below > 0
    ? `${below} more below, PgUp/PgDn to scroll`
    : "End, PgUp to scroll back";
}

/** Takes the height it's given and scrolls with Page Up and Page Down. */
export function ScrollView({ children, followEnd = false }: ScrollViewProps) {
  const [requested, setRequested] = useState<number | null>(null);

  // biome-ignore lint/style/noNonNullAssertion: Ink's hook takes a ref that is only empty before mounting
  const viewRef = useRef<DOMElement>(null!);
  // biome-ignore lint/style/noNonNullAssertion: Ink's hook takes a ref that is only empty before mounting
  const contentRef = useRef<DOMElement>(null!);

  const { clientHeight } = useBoxMetrics(viewRef);
  const { height } = useBoxMetrics(contentRef);

  const max = Math.max(0, height - clientHeight);
  const top = Math.min(requested ?? (followEnd ? max : 0), max);
  const page = Math.max(1, clientHeight - 1);
  const below = max - top;

  function scrollTo(next: number) {
    const clamped = Math.max(0, Math.min(max, next));

    setRequested(followEnd && clamped === max ? null : clamped);
  }

  useInput((_, key) => {
    if (key.pageDown) {
      scrollTo(top + page);
    } else if (key.pageUp) {
      scrollTo(top - page);
    } else if (key.home) {
      scrollTo(0);
    } else if (key.end) {
      scrollTo(max);
    }
  });

  return (
    <Box flexDirection="column" flexGrow={1} flexShrink={1} minHeight={0}>
      <Box
        ref={viewRef}
        flexGrow={1}
        flexShrink={1}
        flexBasis={0}
        minHeight={0}
        overflow="hidden"
        contentOffsetY={top}
        flexDirection="column"
      >
        <Box ref={contentRef} flexDirection="column" flexShrink={0}>
          {children}
        </Box>
      </Box>

      <Box flexShrink={0} height={1}>
        <Text dimColor>{max > 0 ? scrollHint(below) : ""}</Text>
      </Box>
    </Box>
  );
}
