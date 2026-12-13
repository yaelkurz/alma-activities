const http = require('node:http');
const { readFile } = require('node:fs/promises');
const { readdirSync, statSync } = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const portFlag = process.argv.indexOf('--port');
const port = Number(portFlag === -1 ? process.env.PORT || 5173 : process.argv[portFlag + 1]);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('Choose a port from 1 to 65535: npm run dev -- --port 5173');
  process.exit(1);
}

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};
const excluded = new Set(['node_modules', 'scripts', 'tests', 'package.json', 'package-lock.json']);
const publicPath = filename => filename.split(/[\\/]/).every(part => !part.startsWith('.') && !excluded.has(part));
const publicFile = filename => Boolean(types[path.extname(filename)]) && publicPath(filename);
const clients = new Set();
const serverId = String(Date.now());
const clientScript = [
  '(function () {',
  '  const events = new EventSource("/__dev/events");',
  '  let serverId;',
  '  events.addEventListener("ready", function (event) {',
  '    if (serverId && serverId !== event.data) location.reload();',
  '    serverId = event.data;',
  '  });',
  '  events.addEventListener("reload", function () { location.reload(); });',
  '})();'
].join('\n');

const server = http.createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400).end('Invalid URL');
    return;
  }
  if (pathname === '/__dev/client.js') {
    response.writeHead(200, { 'Content-Type': types['.js'] });
    response.end(request.method === 'HEAD' ? undefined : clientScript);
    return;
  }
  if (pathname === '/__dev/events') {
    response.writeHead(200, { 'Content-Type': 'text/event-stream', Connection: 'keep-alive' });
    if (request.method === 'HEAD') { response.end(); return; }
    response.write('event: ready\ndata: ' + serverId + '\n\n');
    clients.add(response);
    response.on('close', () => clients.delete(response));
    return;
  }
  const filename = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const absolute = path.resolve(root, filename);
  if (!publicFile(filename) || !absolute.startsWith(root + path.sep)) {
    response.writeHead(404).end('Not found');
    return;
  }
  try {
    let body = await readFile(absolute);
    if (path.extname(filename) === '.html') {
      // Allow the refresh connection only in the served development copy.
      body = body.toString()
        .replace("connect-src 'none'", "connect-src 'self'")
        .replace('</body>', '<script src="/__dev/client.js" defer></script></body>');
    }
    response.writeHead(200, { 'Content-Type': types[path.extname(filename)] });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(404).end('Not found');
  }
});

// Poll only site files, avoiding OS watcher limits and ignoring Git/test changes.
function snapshot(directory = root, files = new Map()) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    const relative = path.relative(root, absolute);
    if (!publicPath(relative)) continue;
    if (entry.isDirectory()) snapshot(absolute, files);
    else if (entry.isFile() && publicFile(relative)) {
      const info = statSync(absolute);
      files.set(relative, info.mtimeMs + ':' + info.size + ':' + info.ino);
    }
  }
  return files;
}
let previousFiles = snapshot();
const pollTimer = setInterval(() => {
  let nextFiles;
  try { nextFiles = snapshot(); } catch { return; } // An editor may be replacing a file.
  const changed = [...new Set([...previousFiles.keys(), ...nextFiles.keys()])]
    .find(filename => previousFiles.get(filename) !== nextFiles.get(filename));
  previousFiles = nextFiles;
  if (!changed) return;
  console.log('  Updated ' + changed + ' — refreshing the browser');
  for (const client of clients) client.write('event: reload\ndata: changed\n\n');
}, 500);
const heartbeat = setInterval(() => {
  for (const client of clients) client.write(': keep-alive\n\n');
}, 15000);
heartbeat.unref();

function close() {
  clearInterval(pollTimer);
  clearInterval(heartbeat);
  for (const client of clients) client.end();
  server.close();
}
process.on('SIGINT', close);
process.on('SIGTERM', close);
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ?
    'Port ' + port + ' is in use. Try: npm run dev -- --port ' + (port + 1) :
    'Could not start the development server: ' + error.message);
  close();
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  console.log('\n  Alma activities is running at http://localhost:' + port);
  console.log('  Save an HTML, CSS, or JavaScript file to refresh the browser.');
  console.log('  Press Ctrl+C to stop.\n');
});
