const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
});
const wss = new WebSocketServer({ server, maxPayload: 1024 });
const salas = new Set();
let fila = null, prox = 1;
const enviar = (ws, m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
const num = v => Number.isFinite(v) ? v : 0;

wss.on('connection', ws => {
  ws.id = prox++;
  ws.vivo = true;
  ws.on('pong', () => ws.vivo = true);
  ws.on('error', () => {});
  if (fila && fila.readyState === 1) {
    const sala = { j: [fila, ws], largou: false, acabou: false };
    fila = null;
    salas.add(sala);
    for (const q of sala.j) { q.sala = sala; enviar(q, { t: 'achou', id: q.id }); }
  } else fila = ws;

  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    const s = ws.sala;
    if (!m || !s) return;
    if (m.t === 'pronto' && !ws.d) {
      ws.d = { id: ws.id, nome: String(m.nome || 'Piloto').slice(0, 12), v: ['moto', 'flecha'].includes(m.v) ? m.v : 'carro', cor: Number.isInteger(m.cor) ? m.cor & 0xffffff : 0x888888, x: 0, z: 0, h: 0, prog: 0, fim: 0 };
      if (s.j.length === 2 && s.j.every(q => q.d)) {
        s.largou = true;
        s.j.forEach((q, i) => enviar(q, { t: 'largar', vaga: i }));
      }
    } else if (m.t === 's' && s.largou) {
      Object.assign(ws.d, { x: num(m.x), z: num(m.z), h: num(m.h), prog: num(m.prog), fim: num(m.fim), tb: m.tb === true });
    } else if (m.t === 'chegou' && s.largou && !s.acabou) {
      s.acabou = true;
      s.j.forEach(q => enviar(q, { t: 'fim', vencedor: ws.id, nome: ws.d.nome, fim: num(m.fim) }));
    }
  });
  ws.on('close', () => {
    if (fila === ws) fila = null;
    const s = ws.sala;
    if (!s || !salas.delete(s)) return;
    if (!s.acabou) s.j.forEach(q => q !== ws && enviar(q, { t: 'saiu' }));
  });
});

setInterval(() => {
  for (const s of salas) {
    if (!s.largou) continue;
    const lista = s.j.map(q => q.d);
    s.j.forEach(q => enviar(q, { t: 'estado', lista }));
  }
}, 66);
setInterval(() => wss.clients.forEach(ws => {
  if (!ws.vivo) return ws.terminate();
  ws.vivo = false; ws.ping();
}), 30000);
server.listen(process.env.PORT || 3000, () => console.log('Corrida no ar'));
