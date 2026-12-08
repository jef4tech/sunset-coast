import { WebSocketServer } from 'ws';
import { attachSession } from './relay.mjs';

const host = process.env.SESSION_HOST || '127.0.0.1';
const port = Number(process.env.SESSION_PORT || 8787);
const server = new WebSocketServer({ host, port, maxPayload: 1024, perMessageDeflate: false });
attachSession(server);
server.on('listening', () =>
  console.log('Sunset Coast session listening on ws://' + host + ':' + port),
);
