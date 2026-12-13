// Motor do truco gaúcho (regras puras, sem I/O). Usado pelo servidor e pelo navegador (modo bot).
export const SUITS = ['espadas', 'paus', 'copas', 'ouros'];
export const TRUCO = ['truco', 'retruco', 'vale4'];
export const PTS = [1, 2, 3, 4];
const REVEAL_MS = 5000;
const NOTICE_MS = 3000;
const CARD_DELAY_MS = 4000;
const ENVO = { envido: 1, real: 2, falta: 3 }, ENVPTS = { envido: 2, real: 3 };
const team = (s) => s % 2;
const nm = (g, s) => g.names?.[s] || 'J' + (s + 1);
const isRoyal = (c) => c.r >= 10 && c.r <= 12;
const isRoyalFamily = (h) => h.length === 3 && h.every(isRoyal);
const shuffle = (cards) => {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
};

export const power = ({ r, s, faceDown }) =>
  faceDown ? 0 :
  r === 1 && s === 'espadas' ? 14 : r === 1 && s === 'paus' ? 13 :
  r === 7 && s === 'espadas' ? 12 : r === 7 && s === 'ouros' ? 11 :
  r === 3 ? 10 : r === 2 ? 9 : r === 1 ? 8 : r === 12 ? 7 : r === 11 ? 6 : r === 10 ? 5 : r === 7 ? 4 : r - 3;

const ev = (c) => (c.r >= 10 ? 0 : c.r);
export const isFlor = (h) => h.length === 3 && h.every((c) => c.s === h[0].s);
const florScore = (h) => 20 + h.reduce((a, c) => a + ev(c), 0);
export function envidoScore(h) {
  let best = 0;
  for (const s of SUITS) {
    const v = h.filter((c) => c.s === s).map(ev).sort((a, b) => b - a);
    if (v.length >= 2) best = Math.max(best, 20 + v[0] + v[1]);
    else if (v.length === 1) best = Math.max(best, v[0]);
  }
  return best;
}
const envPts = (ch) => ch.reduce((a, k) => a + (ENVPTS[k] || 0), 0);

export function newGame(n = 2, target = 12, names) {
  return deal({ n, target, names, score: [0, 0], mano: n - 1, log: [], winner: null, shown: [], handId: 0 });
}

function deal(g) {
  g.handId++;
  g.mano = (g.mano + 1) % g.n;
  const d = [];
  for (const s of SUITS) for (const r of [1, 2, 3, 4, 5, 6, 7, 10, 11, 12]) d.push({ r, s });
  shuffle(d);
  g.hands = Array.from({ length: g.n }, () => d.splice(0, 3));
  g.deck = d;
  g.orig = g.hands.map((h) => [...h]);
  Object.assign(g, { table: [], tricks: [], turn: g.mano, truco: 0, trucoBy: null, pending: null, florDone: false, special: null, specialUsed: [] });
  g.envidoOpen = !g.orig.some(isFlor); // regra simplificada: com flor na mesa, não há envido
  g.log.push(`Nova mão. ${nm(g, g.mano)} começa.`);
  return g;
}

function addPts(g, t, p, why) {
  g.score[t] += p;
  g.log.push(`${why}: equipe ${t + 1} +${p}`);
  if (g.score[t] >= g.target) g.winner = t;
}

const specialUsed = (g, seat, kind) => g.specialUsed.includes(`${seat}:${kind}`);
const markSpecialUsed = (g, seat, kind) => g.specialUsed.push(`${seat}:${kind}`);
const canUseSpecial = (g, seat) => g.special === null && g.tricks.length === 0 && g.table.length === 0 && g.winner === null;
const refreshEnvido = (g) => { g.envidoOpen = !g.orig.some(isFlor); };

function startFamily(g, seat, now) {
  const pending = g.pending;
  g.pending = null;
  const revealed = [...g.hands[seat]];
  g.hands[seat] = g.deck.splice(0, 3);
  g.orig[seat] = [...g.hands[seat]];
  markSpecialUsed(g, seat, 'family');
  refreshEnvido(g);
  g.special = { kind: 'family', seat, pending, reveal: { cards: revealed, until: now + REVEAL_MS } };
  g.log.push(`${nm(g, seat)} usou Família Real e trocou as 3 cartas.`);
}

function startFour(g, seat) {
  const pending = g.pending;
  g.pending = null;
  const opponentFours = [];
  for (let s = 0; s < g.n; s++) {
    if (team(s) === team(seat)) continue;
    opponentFours.push(...g.hands[s].filter((c) => c.r === 4).map((card) => ({ seat: s, card })));
    g.hands[s] = g.hands[s].filter((c) => c.r !== 4);
    g.orig[s] = g.orig[s].filter((c) => c.r !== 4);
  }
  g.deck = shuffle([...g.deck, ...opponentFours.map((x) => x.card)]);
  markSpecialUsed(g, seat, 'four');
  refreshEnvido(g);
  g.special = { kind: 'four', seat, pending, attempts: 0, deck: [...g.deck], opponentFours };
  g.log.push(`${nm(g, seat)} abriu o baralho para procurar o 4.`);
}

function drawFour(g, seat, i, now) {
  const s = g.special;
  const [card] = s.deck.splice(i, 1);
  g.deck.splice(g.deck.findIndex((c) => c === card), 1);
  s.attempts++;
  s.reveal = { card, until: now + REVEAL_MS, success: card.r === 4 };
  g.log.push(`${nm(g, seat)} tirou ${card.r} de ${card.s}.`);
}

function closeSpecial(g, seat, now) {
  const s = g.special;
  if (!s?.reveal || now < s.reveal.until) return 'A carta ainda está sendo revelada';
  if (s.kind === 'family') {
    g.special = null;
    g.pending = s.pending;
    return null;
  }
  if (s.reveal.success) {
    const replace = g.hands[seat].findIndex((c) => c.r !== 4);
    g.hands[seat][replace] = s.reveal.card;
    g.orig[seat][replace] = s.reveal.card;
    addPts(g, team(seat), 3, 'Procurar o 4');
  } else if (s.attempts >= 3) {
    addPts(g, 1 - team(seat), 1, 'Procurar o 4');
  } else {
    s.reveal = null;
    return null;
  }
  const selected = s.opponentFours.find((x) => x.card === s.reveal.card);
  for (const x of s.opponentFours) {
    if (x === selected) continue;
    g.hands[x.seat].push(x.card);
    g.orig[x.seat].push(x.card);
    g.deck.splice(g.deck.findIndex((c) => c === x.card), 1);
  }
  g.special = null;
  g.pending = g.winner === null ? s.pending : null;
  return null;
}

function endHand(g, t, p, why, lastHandCards = []) {
  g.pending = null;
  addPts(g, t, p, why);
  g.table = [];
  g.shown = [];
  g.lastHandCards = lastHandCards;
  g.lastHandUntil = lastHandCards.length ? g.cardUntil + NOTICE_MS : 0;
  g.hands = g.hands.map(() => []);
  if (g.winner === null) deal(g);
}

function handWinner(g) {
  const w = g.tricks, c = [0, 0];
  w.forEach((x) => x >= 0 && c[x]++);
  if (c[0] >= 2) return 0;
  if (c[1] >= 2) return 1;
  if (w.length >= 2) {
    if (w[0] === -1 && w[1] >= 0) return w[1];
    if (w[0] >= 0 && w[1] === -1) return w[0];
    if (w.length === 3) return c[0] > c[1] ? 0 : c[1] > c[0] ? 1 : w[0] >= 0 ? w[0] : team(g.mano);
  }
  return null;
}

function play(g, seat, i, faceDown = false, now = Date.now()) {
  if (g.lastHandUntil && now >= g.lastHandUntil) {
    g.lastHandCards = [];
    g.lastHandUntil = 0;
  }
  g.cardUntil = now + CARD_DELAY_MS;
  const [card] = g.hands[seat].splice(i, 1);
  const playedCard = faceDown ? { ...card, faceDown: true } : card;
  g.table.push({ seat, card: playedCard, faceDown, angle: Math.random() * 20 - 10 });
  if (!faceDown) g.log.push(`${nm(g, seat)} jogou uma carta`);
  if (g.table.length < g.n) { g.turn = (seat + 1) % g.n; return; }
  const top = Math.max(...g.table.map((x) => power(x.card)));
  const best = g.table.filter((x) => power(x.card) === top);
  const teams = new Set(best.map((x) => team(x.seat)));
  const w = teams.size > 1 ? -1 : [...teams][0];
  g.tricks.push(w);
  g.shown.push(...g.table);
  const firstShownSeat = g.shown[0].seat;
  const handFinished = handWinner(g);
  let lastHandCards = [];
  if (handFinished !== null) {
    lastHandCards = [...g.table];
    g.shown = [];
  }
  g.table = [];
  g.turn = w < 0 ? firstShownSeat : best[0].seat;
  if (handFinished !== null) endHand(g, handFinished, PTS[g.truco], 'Mão encerrada', lastHandCards);
}

function flor(g, t) {
  g.florDone = true;
  const sc = [0, 1].map((tt) => Math.max(-1, ...g.orig.map((h, s) => (team(s) === tt && isFlor(h) ? florScore(h) : -1))));
  let w = t;
  if (sc[1 - t] >= 0) w = sc[t] > sc[1 - t] ? t : sc[t] < sc[1 - t] ? 1 - t : team(g.mano);
  addPts(g, w, 3, `Flor ${sc.join(' x ')}`);
}

function call(g, seat, k, now) {
  const p = g.pending, t = team(seat);
  g.log.push(`${nm(g, seat)}: ${k.toUpperCase()}!`);
  g.noticeUntil = now + NOTICE_MS;
  if (k === 'flor') {
    g.pending = { kind: 'flor', by: seat, to: 1 - t };
    return;
  }
  if (TRUCO.includes(k)) {
    if (p) g.truco = p.lvl; // subir a aposta aceita o nível anterior
    g.pending = { kind: 'truco', lvl: TRUCO.indexOf(k) + 1, by: seat, to: 1 - t };
  } else g.pending = { kind: 'envido', chain: [...(p?.chain || []), k], by: seat, to: 1 - t, queued: p?.kind === 'truco' ? p : p?.queued };
}

function answer(g, seat, yes, now) {
  const p = g.pending, by = team(p.by), queued = p.queued;
  g.pending = queued || null;
  g.log.push(`${nm(g, seat)}: ${yes ? 'QUERO!' : 'NÃO QUERO'}`);
  g.noticeUntil = now + NOTICE_MS;
  if (p.kind === 'truco') {
    if (yes) { g.truco = p.lvl; g.trucoBy = by; } else endHand(g, by, PTS[g.truco], 'Truco recusado');
    return;
  }
  g.envidoOpen = false;
  const ch = p.chain;
  if (!yes) return addPts(g, by, Math.max(1, envPts(ch.slice(0, -1))), 'Envido recusado');
  const sc = [0, 1].map((tt) => Math.max(...g.orig.map((h, s) => (team(s) === tt ? envidoScore(h) : 0))));
  const w = sc[0] > sc[1] ? 0 : sc[1] > sc[0] ? 1 : team(g.mano);
  const total = ch.includes('falta') ? Math.max(1, g.target - Math.max(...g.score)) : envPts(ch);
  addPts(g, w, total, `Envido ${sc[0]} x ${sc[1]}`);
}

function resolveFlor(g) {
  const p = g.pending;
  g.pending = null;
  flor(g, team(p.by));
}

export function legal(g, seat, now = Date.now()) {
  if (g.winner !== null) return [];
  if (g.special) {
    if (g.special.seat !== seat) return [];
    if (g.special.reveal) return now >= g.special.reveal.until ? [{ t: 'specialClose' }] : [];
    if (g.special.kind === 'four') return g.special.deck.map((_, i) => ({ t: 'fourDraw', i }));
    return [];
  }
  const L = [], p = g.pending;
  if (canUseSpecial(g, seat)) {
    if (!specialUsed(g, seat, 'family') && isRoyalFamily(g.hands[seat])) L.push({ t: 'family' });
    if (!specialUsed(g, seat, 'four') && g.hands[seat].filter((c) => c.r === 4).length === 2) L.push({ t: 'four' });
  }
  if (p) {
    if (p.kind === 'flor') {
      if (seat === p.by) L.push({ t: 'resolveFlor' });
    } else if (team(seat) === p.to) {
      L.push({ t: 'resp', k: 'quero' }, { t: 'resp', k: 'nao' });
      if (p.kind === 'truco' && p.lvl < 3) L.push({ t: 'resp', k: TRUCO[p.lvl] });
      if (p.kind === 'envido') {
        const last = p.chain.at(-1), ne = p.chain.filter((x) => x === 'envido').length;
        for (const k of Object.keys(ENVO))
          if (ENVO[k] > ENVO[last] || (k === 'envido' && last === 'envido' && ne < 2)) L.push({ t: 'resp', k });
      }
      if (p.kind === 'truco' && g.tricks.length === 0 && g.envidoOpen && g.truco === 0)
        for (const k of Object.keys(ENVO)) L.push({ t: 'resp', k });
    }
    return L;
  }
  if (seat !== g.turn) return L;
  g.hands[seat].forEach((_, i) => L.push({ t: 'play', i }, { t: 'burn', i }));
  L.push({ t: 'fold' });
  if (g.truco < 3 && g.trucoBy !== team(seat)) L.push({ t: 'call', k: TRUCO[g.truco] });
  if (g.tricks.length === 0) {
    if (g.envidoOpen && g.truco === 0) for (const k of Object.keys(ENVO)) L.push({ t: 'call', k });
    if (!g.florDone && isFlor(g.orig[seat])) L.push({ t: 'call', k: 'flor' });
  }
  return L;
}

export function act(g, seat, a, now = Date.now()) {
  if (!legal(g, seat, now).some((x) => x.t === a.t && x.k === a.k && x.i === a.i)) return 'Jogada inválida';
  if (a.t === 'play') play(g, seat, a.i, false, now);
  else if (a.t === 'burn') play(g, seat, a.i, true, now);
  else if (a.t === 'family') startFamily(g, seat, now);
  else if (a.t === 'four') startFour(g, seat);
  else if (a.t === 'fourDraw') drawFour(g, seat, a.i, now);
  else if (a.t === 'specialClose') return closeSpecial(g, seat, now);
  else if (a.t === 'resolveFlor') resolveFlor(g);
  else if (a.t === 'fold') endHand(g, 1 - team(seat), PTS[g.truco], `${nm(g, seat)} foi ao baralho`);
  else if (a.t === 'call' || (a.t === 'resp' && a.k !== 'quero' && a.k !== 'nao')) call(g, seat, a.k, now);
  else answer(g, seat, a.k === 'quero', now);
  return null;
}

// Cartas jogadas são públicas; somente cartas queimadas permanecem ocultas.
const publicPlay = ({ seat, card, faceDown, angle }) =>
  faceDown ? { seat, faceDown: true, angle } : { seat, card, angle };

export const view = (g, seat, now = Date.now()) => ({
  n: g.n, target: g.target, score: g.score, mano: g.mano, handId: g.handId, turn: g.turn, pending: g.pending,
  truco: g.truco, tricks: g.tricks, winner: g.winner, log: g.log.slice(-8), logLength: g.log.length, noticeUntil: g.noticeUntil, cardUntil: g.cardUntil, seat,
  table: [...g.shown, ...g.table, ...(g.lastHandUntil > now ? g.lastHandCards : [])].map(publicPlay), hand: g.hands[seat], counts: g.hands.map((h) => h.length),
  special: g.special && {
    kind: g.special.kind,
    seat: g.special.seat,
    attempts: g.special.attempts,
    deck: g.special.seat === seat ? g.special.deck : [],
    reveal: g.special.reveal,
  },
  legal: legal(g, seat),
});
