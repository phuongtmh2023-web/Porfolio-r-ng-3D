import { forwardRef } from "react";

/**
 * V18 · the cinematic layer is a single transparent WebGL canvas (Three.js).
 * The chest, its interior, smoke and the manuscript are real 3-D objects rendered
 * here, on top of the approved world painting.
 */
export const Cinematic = forwardRef<HTMLDivElement, { world: number }>(function Cinematic(_props, ref) {
  return (
    <div ref={ref} className="cine" style={{ position: "fixed", inset: 0, zIndex: 60, pointerEvents: "none", display: "none" }}>
      <canvas data-gl className="absolute left-0 top-0" style={{ pointerEvents: "none", touchAction: "none" }} />
    </div>
  );
});
