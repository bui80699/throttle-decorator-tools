"use strict";

import test from "node:test";
import assert from "node:assert/strict";
import { throttle } from "../src/core.js";

/**
 * Minimal fake clock so tests never depend on wall-clock time. The scheduler
 * runs callbacks synchronously when `tick` is called, which keeps assertions
 * deterministic and avoids sleeping.
 */
function makeClock() {
  let current = 0;
  let nextId = 1;
  const timers = new Map();

  return {
    now: () => current,
    setTimeout: (cb, delay) => {
      const id = nextId++;
      timers.set(id, { cb, at: current + delay });
      return id;
    },
    clearTimeout: (id) => {
      timers.delete(id);
    },
    tick: (ms) => {
      current += ms;
      const due = [...timers.entries()]
        .filter(([, t]) => t.at <= current)
        .sort((a, b) => a[1].at - b[1].at);
      for (const [id, t] of due) {
        timers.delete(id);
        t.cb();
      }
    },
    pending: () => timers.size,
  };
}

test("runs immediately on first call", () => {
  const clock = makeClock();
  const calls = [];
  const fn = throttle((x) => calls.push(x), 100, clock);
  fn(1);
  assert.deepEqual(calls, [1]);
});

test("drops intermediate calls and runs the trailing call once", () => {
  const clock = makeClock();
  const calls = [];
  const fn = throttle((x) => calls.push(x), 100, clock);

  fn(1); // leading
  fn(2); // dropped, remembered
  fn(3); // dropped, remembered
  assert.deepEqual(calls, [1]);

  clock.tick(100);
  assert.deepEqual(calls, [1, 3]);
});

test("does not schedule a trailing call when nothing is pending", () => {
  const clock = makeClock();
  const calls = [];
  const fn = throttle((x) => calls.push(x), 100, clock);

  fn(1);
  clock.tick(100);
  assert.deepEqual(calls, [1]);
  assert.equal(clock.pending(), 0);
});

test("allows a new leading call after the interval elapses", () => {
  const clock = makeClock();
  const calls = [];
  const fn = throttle((x) => calls.push(x), 100, clock);

  fn(1);
  clock.tick(100);
  fn(2);
  assert.deepEqual(calls, [1, 2]);
});

test("uses the most recent arguments for the trailing call", () => {
  const clock = makeClock();
  const calls = [];
  const fn = throttle((...args) => calls.push(args), 100, clock);

  fn("a");
  fn("b", 2);
  fn("c", 3);
  clock.tick(100);
  assert.deepEqual(calls, [["a"], ["c", 3]]);
});

test("cancel prevents the pending trailing call", () => {
  const clock = makeClock();
  const calls = [];
  const fn = throttle((x) => calls.push(x), 100, clock);

  fn(1);
  fn(2);
  fn.cancel();
  clock.tick(100);
  assert.deepEqual(calls, [1]);
  assert.equal(clock.pending(), 0);
});

test("cancel resets so the next call runs immediately", () => {
  const clock = makeClock();
  const calls = [];
  const fn = throttle((x) => calls.push(x), 100, clock);

  fn(1);
  fn(2);
  fn.cancel();
  fn(3);
  assert.deepEqual(calls, [1, 3]);
});

test("preserves `this` for both leading and trailing calls", () => {
  const clock = makeClock();
  const seen = [];
  const obj = {
    value: 42,
    method: throttle(function () {
      seen.push(this.value);
    }, 100, clock),
  };

  obj.method();
  obj.method();
  clock.tick(100);
  assert.deepEqual(seen, [42, 42]);
});

test("interval of zero runs every call immediately", () => {
  const clock = makeClock();
  const calls = [];
  const fn = throttle((x) => calls.push(x), 0, clock);

  fn(1);
  fn(2);
  fn(3);
  assert.deepEqual(calls, [1, 2, 3]);
});

test("throws on non-function first argument", () => {
  assert.throws(() => throttle(null, 100), TypeError);
  assert.throws(() => throttle(42, 100), TypeError);
});

test("throws on invalid interval", () => {
  assert.throws(() => throttle(() => {}, -1), RangeError);
  assert.throws(() => throttle(() => {}, NaN), RangeError);
  assert.throws(() => throttle(() => {}, Infinity), RangeError);
});
