const http  = require('http');
const https = require('https');
const fs    = require('fs');
const path  = require('path');

const PORT = 3000;
const FILE = path.join(__dirname, 'index.html');

http.createServer((req, res) => {

  // ── CORS headers (needed for preflight) ──────────────────────────────
  res.setHeader('Access-Control-Allow-Origin',  '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-api-key, anthropic-version');

  if (req.method === 'OPTIONS') {       // preflight – answer immediately
    res.writeHead(204);
    res.end();
    return;
  }

  // ── Proxy: /proxy → api.anthropic.com/v1/messages ────────────────────
  if (req.url === '/proxy' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {

      const opts = {
        hostname : 'api.anthropic.com',
        port     : 443,
        path     : '/v1/messages',
        method   : 'POST',
        headers  : {
          'Content-Type'      : 'application/json',
          'anthropic-version' : '2023-06-01',
          'x-api-key'         : req.headers['x-api-key'] || '',
          'Content-Length'    : Buffer.byteLength(body)
        }
      };

      const proxy = https.request(opts, apiRes => {
        res.writeHead(apiRes.statusCode, { 'Content-Type': 'application/json' });
        apiRes.pipe(res);
      });

      proxy.on('error', err => {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: err.message } }));
      });

      proxy.write(body);
      proxy.end();
    });
    return;
  }

  // ── Serve index.html for everything else ─────────────────────────────
  fs.readFile(FILE, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(data);
  });

}).listen(PORT, '127.0.0.1', () => {
  console.log('\n✅  הצ\'אט רץ על:  http://localhost:' + PORT + '\n');
  require('child_process').exec('start http://localhost:' + PORT);
});
