import { createServer } from 'node:http';
import { readFileSync, watchFile, readFile, statSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const ROOT = __dirname;
const PLAN_FILE = join(ROOT, 'plan.md');
const PORT = 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const clients = new Set();

function broadcast(content) {
  const msg = `data: ${JSON.stringify({ content })}\n\n`;
  for (const res of clients) {
    try {
      res.write(msg);
    } catch (_) {
      clients.delete(res);
    }
  }
}

function sendError(res, code, text) {
  res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(text);
}

function serveStatic(pathname, res) {
  let file = join(ROOT, pathname);
  if (!file.startsWith(ROOT)) return sendError(res, 403, 'Forbidden');
  if (existsSync(file) && statSync(file).isDirectory()) {
    file = join(file, 'index.html');
  }
  if (!existsSync(file)) return sendError(res, 404, 'Not Found');

  const type = MIME[extname(file).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
  readFile(file, (err, data) => {
    if (err) return sendError(res, 500, 'Server error');
    res.end(data);
  });
}

const server = createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = decodeURIComponent(url.pathname);

  // Markdown API
  if (pathname === '/api/md') {
    try {
      const data = readFileSync(PLAN_FILE, 'utf-8');
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(data);
    } catch (e) {
      sendError(res, 500, e.message);
    }
    return;
  }

  // SSE: 实时推送 markdown 变更
  if (pathname === '/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    res.write(': connected\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  const safePath = normalize('/' + (pathname === '/' ? 'index.html' : pathname));
  serveStatic(safePath, res);
});

// 监听文件变化，实时广播
// 注意：Windows/WSL 挂载盘上 inotify 不可用，fs.watch 会失效，
// 因此使用 fs.watchFile（基于轮询）以保证跨平台可靠。
let updating = false;
watchFile(PLAN_FILE, { interval: 200 }, () => {
  if (updating) return;
  updating = true;
  setTimeout(() => {
    try {
      const data = readFileSync(PLAN_FILE, 'utf-8');
      broadcast(data);
    } catch (_) {}
    updating = false;
  }, 20);
});

server.listen(PORT, () => {
  console.log(`\n  实时 Markdown 预览启动:  http://localhost:${PORT}`);
  console.log(`  正在监听:  ${PLAN_FILE}\n`);
});