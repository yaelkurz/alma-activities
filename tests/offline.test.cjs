const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const scope = 'https://example.github.io/alma-activities/';
const source = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');

function worker() {
  const listeners = new Map();
  const stores = new Map();
  let network = async request => {
    const url = new URL(typeof request === 'string' ? request : request.url);
    const filename = url.pathname.slice('/alma-activities/'.length) || 'index.html';
    return new Response(fs.readFileSync(path.join(root, filename)));
  };
  const key = request => typeof request === 'string' ? request : request.url;
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        async addAll(requests) {
          for (const request of requests) {
            const response = await network(request);
            if (!response.ok) throw Error('Precache failed');
            store.set(key(request), response.clone());
          }
        },
        async put(request, response) { store.set(key(request), response.clone()); },
        async match(request) { return store.get(key(request))?.clone(); }
      };
    },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); }
  };
  vm.runInNewContext(source, {
    URL, Request, Response, caches,
    fetch: (...args) => network(...args),
    self: {
      registration: { scope },
      addEventListener: (type, callback) => listeners.set(type, callback),
      skipWaiting: async () => {}, clients: { claim: async () => {} }
    }
  });
  return {
    caches,
    setNetwork(callback) { network = callback; },
    async install() {
      let pending;
      listeners.get('install')({ waitUntil(value) { pending = value; } });
      await pending;
    },
    async activate() {
      let pending;
      listeners.get('activate')({ waitUntil(value) { pending = value; } });
      await pending;
    },
    async request(relative, options = {}) {
      let response = null;
      listeners.get('fetch')({
        request: { url: new URL(relative, scope).href, method: 'GET', mode: 'cors', ...options },
        respondWith(value) { response = value; }
      });
      return response;
    }
  };
}

test('phone installation stays inside the project path and supplies correctly sized PNG icons', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest')));
  assert.equal(new URL(manifest.start_url, scope).href, scope);
  assert.equal(new URL(manifest.scope, scope).href, scope);
  assert.equal(new URL(manifest.id, scope).href, scope);
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.some(icon => icon.sizes === '192x192' && icon.purpose === 'any'));
  assert.ok(manifest.icons.some(icon => icon.sizes === '512x512' && icon.purpose === 'any'));
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'));
  for (const icon of [...manifest.icons, { src: './icons/apple-touch-icon.png', sizes: '180x180' }]) {
    const png = fs.readFileSync(path.join(root, icon.src));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), icon.sizes);
  }
});

test('after first visit the page and every local script, stylesheet and install asset load offline', async () => {
  const app = worker();
  await app.install();
  app.setNetwork(async () => { throw Error('Offline'); });
  const home = await app.request('./?from=home-screen', { mode: 'navigate' });
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.ok(html.includes('id="card-stack"'));
  assert.ok(html.includes('id="pinned-panel"'));
  const assets = [...html.matchAll(/(?:src|href)="(\.\/[^\"]+)"/g)].map(match => match[1]);
  for (const asset of assets) {
    const response = await app.request(asset);
    assert.equal(response?.status, 200, asset + ' must work offline');
    assert.ok((await response.arrayBuffer()).byteLength > 0);
  }
  for (const icon of JSON.parse(await (await app.request('./manifest.webmanifest')).text()).icons) {
    assert.equal((await app.request(icon.src)).status, 200);
  }
});

test('online deployments replace cached content and the updated copy is available offline', async () => {
  const app = worker();
  await app.install();
  app.setNetwork(async () => new Response('Updated deployment'));
  assert.equal(await (await app.request('./app.js')).text(), 'Updated deployment');
  app.setNetwork(async () => { throw Error('Offline'); });
  assert.equal(await (await app.request('./app.js')).text(), 'Updated deployment');
});

test('failed HTTP responses do not overwrite the offline copy and unrelated requests are ignored', async () => {
  const app = worker();
  await app.install();
  app.setNetwork(async () => new Response('Temporarily unavailable', { status: 503 }));
  assert.equal((await app.request('./picker.js')).status, 503);
  assert.equal(await app.request('https://www.healthychildren.org/'), null);
  assert.equal(await app.request('./app.js', { method: 'POST' }), null);
  assert.equal(await app.request('../another-project/'), null);
  app.setNetwork(async () => { throw Error('Offline'); });
  assert.ok((await (await app.request('./picker.js')).text()).includes('AlmaPicker'));
});

test('cache cleanup leaves other apps on the same GitHub Pages origin untouched', async () => {
  const app = worker();
  await app.caches.open('alma-activities:' + scope + ':old');
  await app.caches.open('other-app');
  await app.install();
  await app.activate();
  const names = await app.caches.keys();
  assert.ok(names.includes('other-app'));
  assert.ok(!names.includes('alma-activities:' + scope + ':old'));
  assert.ok(names.includes('alma-activities:' + scope + ':v2'));
});
