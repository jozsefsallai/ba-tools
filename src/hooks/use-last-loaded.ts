import { useEffect, useRef } from "react";

export function useLastLoaded<T>(value: T | undefined) {
  const last = useRef(value);

  useEffect(() => {
    if (value !== undefined) {
      last.current = value;
    }
  }, [
    value,
  ]);

  return value === undefined ? last.current : value;
}
