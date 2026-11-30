const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { PassThrough } = require('node:stream');
const http = require('node:http');
const { createApp } = require('../app');

const app = createApp();

/**
 * Dispatch an HTTP request directly into the Express app without opening a TCP socket,
 * so tests run reliably both locally and inside restricted sandboxes.
 */
function dispatchRequest(method, url, { headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    socket.remoteAddress = '127.0.0.1';
    socket.writable = true;

    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = {
      host: 'localhost:5000',
      ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])),
    };

    let payloadBuffer = null;
    if (body !== null && body !== undefined) {
      const text = typeof body === 'string' ? body : JSON.stringify(body);
      payloadBuffer = Buffer.from(text, 'utf8');
      if (!req.headers['content-type']) {
        req.headers['content-type'] = 'application/json';
      }
      req.headers['content-length'] = String(payloadBuffer.length);
    }

    const res = new http.ServerResponse(req);
    const chunks = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      return origWrite(chunk, encoding, cb);
    };

    res.end = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      return origEnd(chunk, encoding, cb);
    };

    res.assignSocket(socket);
    res.on('finish', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      let json = null;
      try {
        json = JSON.parse(raw);
      } catch {
        // Non-JSON response (e.g., HTML)
      }
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        text: raw,
        json,
      });
    });
    res.on('error', reject);

    app(req, res);

    if (payloadBuffer) {
      req.push(payloadBuffer);
    }
    req.push(null);
  });
}

describe('Campus Lost and Found API (Express & Middleware Tests)', () => {
  it('GET /api/health returns 200 and service status', async () => {
    const res = await dispatchRequest('GET', '/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.match(res.json.service, /Campus Lost and Found Portal API/);
  });

  it('GET /api/items/meta returns categories and campus buildings', async () => {
    const res = await dispatchRequest('GET', '/api/items/meta');
    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.ok(Array.isArray(res.json.categories) && res.json.categories.length >= 5);
    assert.ok(Array.isArray(res.json.buildings) && res.json.buildings.includes('Central Library'));
  });

  it('POST /api/items without token returns 401 Unauthorized', async () => {
    const res = await dispatchRequest('POST', '/api/items', {
      body: { title: 'Unauthorized Test' },
    });
    assert.equal(res.status, 401);
    assert.equal(res.json.success, false);
  });

  it('GET /api/admin/stats without token returns 401 Unauthorized', async () => {
    const res = await dispatchRequest('GET', '/api/admin/stats');
    assert.equal(res.status, 401);
    assert.equal(res.json.success, false);
  });

  it('GET /api/unknown-route returns 404 JSON error', async () => {
    const res = await dispatchRequest('GET', '/api/nonexistent');
    assert.equal(res.status, 404);
    assert.equal(res.json.success, false);
  });

  it('GET / serves the HTML5 Home Page', async () => {
    const res = await dispatchRequest('GET', '/');
    assert.equal(res.status, 200);
    assert.match(res.text, /Campus Lost and Found Portal/i);
  });
});
