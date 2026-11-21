"use strict";

/**
 * Throttle a function so it runs at most once per `intervalMs`.
 *
 * The returned function invokes `fn` immediately on the first call. Calls made
 * while the timer is active are remembered; when the timer fires, the most
 * recent arguments are used to run `fn` once more. This trailing execution is
 * what makes throttling useful for event streams where the final state matters
 * more than every intermediate value.
 *
 * A clock is injected rather than using Date.now directly so tests can advance
 * time deterministically without sleeping or depending on wall-clock time.
 *
 * @param {Function} fn - Function to throttle.
 * @param {number} intervalMs - Minimum milliseconds between executions.
 * @param {object} [options]
 * @param {Function} [options.now] - Returns current time in milliseconds.
 * @param {Function} [options.setTimeout] - Schedules a callback.
 * @param {Function} [options.clearTimeout] - Cancels a scheduled callback.
 * @returns {Function} A throttled wrapper with a `cancel` method.
 */
export function throttle(fn, intervalMs, options = {}) {
  if (typeof fn !== "function") {
    throw new TypeError("throttle expects a function as its first argument");
  }
  if (!Number.isFinite(intervalMs) || intervalMs < 0) {
    throw new RangeError("intervalMs must be a non-negative finite number");
  }

  const now = options.now || Date.now;
  const schedule = options.setTimeout || setTimeout;
  const unschedule = options.clearTimeout || clearTimeout;

  let timerId = null;
  let lastRun = -Infinity;
  let pendingArgs = null;
  let context = null;

  function invoke() {
    timerId = null;
    if (pendingArgs !== null) {
      const args = pendingArgs;
      pendingArgs = null;
      lastRun = now();
      fn.apply(context, args);
    }
  }

  function throttled(...args) {
    const current = now();
    const elapsed = current - lastRun;

    if (elapsed >= intervalMs) {
      // No timer is active and enough time has passed: run right away.
      if (timerId !== null) {
        unschedule(timerId);
        timerId = null;
      }
      pendingArgs = null;
      lastRun = current;
      fn.apply(this, args);
      return;
    }

    // Inside the quiet period. Remember only the latest arguments so the
    // trailing call reflects the most recent state rather than a backlog.
    pendingArgs = args;
    context = this;

    if (timerId === null) {
      const remaining = intervalMs - elapsed;
      timerId = schedule(() => invoke(), remaining);
    }
  }

  /**
   * Cancel any pending trailing execution. After cancel, the next call is
   * treated as a fresh leading call.
   */
  throttled.cancel = function cancel() {
    if (timerId !== null) {
      unschedule(timerId);
      timerId = null;
    }
    pendingArgs = null;
    lastRun = -Infinity;
  };

  return throttled;
}
