"use client";

import { useEffect } from "react";

/** Loads the town once the words can be read. */
export function Walk() {
  useEffect(() => {
    void import("@/lib/walk").then(({ startWalk }) => startWalk());
  }, []);
  return null;
}
