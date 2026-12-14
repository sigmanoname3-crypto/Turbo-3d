const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const srv=http.createServer((req,res)=>{fs.readFile(path.join(__dirname,'public','index.html'),(e,d)=>{res.writeHead(e?500:200,{'Content-Type':'text/html; charset=utf-8'});res.end(e?'erro':d)})});
const wss=new WebSocketServer({server:srv});const P=new Map();let n=0;
wss.on('connection',ws=>{const id='p'+(++n);P.set(id,{});ws.send(JSON.stringify({id}));
 ws.on('message',m=>{try{const d=JSON.parse(m);if(d&&typeof d==='object'&&String(m).length<600)P.set(id,d)}catch(e){}});
 ws.on('close',()=>P.delete(id))});
setInterval(()=>{const players=[...P].filter(([,d])=>d.x!=null).map(([id,d])=>({id,d}));const s=JSON.stringify({players});wss.clients.forEach(c=>c.readyState===1&&c.send(s))},60);
srv.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Turbo Rush rodando'));
