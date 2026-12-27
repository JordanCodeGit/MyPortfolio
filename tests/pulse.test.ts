import assert from "node:assert/strict";
import { test } from "node:test";
import { Pulse } from "../lib/walk/pulse.ts";

/** A device with its own clock. */
class Device {
  readonly pulse = new Pulse();
  now = 5000;

  /** So many seconds of walking, with this many pictures a second. */
  walk(seconds: number, rate: number) {
    for (let i = 0; i < seconds * rate; i++) this.picture(1000 / rate);
    return this.pulse.tired;
  }

  picture(ms: number) {
    this.now += ms;
    this.pulse.beat(ms, this.now);
  }

  /** Nobody walks for a while. */
  rest(seconds: number) {
    this.now += seconds * 1000;
    this.pulse.recover(this.now);
    return this.pulse.tired;
  }
}

test("a normal device keeps the wind and the walking", () => {
  for (const rate of [24, 30, 60, 144]) assert.equal(new Device().walk(60, rate), 0, `${rate} pictures a second`);
});

test("a slow device loses the wind first, and only then the walking", () => {
  const device = new Device();
  assert.equal(device.walk(1.5, 12), 0);
  assert.equal(device.walk(1, 12), 1);
  assert.equal(device.walk(1.2, 12), 1);
  assert.equal(device.walk(1, 12), 2);
  assert.equal(device.walk(10, 12), 2);
});

test("if it's fast enough without the wind, he goes on walking", () => {
  const device = new Device();
  device.walk(2.5, 12);
  assert.equal(device.walk(15, 40), 1);
});

test("a device that was only busy for a moment gets everything back", () => {
  const device = new Device();
  assert.equal(device.walk(4.5, 12), 2);
  assert.equal(device.rest(20), 2);
  assert.equal(device.rest(25), 1);
  assert.equal(device.walk(5, 60), 1);
  assert.equal(device.rest(25), 0);
  assert.equal(device.walk(60, 60), 0);
});

test("a device that stays slow is asked less and less often", () => {
  const device = new Device();
  const pauses: number[] = [];
  device.walk(4.5, 12);
  for (let i = 0; i < 4; i++) {
    let seconds = 0;
    while (device.rest(1) === 2) seconds++;
    pauses.push(seconds);
    assert.equal(device.walk(2.5, 12), 2);
  }
  assert.ok(pauses.every((pause, i) => i === 0 || pause > pauses[i - 1] * 1.5), pauses.join(", "));
});

test("single hiccups and time away from the page don't count", () => {
  const device = new Device();
  for (let i = 0; i < 30; i++) {
    device.walk(1, 60);
    device.picture(180);
  }
  device.picture(60_000);
  assert.equal(device.walk(1, 60), 0);
  // A tab in the background gets one picture a second.
  assert.equal(device.walk(30, 1), 0);
});
