import { cleanup, configure } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "./server";

// How long findBy and waitFor wait before they give up (default 1 s: too short for the 305-step plan on a busy or slow
// machine). It changes no assertion; a passing test does not wait longer.
configure({ asyncUtilTimeout: 5000 });

// A request no handler answers fails the test, so no test reaches the network by accident.
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => {
  cleanup();
  if (typeof sessionStorage !== "undefined") sessionStorage.clear(); // the choice of the demo lasts as long as a tab
  server.resetHandlers();
});
afterAll(() => server.close());

// jsdom has no layout: React Flow (the map) needs a ResizeObserver to exist; this one never reports a size.
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// (two test files run without a page.) jsdom's scrollTo only prints "not implemented"; the layout restores the scroll place after each navigation.
if (typeof window !== "undefined") window.scrollTo = () => {};

// jsdom has no canvas and prints an error when asked for one: the background then draws nothing, as in a browser
// without it. backdrop.test.tsx puts a recording one in its place.
if (typeof HTMLCanvasElement !== "undefined") HTMLCanvasElement.prototype.getContext = () => null;
