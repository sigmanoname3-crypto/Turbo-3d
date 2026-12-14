const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
});
const wss = new WebSocketServer({ server, maxPayload: 1024 });
const salas = new Map();
let prox = 1;
const enviar = (ws, m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
const num = v => Number.isFinite(v) ? v : 0;

wss.on('connection', ws => {
  const id = prox++;
  let sala = null, p = null;
  ws.vivo = true;
  ws.on('pong', () => ws.vivo = true);
  ws.on('error', () => {});
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m) return;
    if (m.t === 'entrar' && !sala) {
      const nome = String(m.sala || 'geral').slice(0, 12);
      if (!salas.has(nome)) salas.set(nome, { j: new Map(), largada: 0 });
      sala = salas.get(nome); sala.nome = nome;
      if (sala.j.size >= 8) { sala = null; return enviar(ws, { t: 'cheia' }); }
      p = { id, ws, d: { id, nome: String(m.nome || 'Piloto').slice(0, 12), v: m.v === 'moto' ? 'moto' : 'carro', cor: Number.isInteger(m.cor) ? m.cor & 0xffffff : 0x888888, x: 0, z: 0, h: 0, prog: 0, fim: 0 } };
      sala.j.set(id, p);
      enviar(ws, { t: 'oi', id });
    } else if (p && m.t === 's') {
      Object.assign(p.d, { x: num(m.x), z: num(m.z), h: num(m.h), prog: num(m.prog), fim: num(m.fim) });
    } else if (p && m.t === 'largar' && Date.now() - sala.largada > 20000) {
      sala.largada = Date.now();
      [...sala.j.values()].forEach((q, i) => { q.d.prog = q.d.fim = 0; enviar(q.ws, { t: 'largar', vaga: i }); });
    }
  });
  ws.on('close', () => {
    if (!sala) return;
    sala.j.delete(id);
    if (!sala.j.size) salas.delete(sala.nome);
  });
});

setInterval(() => {
  for (const s of salas.values()) {
    const lista = [...s.j.values()].map(q => q.d);
    for (const q of s.j.values()) enviar(q.ws, { t: 'estado', lista });
  }
}, 66);
setInterval(() => wss.clients.forEach(ws => {
  if (!ws.vivo) return ws.terminate();
  ws.vivo = false; ws.ping();
}), 30000);
server.listen(process.env.PORT || 3000, () => console.log('Corrida no ar'));
