import { WebSocketServer, WebSocket } from 'ws';
import { createSession } from './session.mjs';

const host = process.env.SESSION_HOST || '127.0.0.1';
const port = Number(process.env.SESSION_PORT || 8787);
const server = new WebSocketServer({ host, port, maxPayload: 1024, perMessageDeflate: false });
const room = createSession();
const clients = new Map();
server.on('listening', () =>
  console.log('Sunset Coast session listening on ws://' + host + ':' + port),
);
server.on('connection', (socket, request) => {
  const token = new URL(request.url, 'http://localhost').searchParams.get('resume');
  const id = room.join(token);
  if (!id) return socket.close(1008, 'Session full');
  const peer = { id, lastPong: performance.now() };
  clients.set(socket, peer);
  socket.on('pong', () => {
    peer.lastPong = performance.now();
  });
  socket.on('error', () => socket.terminate());
  socket.on('close', () => {
    room.leave(id);
    clients.delete(socket);
  });
  socket.on('message', (bytes, binary) => {
    if (binary) return socket.close(1003, 'Expected JSON');
    let msg;
    try {
      msg = JSON.parse(bytes.toString());
    } catch {
      return socket.close(1007, 'Invalid JSON');
    }
    room.receive(id, msg, performance.now());
  });
  socket.send(JSON.stringify({ type: 'welcome', id, resume: room.tokenFor(id) }));
  socket.send(JSON.stringify(room.snapshot()));
});
let last = performance.now(),
  frames = 0;
setInterval(() => {
  const now = performance.now();
  room.tick(Math.min((now - last) / 1000, 0.05), now);
  last = now;
  if (++frames % 2) return;
  const packet = JSON.stringify(room.snapshot());
  for (const [socket, peer] of clients) {
    if (now - peer.lastPong > 4000) {
      socket.terminate();
      continue;
    }
    if (socket.readyState !== WebSocket.OPEN) continue;
    if (frames % 40 === 0) socket.ping();
    if (socket.bufferedAmount < 8192) socket.send(packet);
  }
}, 25);
