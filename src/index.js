"use strict";

/**
 * Public entry point for throttle-decorator-tools.
 *
 * Re-exports the core decorator so consumers can import from the package root.
 * Keeping the implementation in core.js makes the public surface tiny and
 * stable while still allowing internal helpers to be tested directly if ever
 * needed.
 */
export { throttle } from "./core.js";
