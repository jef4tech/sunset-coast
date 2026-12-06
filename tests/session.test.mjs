import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSession } from '../server/session.mjs';

function parkingLot() {
  const room = createSession();
  const a = room.join(),
    b = room.join();
  let seq = 0,
    time = 0;
  const send = (id, type, fields = {}) => room.receive(id, { type, seq: ++seq, ...fields }, time);
  function walk(id, right, forward, steps) {
    for (let i = 0; i < steps; i++) {
      send(id, 'input', { right, forward, turn: 0 });
      room.tick(0.05, (time += 50));
    }
    send(id, 'input', { right: 0, forward: 0, turn: 0 });
  }
  walk(a, 1, 0, 102);
  walk(b, 1, 0, 94);
  walk(a, 0, 1, 92);
  walk(b, 0, 1, 92);
  return { room, a, b, send, walk };
}

test('ten contested and duplicate requests yield one driver and a recoverable loser', () => {
  const { room, a, b, send } = parkingLot();
  for (let i = 0; i < 10; i++) {
    const [first, second] = i % 2 ? [a, b] : [b, a];
    send(first, 'enter', { car: 'Car 1' });
    send(second, 'enter', { car: 'Car 1' });
    send(first, 'enter', { car: 'Car 2' });
    const state = room.snapshot();
    assert.deepEqual(
      state.cars.map((c) => c.driver),
      [first, null],
    );
    assert.equal(state.players.find((p) => p.id === second).notice, 'Vehicle occupied');
    send(second, 'exit');
    send(first, 'exit');
    send(first, 'exit');
    assert.equal(room.snapshot().cars[0].driver, null);
  }
});

test('disconnect releases immediately; rejoin receives a fresh identity and exactly two cars', () => {
  const { room, a, b, send, walk } = parkingLot();
  send(a, 'enter', { car: 'Car 1' });
  walk(a, 0, 1, 12);
  room.leave(a);
  const fresh = room.join();
  assert.notEqual(fresh, a);
  assert.equal(room.snapshot().cars.length, 2);
  assert.equal(
    room.snapshot().players.some((p) => p.id === a),
    false,
  );
  send(b, 'enter', { car: 'Car 1' });
  assert.equal(room.snapshot().cars[0].driver, b);
});

test('replaying a previous interaction cannot release or reacquire a seat', () => {
  const { room, a, b } = parkingLot();
  const enter = { type: 'enter', seq: 1000, car: 'Car 1' };
  const exit = { type: 'exit', seq: 1001 };
  room.receive(a, enter, 10000);
  room.receive(a, enter, 10001);
  room.receive(b, exit, 10002);
  assert.equal(room.snapshot().cars[0].driver, a);
  room.receive(a, exit, 10003);
  room.receive(a, enter, 10004);
  room.receive(a, exit, 10005);
  assert.equal(room.snapshot().cars[0].driver, null);
});

test('reset cannot alter another driver, stale input expires and malformed axes are ignored', () => {
  const { room, a, b, send, walk } = parkingLot();
  send(a, 'enter', { car: 'Car 1' });
  walk(b, -1, 0, 38);
  send(b, 'enter', { car: 'Car 2' });
  assert.equal(room.snapshot().cars[1].driver, b);
  const before = room.snapshot();
  send(a, 'reset');
  assert.deepEqual(room.snapshot().cars[1], before.cars[1]);
  assert.deepEqual(room.snapshot().players[1], before.players[1]);
  const start = room.snapshot().players[0].x;
  send(a, 'input', { forward: 0, right: 100, turn: 0 });
  room.tick(0.05, 1e6);
  assert.equal(room.snapshot().players[0].x, start);
  send(a, 'input', { forward: 0, right: 1, turn: 0 });
  room.tick(0.05, 1e6);
  assert.equal(room.snapshot().players[0].x, start);
});
