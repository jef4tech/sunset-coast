import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSession } from '../server/session.mjs';
import { createActivity, tuning } from '../server/activity.mjs';

function district(carId = 'Car 1') {
  const room = createSession();
  const driver = room.join(), observer = room.join();
  let seq = 0, now = 0;
  const send = (type, extra = {}) => room.receive(driver, { type, seq: ++seq, ...extra }, now);
  function move(right, forward, ticks) {
    for (let i=0;i<ticks;i++) {
      send('input',{ right,forward,turn:0 });
      room.tick(0.05,now+=50);
    }
    send('input',{ right:0,forward:0,turn:0 });
  }
  // Approach both bays from the driveway, clear of the plaza planters.
  move(1,0,102);
  move(0,1,89);
  if (carId === 'Car 2') move(-1,0,39);
  move(0,1,4);
  send('enter',{car:carId});
  assert.equal(room.snapshot().cars.find(c=>c.id===carId).driver,driver);
  return {room,driver,observer,send,move,state:()=>room.snapshot()};
}

test('a crawling car can bump and hold the marker without an offence',()=>{
  const {move,state} = district();
  for (let i=0;i<1000 && state().cars[0].z < 40.95;i++) {
    move(0,1,2);
    move(0,0,3);
  }
  move(0,1,120);
  assert.ok(state().cars[0].z > 40.95 && state().cars[0].z <= 40.981);
  assert.equal(state().lastIncident,null);
  assert.equal(state().players[0].wanted,false);
});

test('impact is attributed once before exit, with neutral protected bystander and repeatable repair',()=>{
  const {move,state,send,driver} = district();
  const witness = state().players[1];
  move(0,1,180);
  assert.deepEqual(state().lastIncident,{number:1,driver,car:'Car 1'});
  assert.equal(state().damaged,true);
  move(0,1,200);
  assert.equal(state().lastIncident.number,1);
  send('exit');
  assert.equal(state().cars[0].driver,null);
  assert.equal(state().players[0].wanted,true);
  assert.deepEqual(state().players[1],witness);
  send('enter',{car:'Car 1'});
  send('reset');
  assert.equal(state().players[0].protected,true);
  assert.equal(state().players[0].wanted,true);
  move(1,0,102);
  assert.equal(state().players[0].protected,false);
  move(-1,0,102);
  assert.equal(state().players[0].protected,true);
  assert.equal(state().players[0].wanted,true);
  assert.equal(state().damaged,false);
});

test('disconnect before impact cancels input; disconnect after impact retains wanted only for the returning identity',()=>{
  for (const impact of [false,true]) {
    const {room,driver,move,state} = district();
    const token=room.tokenFor(driver);
    move(0,1,impact?160:20);
    room.leave(driver);
    room.tick(0.05,10000);
    assert.equal(!!state().lastIncident,impact);
    assert.equal(room.join(token),driver);
    assert.equal(state().players.find(p=>p.id===driver).wanted,impact);
    assert.equal(state().players.find(p=>p.id!==driver).wanted,false);
    assert.equal(state().cars[0].driver,null);
  }
});

test('the plaza stops the vehicle footprint but permits a pedestrian to exit the car and walk in',()=>{
  const {move,state,send} = district('Car 2');
  const witness=state().players[1];
  move(0,1,130);
  const car=state().cars[1];
  assert.ok(car.z > -11.2 && car.z+2.07 <= -9);
  assert.deepEqual(state().players[1],witness);
  assert.equal(state().lastIncident,null);
  send('exit');
  move(0,1,45);
  assert.equal(state().players[0].protected,true);
});

test('civilian population can be reduced; blocked traffic waits and yields to a clear waypoint',()=>{
  const activity=createActivity({...tuning,pedestrians:0});
  const start=activity.snapshot()[0];
  for(let i=0;i<40;i++) activity.tick(0.05,(x,z)=>Math.hypot(x-start.x,z-start.z)<5);
  assert.deepEqual(activity.snapshot(),[start]);
  for(let i=0;i<25;i++) activity.tick(0.05,(x,z)=>Math.hypot(x-start.x,z-start.z)<5);
  assert.ok(Math.abs(activity.snapshot()[0].z-start.z)>5);
});
