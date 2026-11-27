// Local development server for Langit Kurir
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const baseDirectory = path.join(path.dirname(fileURLToPath(import.meta.url)), 'game');
const defaultPort = 8080;

const portArgIndex = process.argv.indexOf('--port');
const port = portArgIndex !== -1 && Number(process.argv[portArgIndex + 1])
  ? Number(process.argv[portArgIndex + 1])
  : defaultPort;

const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
};

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${port}`);
  let normalizedPath = path.normalize(decodeURIComponent(reqUrl.pathname));
  if (normalizedPath.endsWith('/')) {
    normalizedPath += 'index.html';
  }

  const resolvedFilePath = path.resolve(path.join(baseDirectory, normalizedPath));
  if (!resolvedFilePath.startsWith(baseDirectory)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Access Denied');
    return;
  }

  fs.stat(resolvedFilePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }

    const extension = path.extname(resolvedFilePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': contentTypes[extension] || 'application/octet-stream',
      'Content-Length': stats.size,
      'Cache-Control': 'no-cache',
    });

    fs.createReadStream(resolvedFilePath).pipe(res);
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Langit Kurir running at http://127.0.0.1:${port}/`);
});
