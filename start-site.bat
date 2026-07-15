@echo off
cd /d "%~dp0"
echo Filament Extruder site is running at http://127.0.0.1:5173/
echo Keep this window open while using the website.
start http://127.0.0.1:5173/
node -e "const http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png'};http.createServer((req,res)=>{let p=decodeURIComponent(req.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.resolve(root,'.'+p);if(!f.startsWith(root)){res.writeHead(403);return res.end('Forbidden');}fs.readFile(f,(err,data)=>{if(err){res.writeHead(404);res.end('Not found');return;}res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});res.end(data);});}).listen(5173,'127.0.0.1');"
