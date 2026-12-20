// Local preview of unified dark README.md at GitHub's README width: http://127.0.0.1:4173
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const root = new URL('./', import.meta.url);

async function page() {
  const readme = await readFile(new URL('README.md', root), 'utf8');
  return `<!doctype html><meta charset="utf-8"><title>Do Duc Anh Khoi — GitHub Profile Preview</title>
<style>
body{margin:0;background:#0d1117;color:#f5f5f7;font:14px system-ui;display:flex;justify-content:center;padding:36px 16px}
article{width:896px;max-width:100%}
p{margin:0 0 14px}img{max-width:100%;vertical-align:top}
</style><article>${readme}</article>`;
}

createServer(async (req, res) => {
  const { pathname: path } = new URL(req.url, 'http://x');
  try {
    if (path === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end(await page());
    const match = path.match(/^\/profile\/cards\/([\w-]+\.svg)$/);
    if (!match) return res.writeHead(404).end();
    const svg = await readFile(new URL(`profile/cards/${match[1]}`, root), 'utf8');
    res.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'no-store' }).end(svg);
  } catch {
    res.writeHead(404).end();
  }
}).listen(4173, '127.0.0.1', () => console.log('Preview: http://127.0.0.1:4173'));
