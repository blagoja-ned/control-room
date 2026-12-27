import { useEffect, useMemo, useRef } from "react";
import { Current, lightsOf, STEP_S, type Eddy, type Light } from "../../data/currents";
import { useKnownSnapshot } from "../../data/useSnapshot";
import { paint, readPalette } from "./paint";
import { ease, eddyOf } from "./scenes";
import { useMotion } from "./useMotion";

const STILL_STEPS = 260; // how far the still picture's lights have come: long enough for whole trails
// Before there is data (the sign-in page), plain lights of one kind.
const NO_DATA: Light[] = Array.from({ length: 90 }, (_, i) => ({ result: "no step", share: (i % 10) / 10 }));

/**
 * What lies behind every page: pools of coloured light (CSS) and the current of the runs (a canvas). For the eye
 * only. It draws at most 30 times a second and one pixel per CSS pixel, not at all while the tab is hidden, and one
 * still picture where motion is not wanted.
 */
export function Backdrop({ section }: { section: string | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const known = useKnownSnapshot();
  const { still } = useMotion();
  const lights = useMemo(() => (known && known.runs.length > 0 ? lightsOf(known.runs) : NO_DATA), [known]);
  const scene = useRef(section); // read by the running loop, so a new page bends the current and does not restart it
  const eddy = useRef<Eddy | null>(null);

  useEffect(() => {
    scene.current = section;
  }, [section]);

  // A canvas is outside React's tree: the effect owns it, with its loop and its listeners, and takes them all down.
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const palette = readPalette(el);
    let width = (el.width = window.innerWidth);
    let height = (el.height = window.innerHeight);
    const current = new Current(lights, width, height);
    const pointer: Eddy = { x: 0, y: 0, radius: 130, speed: 0 };
    let touched = -Infinity;
    let frame = 0;
    let last = 0;

    const advance = () => {
      const goal = eddyOf(scene.current, width, height);
      eddy.current = eddy.current ? ease(eddy.current, goal) : goal;
      pointer.speed += ((performance.now() - touched < 900 ? 95 : 0) - pointer.speed) * 0.08;
      current.step([eddy.current, pointer]);
    };
    const stillPicture = () => {
      for (let i = 0; i < STILL_STEPS; i++) advance();
      paint(ctx, current, palette, width, height);
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < STEP_S * 1000 - 4) return;
      last = now;
      advance();
      paint(ctx, current, palette, width, height);
    };
    const onResize = () => {
      // a phone's address bar changes only the height, over and over: the canvas stays as it is
      if (window.innerWidth === width && Math.abs(window.innerHeight - height) < 120) return;
      width = el.width = window.innerWidth;
      height = el.height = window.innerHeight;
      current.resize(width, height);
      if (still) stillPicture();
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      touched = performance.now();
    };
    const onVisibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden) frame = requestAnimationFrame(loop);
    };

    stillPicture(); // the first picture is a whole one, moving or not
    window.addEventListener("resize", onResize);
    if (!still) {
      frame = requestAnimationFrame(loop);
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.addEventListener("visibilitychange", onVisibility);
    }
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [lights, still]);

  return (
    <div className="backdrop" aria-hidden="true" data-section={section ?? "none"} data-still={still}>
      <div className="pool pool-one" />
      <div className="pool pool-two" />
      <div className="horizon" />
      <canvas ref={canvas} />
    </div>
  );
}
