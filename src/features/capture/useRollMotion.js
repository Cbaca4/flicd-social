import React from "react";
import { ROLL_FRAME_MS } from "./rollMotion.js";

// The caller owns the frame index and the authorized media lifetime.
export function useRollMotion({ enabled, ready, index, count, onAdvance }) {
  const [requested, setRequested] = React.useState(false);
  const playing = enabled && requested;
  const pause = React.useCallback(() => setRequested(false), []);
  const toggle = () => {
    if (enabled) setRequested(value => !value);
  };

  React.useEffect(() => {
    if (!enabled) pause();
  }, [enabled, pause]);

  React.useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) pause();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [pause]);

  React.useEffect(() => {
    if (!playing || !ready) return undefined;
    const timer = setTimeout(() => {
      if (index + 1 < count) onAdvance(index + 1);
      else pause();
    }, ROLL_FRAME_MS);
    return () => clearTimeout(timer);
  }, [playing, ready, index, count, onAdvance, pause]);

  return { playing, pause, toggle };
}
