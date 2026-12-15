// ことのは稽古帖　かるたの2台対戦の中継役
// 部屋（4桁の合言葉）ごとに Durable Object を1つ作り、2台の端末とWebSocketでつなぐ。
// どちらが先に正しい札に触れたかは、この中継役が届いた順に決める。
import { DurableObject } from 'cloudflare:workers';

const CORS = { 'Access-Control-Allow-Origin': '*' };

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/' || url.pathname === '/health') return new Response('ok', { headers: CORS });
    const m = url.pathname.match(/^\/room\/(\d{4})$/);
    if (!m) return new Response('not found', { status: 404, headers: CORS });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426, headers: CORS });
    const stub = env.ROOM.get(env.ROOM.idFromName(m[1]));
    return stub.fetch(req);
  }
};

const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.p = { a: null, b: null }; this.g = null; this.timers = new Set(); }

  async fetch(req) {
    const pair = new WebSocketPair(); const [client, server] = Object.values(pair);
    server.accept();
    const side = !this.p.a ? 'a' : !this.p.b ? 'b' : null;
    if (!side) { server.send(JSON.stringify({ t: 'full' })); server.close(1000, 'full'); return new Response(null, { status: 101, webSocket: client }); }
    this.p[side] = server;
    server.send(JSON.stringify({ t: 'hello', side }));
    this.sendState();
    server.addEventListener('message', ev => { let d; try { d = JSON.parse(ev.data); } catch (e) { return; } this.onMsg(side, d); });
    const bye = () => { if (this.p[side] === server) { this.p[side] = null; this.stopGame(); this.sendAll({ t: 'left', side }); this.sendState(); } };
    server.addEventListener('close', bye); server.addEventListener('error', bye);
    return new Response(null, { status: 101, webSocket: client });
  }

  send(side, o) { const w = this.p[side]; if (w) try { w.send(JSON.stringify(o)); } catch (e) {} }
  sendAll(o) { this.send('a', o); this.send('b', o); }
  sendState() { this.sendAll({ t: 'state', a: !!this.p.a, b: !!this.p.b, playing: !!this.g }); }
  later(fn, ms) { const id = setTimeout(() => { this.timers.delete(id); fn(); }, ms); this.timers.add(id); }
  stopGame() { this.timers.forEach(clearTimeout); this.timers.clear(); this.g = null; }

  onMsg(side, d) {
    if (d.t === 'ping') { this.send(side, { t: 'pong', at: Date.now() }); return; }
    if (d.t === 'start') {
      if (side !== 'a' || !this.p.a || !this.p.b || this.g) return;
      const pool = shuffle((Array.isArray(d.pool) ? d.pool : []).map(Number).filter(n => n >= 1 && n <= 100));
      const num = Math.max(1, Math.min(pool.length, d.num | 0 || 10)), slots = Math.max(1, Math.min(num, d.slots | 0 || 8));
      const cards = pool.slice(0, num);
      this.g = { field: cards.slice(0, slots), reserve: cards.slice(slots), score: { a: 0, b: 0 }, ote: { a: 0, b: 0 }, lock: { a: 0, b: 0 }, round: 0, cur: 0, state: 'wait', text: d.text !== false };
      this.sendAll({ t: 'deal', field: this.g.field, num, text: this.g.text });
      this.later(() => this.nextRound(), 1500);
      return;
    }
    if (d.t === 'take') {
      const g = this.g; if (!g || g.state !== 'reading' || d.round !== g.round) return;
      const now = Date.now(); if (now < g.lock[side]) return;
      if ((d.n | 0) === g.cur) {
        g.state = 'won'; g.score[side]++;
        const refill = g.reserve.length ? g.reserve.shift() : 0;
        g.field = g.field.map(x => x === g.cur ? refill : x);
        this.sendAll({ t: 'won', side, n: g.cur, refill, score: g.score });
        this.later(() => this.nextRound(), 2600);
      } else {
        g.ote[side]++; g.lock[side] = now + 1500;
        this.sendAll({ t: 'ote', side, n: d.n | 0, until: 1500 });
      }
      return;
    }
    if (d.t === 'quit') { this.stopGame(); this.sendAll({ t: 'quit', side }); this.sendState(); }
  }

  nextRound() {
    const g = this.g; if (!g) return;
    const live = g.field.filter(Boolean);
    if (!live.length) { this.sendAll({ t: 'end', score: g.score, ote: g.ote }); this.g = null; this.sendState(); return; }
    g.round++; g.cur = live[Math.floor(Math.random() * live.length)]; g.state = 'reading'; g.lock = { a: 0, b: 0 };
    this.sendAll({ t: 'read', round: g.round, n: g.cur });
    // 誰も取らなければ35秒で次の歌へ（札は場から下げる）
    const r = g.round;
    this.later(() => { if (this.g === g && g.round === r && g.state === 'reading') { g.state = 'won'; const refill = g.reserve.length ? g.reserve.shift() : 0; g.field = g.field.map(x => x === g.cur ? refill : x); this.sendAll({ t: 'won', side: '', n: g.cur, refill, score: g.score }); this.later(() => this.nextRound(), 2600); } }, 35000);
  }
}
