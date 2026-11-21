# throttle-decorator-tools

Wraps a function so it executes at most once per configured interval, dropping intermediate calls and executing the trailing call.

## Usage

```js
import { throttle } from "throttle-decorator-tools";

const log = throttle((message) => {
  console.log(message);
}, 200);

log("first");   // runs now
log("second");  // dropped, remembered
log("third");   // dropped, remembered
// after 200ms, runs once with "third"
```

The returned function also has a `cancel()` method to discard any pending trailing call.

## Why this exists

Event streams can fire far faster than the work behind them should run. Throttling
lets a function run immediately, then at most once per interval, while still
honouring the last value that arrived during the quiet period. The trade-off is
that intermediate values are dropped: if every event matters, this is the wrong
tool. If only the latest state matters, the trailing call gives you that without
queuing a backlog.

## Edge cases

- The timer is not started until a call is dropped. A single call followed by
  silence produces no trailing execution.
- Calling `cancel()` clears the pending arguments and any scheduled timer; the
  next call is treated as a fresh leading call.
- `this` is preserved for both the leading and trailing invocations.
- A clock can be supplied via the third argument for testing; the default uses
  `Date.now` and the global timers.
