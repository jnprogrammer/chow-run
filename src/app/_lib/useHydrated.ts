"use client";

import { useEffect, useState } from "react";

/**
 * False until the page's scripts are running. Buttons wired to JavaScript stay disabled
 * until then, so a quick tap on a slow phone doesn't reload the page and lose what was typed.
 */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}
