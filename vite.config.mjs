import { defineConfig } from 'vite';
import { WebSocketServer } from 'ws';
import { attachSession } from './server/relay.mjs';

function attachUpgrade(httpServer) {
  if (!httpServer) return;
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 1024,
    perMessageDeflate: false,
  });
  attachSession(wss);
  httpServer.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname;
    if (pathname !== '/ws') return;
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });
  httpServer.on('close', () => wss.close());
}

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  plugins: [
    {
      name: 'sunset-coast-session',
      configureServer(server) {
        attachUpgrade(server.httpServer);
      },
      configurePreviewServer(server) {
        attachUpgrade(server.httpServer);
      },
    },
  ],
});
