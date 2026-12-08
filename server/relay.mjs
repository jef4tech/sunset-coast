import { WebSocket } from 'ws';
import { createSession } from './session.mjs';

export function attachSession(server) {
  const room = createSession();
  const clients = new Map();
  server.on('connection', (socket, request) => {
    const token = new URL(request.url || '/', 'http://localhost').searchParams.get('resume');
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
      peer.lastPong = performance.now();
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
  const timer = setInterval(() => {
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
  server.on('close', () => clearInterval(timer));
  return { room, clients, timer };
}
