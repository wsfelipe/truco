// Bot heurístico. Mesma interface que um futuro bot de ML: decide(g, seat) -> ação legal.
import { legal, power, envidoScore, TRUCO } from './engine.js';

export function decide(g, seat) {
  const L = legal(g, seat), find = (t, k) => L.find((x) => x.t === t && x.k === k);
  if (g.special?.seat === seat) {
    if (g.special.reveal) return { t: 'specialClose' };
    if (g.special.kind === 'four') {
      const four = g.special.deck.findIndex((c) => c.r === 4);
      return { t: 'fourDraw', i: four >= 0 ? four : Math.floor(Math.random() * g.special.deck.length) };
    }
  }
  const family = find('family');
  if (family) return family;
  const four = find('four');
  if (four) return four;
  const resolveFlor = find('resolveFlor');
  if (resolveFlor) return resolveFlor;
  const hand = g.hands[seat], pw = hand.map(power).sort((a, b) => b - a);
  const s = (pw[0] + (pw[1] ?? pw[0])) / 28 + (Math.random() - 0.5) * 0.2;
  const env = envidoScore(g.orig[seat]), r = Math.random(), p = g.pending;

  if (p?.kind === 'truco') {
    const en = find('resp', 'envido');
    if (en && env >= 28 && r < 0.6) return en;
    const need = [0.45, 0.6, 0.75][p.lvl - 1];
    const up = find('resp', TRUCO[p.lvl]);
    if (up && s > need + 0.25) return up;
    return s > need ? find('resp', 'quero') : find('resp', 'nao');
  }
  if (p) {
    const up = find('resp', 'real');
    if (env >= 31 && up) return up;
    return env + (r * 6 - 3) >= 26 ? find('resp', 'quero') : find('resp', 'nao');
  }
  const fl = find('call', 'flor');
  if (fl) return fl;
  const en = find('call', 'envido');
  if (en && env >= 28 && r < 0.6) return find('call', env >= 31 ? 'real' : 'envido');
  const tr = L.find((x) => x.t === 'call' && TRUCO.includes(x.k));
  if (tr && s > 0.7 && r < 0.4) return tr;

  const cards = L.filter((x) => x.t === 'play').map((x) => ({ x, p: power(hand[x.i]) })).sort((a, b) => a.p - b.p);
  if (!cards.length) return find('fold') || L[0];
  if (g.table.length) {
    const top = Math.max(0, ...g.table.filter((c) => c.seat % 2 !== seat % 2).map((c) => power(c.card)));
    return (cards.find((c) => c.p > top) || cards[0]).x;
  }
  if (g.tricks.length === 0) return (s > 0.5 ? cards[cards.length >> 1] : cards[0]).x;
  return cards.at(-1).x;
}
