#!/usr/bin/env node
process.env.DEMO_MODE = process.env.DEMO_MODE || 'true';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const PORT = process.env.PORT || 4455;
const ROOT = path.resolve(__dirname, '..');
const DEFAULT_ENTRY = '/packages2.html';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

function sanitizePath(requestUrl) {
  const [rawPath] = requestUrl.split('?');
  let decoded;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch (err) {
    return null;
  }
  if (decoded === '/' || decoded === '') return DEFAULT_ENTRY;
  return decoded;
}

function injectDemoFlag(buffer) {
  const marker = '</head>';
  const index = buffer.indexOf(marker);
  if (index === -1) return buffer;
  const banner = '\n    <script>window.__DEMO_MODE__ = true;</script>\n';
  return Buffer.concat([
    buffer.slice(0, index),
    Buffer.from(banner, 'utf-8'),
    buffer.slice(index)
  ]);
}

function serveFile(filePath, res) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Unable to read file.');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    let payload = data;
    if (ext === '.html') {
      payload = injectDemoFlag(data);
    }
    res.writeHead(200, { 'Content-Type': mime });
    res.end(payload);
  });
}

const server = http.createServer((req, res) => {
  const safePath = sanitizePath(req.url);
  if (!safePath) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad request.');
    return;
  }
  const targetPath = path.join(ROOT, safePath);
  if (!targetPath.startsWith(ROOT)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden.');
    return;
  }
  fs.stat(targetPath, (err, stats) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found.');
      return;
    }
    if (stats.isDirectory()) {
      const indexPath = path.join(targetPath, 'index.html');
      fs.stat(indexPath, (indexErr) => {
        if (indexErr) {
          res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Directory access is not allowed.');
          return;
        }
        serveFile(indexPath, res);
      });
      return;
    }
    serveFile(targetPath, res);
  });
});

function openBrowser(url) {
  const platform = process.platform;
  let command;
  if (platform === 'darwin') command = `open "${url}"`;
  else if (platform === 'win32') command = `start "" "${url}"`;
  else command = `xdg-open "${url}"`;
  exec(command, (err) => {
    if (err) {
      console.warn('Unable to automatically open browser. Visit:', url);
    }
  });
}

server.listen(PORT, () => {
  const url = `http://localhost:${PORT}${DEFAULT_ENTRY}?DEMO_MODE=true`;
  console.log(`Demo server ready at ${url}`);
  console.log('Mock integrations are enabled. Use Ctrl+C to stop.');
  openBrowser(url);
});
