import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const types={'.html':'text/html; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.json':'application/json; charset=utf-8'};
const server=http.createServer((req,res)=>{
  const requestPath=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const file=path.resolve(root,`.${requestPath}`);
  if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end('Forbidden');return;}
  fs.readFile(file,(error,contents)=>{
    if(error){res.writeHead(404).end('Not found');return;}
    res.setHeader('Content-Type',types[path.extname(file)]??'application/octet-stream');
    res.setHeader('Cache-Control','no-store');
    res.end(contents);
  });
});
const port=Number(process.env.PORT??8765);
server.listen(port,'127.0.0.1',()=>console.log(`Preview at http://127.0.0.1:${port}/preview.html`));
