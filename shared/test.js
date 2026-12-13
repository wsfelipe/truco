import { newGame, act, legal, view, isFlor } from './engine.js';
import { decide } from './bot.js';

const assert = (condition, message) => { if (!condition) throw new Error(message); };
const allCards = () => {
  const cards = [];
  for (const s of ['espadas', 'paus', 'copas', 'ouros']) {
    for (const r of [1, 2, 3, 4, 5, 6, 7, 10, 11, 12]) cards.push({ r, s });
  }
  return cards;
};
const setStartingHands = (g, hands) => {
  g.hands = hands.map((h) => h.map((c) => ({ ...c })));
  g.orig = g.hands.map((h) => [...h]);
  const used = new Set(g.hands.flat().map((c) => `${c.r}-${c.s}`));
  g.deck = allCards().filter((c) => !used.has(`${c.r}-${c.s}`));
  g.special = null;
  g.specialUsed = [];
  g.pending = null;
  g.turn = g.mano;
  g.truco = 0;
  g.trucoBy = null;
  g.tricks = [];
  g.table = [];
  g.shown = [];
  g.florDone = false;
  g.envidoOpen = !g.orig.some(isFlor);
};

const cardDelay = newGame(2);
const firstHandId = cardDelay.handId;
setStartingHands(cardDelay, [
  [{ r: 3, s: 'espadas' }, { r: 3, s: 'paus' }, { r: 3, s: 'copas' }],
  [{ r: 2, s: 'espadas' }, { r: 2, s: 'paus' }, { r: 2, s: 'copas' }],
]);
assert(act(cardDelay, 0, { t: 'play', i: 0 }, 100000) === null, 'A primeira carta deveria ser jogada');
assert(cardDelay.cardUntil === 104000, 'A carta deveria iniciar um intervalo de 4 segundos');
assert(act(cardDelay, 1, { t: 'play', i: 0 }, 104000) === null, 'A segunda carta deveria poder ser jogada após 4 segundos');
assert(act(cardDelay, 0, { t: 'play', i: 0 }, 108000) === null, 'A terceira carta deveria poder ser jogada após 4 segundos');
assert(act(cardDelay, 1, { t: 'play', i: 0 }, 112000) === null, 'A quarta carta deveria poder ser jogada após 4 segundos');
assert(cardDelay.handId === firstHandId + 1, 'Uma nova mão deveria receber um identificador atualizado');
const redealtCards = [...cardDelay.deck, ...cardDelay.hands.flat()].map((card) => `${card.r}-${card.s}`);
assert(redealtCards.length === 40 && new Set(redealtCards).size === 40, 'Todas as cartas da mão anterior deveriam voltar ao baralho antes da nova distribuição');
assert(view(cardDelay, 0, 115999).table.length === 2, 'As cartas da última rodada vencedora deveriam continuar visíveis por 4 segundos');
assert(view(cardDelay, 0, 116000).table.length === 2, 'As cartas vencedoras deveriam continuar visíveis enquanto o aviso aparece');
assert(act(cardDelay, cardDelay.turn, { t: 'play', i: 0 }, 116000) === null, 'A próxima mão deveria poder começar antes do aviso');
assert(view(cardDelay, 0, 116000).table.length === 3, 'A próxima jogada deveria ocorrer sem esperar pelo intervalo do aviso');
assert(view(cardDelay, 0, 119000).table.length === 1, 'As cartas da mão anterior deveriam sair após o aviso');

const family = newGame(2);
const familyOld = [{ r: 10, s: 'espadas' }, { r: 11, s: 'paus' }, { r: 12, s: 'copas' }];
setStartingHands(family, [familyOld, [{ r: 1, s: 'espadas' }, { r: 2, s: 'paus' }, { r: 3, s: 'copas' }]]);
family.deck = [{ r: 1, s: 'copas' }, { r: 2, s: 'copas' }, { r: 3, s: 'ouros' }];
const familyNow = 100000;
assert(legal(family, 0).some((x) => x.t === 'family'), 'Família Real deveria estar disponível');
assert(act(family, 0, { t: 'family' }, familyNow) === null, 'Família Real deveria ser válida');
assert(family.hands[0].length === 3 && family.hands[0].every((c) => c.r < 4), 'Família Real deveria trocar 3 cartas');
assert(family.special.reveal.cards.every((c, i) => c.r === familyOld[i].r), 'Família Real deveria revelar a mão antiga');
assert(act(family, 0, { t: 'specialClose' }, familyNow + 4999) === 'Jogada inválida', 'Revelação deveria durar 5 segundos');
assert(act(family, 0, { t: 'specialClose' }, familyNow + 5000) === null, 'Revelação deveria terminar após 5 segundos');

const fourWin = newGame(2);
setStartingHands(fourWin, [
  [{ r: 4, s: 'espadas' }, { r: 4, s: 'paus' }, { r: 5, s: 'copas' }],
  [{ r: 4, s: 'ouros' }, { r: 2, s: 'espadas' }, { r: 3, s: 'paus' }],
]);
assert(legal(fourWin, 0).some((x) => x.t === 'four'), 'Procurar o 4 deveria estar disponível');
act(fourWin, 0, { t: 'four' });
assert(!fourWin.hands[1].some((c) => c.r === 4), 'O 4 do adversário deveria entrar no baralho');
const fourIndex = fourWin.special.deck.findIndex((c) => c.r === 4);
const fourNow = 200000;
act(fourWin, 0, { t: 'fourDraw', i: fourIndex }, fourNow);
assert(fourWin.special.reveal.success, 'A carta 4 deveria ser uma tentativa bem-sucedida');
act(fourWin, 0, { t: 'specialClose' }, fourNow + 5000);
assert(fourWin.score[0] === 3 && fourWin.hands[0].filter((c) => c.r === 4).length === 3, 'Encontrar o 4 deveria marcar 3 pontos e substituir a carta');

const fourLose = newGame(2);
setStartingHands(fourLose, [
  [{ r: 4, s: 'espadas' }, { r: 4, s: 'paus' }, { r: 5, s: 'copas' }],
  [{ r: 1, s: 'espadas' }, { r: 2, s: 'paus' }, { r: 3, s: 'copas' }],
]);
fourLose.deck = [{ r: 1, s: 'copas' }, { r: 2, s: 'copas' }, { r: 3, s: 'ouros' }];
act(fourLose, 0, { t: 'four' });
for (let attempt = 0; attempt < 3; attempt++) {
  const now = 300000 + attempt * 6000;
  act(fourLose, 0, { t: 'fourDraw', i: 0 }, now);
  act(fourLose, 0, { t: 'specialClose' }, now + 5000);
}
assert(fourLose.score[1] === 1 && fourLose.special === null, '3 erros deveriam dar 1 ponto ao adversário');

const fourRestore = newGame(2);
setStartingHands(fourRestore, [
  [{ r: 4, s: 'espadas' }, { r: 4, s: 'paus' }, { r: 5, s: 'copas' }],
  [{ r: 4, s: 'ouros' }, { r: 2, s: 'espadas' }, { r: 3, s: 'paus' }],
]);
fourRestore.deck = [{ r: 1, s: 'copas' }, { r: 2, s: 'copas' }, { r: 3, s: 'ouros' }];
act(fourRestore, 0, { t: 'four' });
const opponentFour = fourRestore.special.opponentFours[0].card;
fourRestore.special.deck = [...fourRestore.special.deck.filter((c) => c !== opponentFour), opponentFour];
fourRestore.deck = [...fourRestore.deck.filter((c) => c !== opponentFour), opponentFour];
for (let attempt = 0; attempt < 3; attempt++) {
  const now = 400000 + attempt * 6000;
  act(fourRestore, 0, { t: 'fourDraw', i: 0 }, now);
  act(fourRestore, 0, { t: 'specialClose' }, now + 5000);
}
assert(fourRestore.hands[1].some((c) => c === opponentFour), '4 não escolhido deveria voltar ao adversário');

const envidoPriority = newGame(2);
setStartingHands(envidoPriority, [
  [{ r: 6, s: 'espadas' }, { r: 7, s: 'espadas' }, { r: 1, s: 'paus' }],
  [{ r: 5, s: 'copas' }, { r: 6, s: 'copas' }, { r: 2, s: 'ouros' }],
]);
assert(act(envidoPriority, 0, { t: 'call', k: 'truco' }) === null, 'TRUCO deveria ser válido');
assert(legal(envidoPriority, 1).some((x) => x.t === 'resp' && x.k === 'envido'), 'ENVIDO deveria ter prioridade sobre o TRUCO pendente');
assert(act(envidoPriority, 1, { t: 'resp', k: 'envido' }) === null, 'ENVIDO deveria poder responder ao TRUCO');
assert(envidoPriority.pending.kind === 'envido', 'O ENVIDO deveria ficar ativo antes do TRUCO');
assert(act(envidoPriority, 0, { t: 'resp', k: 'quero' }) === null, 'O ENVIDO deveria poder ser aceito');
assert(envidoPriority.pending.kind === 'truco', 'O TRUCO deveria voltar após o ENVIDO');
assert(envidoPriority.pending.to === 1, 'O TRUCO deveria voltar para o adversário responder');

const royal = [{ r: 10, s: 'espadas' }, { r: 11, s: 'paus' }, { r: 12, s: 'copas' }];
const familyPriority = (kind) => {
  const g = newGame(2);
  setStartingHands(g, [kind === 'flor'
    ? [{ r: 1, s: 'espadas' }, { r: 2, s: 'espadas' }, { r: 3, s: 'espadas' }]
    : [{ r: 1, s: 'espadas' }, { r: 2, s: 'paus' }, { r: 3, s: 'copas' }],
  royal]);
  g.deck = [{ r: 1, s: 'copas' }, { r: 2, s: 'copas' }, { r: 3, s: 'ouros' }];
  act(g, 0, { t: 'call', k: kind === 'flor' ? 'flor' : kind });
  assert(legal(g, 1).some((x) => x.t === 'family'), `Família Real deveria ter prioridade sobre ${kind.toUpperCase()}`);
  act(g, 1, { t: 'family' }, 500000);
  assert(g.pending === null, 'O pedido deveria ficar suspenso durante Família Real');
  act(g, 1, { t: 'specialClose' }, 505000);
  assert(g.pending?.kind === kind, `O pedido ${kind.toUpperCase()} deveria voltar após Família Real`);
};

familyPriority('envido');
familyPriority('truco');
familyPriority('flor');

const fourPriority = (kind) => {
  const g = newGame(2);
  setStartingHands(g, [kind === 'flor'
    ? [{ r: 1, s: 'espadas' }, { r: 2, s: 'espadas' }, { r: 3, s: 'espadas' }]
    : [{ r: 1, s: 'espadas' }, { r: 2, s: 'paus' }, { r: 3, s: 'copas' }],
  [{ r: 4, s: 'espadas' }, { r: 4, s: 'paus' }, { r: 5, s: 'copas' }]]);
  g.deck = [{ r: 4, s: 'ouros' }, { r: 1, s: 'copas' }, { r: 2, s: 'copas' }];
  act(g, 0, { t: 'call', k: kind === 'flor' ? 'flor' : kind });
  assert(legal(g, 1).some((x) => x.t === 'four'), `Procurar o 4 deveria ter prioridade sobre ${kind.toUpperCase()}`);
  act(g, 1, { t: 'four' });
  const fourIndex = g.special.deck.findIndex((c) => c.r === 4);
  act(g, 1, { t: 'fourDraw', i: fourIndex }, 600000);
  act(g, 1, { t: 'specialClose' }, 605000);
  assert(g.pending?.kind === kind, `O pedido ${kind.toUpperCase()} deveria voltar após Procurar o 4 (${JSON.stringify(g.pending)})`);
};

fourPriority('envido');
fourPriority('truco');
fourPriority('flor');

const optionalFlor = newGame(2);
setStartingHands(optionalFlor, [
  [{ r: 1, s: 'espadas' }, { r: 2, s: 'espadas' }, { r: 3, s: 'espadas' }],
  [{ r: 1, s: 'paus' }, { r: 2, s: 'copas' }, { r: 3, s: 'ouros' }],
]);
act(optionalFlor, 0, { t: 'call', k: 'flor' });
assert(optionalFlor.pending?.kind === 'flor', 'FLOR deveria aguardar a escolha do usuário');
assert(legal(optionalFlor, 0).some((x) => x.t === 'resolveFlor'), 'O usuário deveria poder continuar sem usar especial');
act(optionalFlor, 0, { t: 'resolveFlor' });
assert(optionalFlor.score[0] === 3 && optionalFlor.florDone, 'FLOR deveria ser resolvido quando o usuário continuar');

const envidoAfterPlay = newGame(2);
setStartingHands(envidoAfterPlay, [
  [{ r: 6, s: 'espadas' }, { r: 7, s: 'espadas' }, { r: 1, s: 'paus' }],
  [{ r: 5, s: 'copas' }, { r: 6, s: 'copas' }, { r: 2, s: 'ouros' }],
]);
act(envidoAfterPlay, 0, { t: 'play', i: 0 });
act(envidoAfterPlay, 1, { t: 'play', i: 0 });
act(envidoAfterPlay, 0, { t: 'call', k: 'truco' });
assert(!legal(envidoAfterPlay, 1).some((x) => x.t === 'resp' && x.k === 'envido'), 'ENVIDO não deveria estar disponível após a primeira rodada');

const burned = newGame(2);
setStartingHands(burned, [
  [{ r: 6, s: 'espadas' }, { r: 2, s: 'paus' }, { r: 1, s: 'copas' }],
  [{ r: 4, s: 'espadas' }, { r: 5, s: 'paus' }, { r: 6, s: 'copas' }],
]);
assert(legal(burned, 0).some((x) => x.t === 'burn' && x.i === 0), 'Queimar carta deveria estar disponível na vez do jogador');
assert(act(burned, 0, { t: 'burn', i: 0 }) === null, 'Queimar carta deveria ser uma jogada válida');
assert(burned.table[0].faceDown && burned.table[0].card.faceDown, 'A carta queimada deveria ficar virada para baixo');
assert(!burned.log.some((line) => line.includes('queimou uma carta')), 'Queimar carta não deveria aparecer no histórico');
assert(act(burned, 1, { t: 'play', i: 0 }) === null, 'O 4 deveria poder responder à carta queimada');
assert(burned.tricks[0] === 1, 'O 4 deveria vencer uma carta queimada');
assert(burned.shown[0].faceDown && burned.shown[1].card.r === 4, 'A rodada deveria guardar a carta queimada e o 4');
const burnedViews = [0, 1].map((seat) => view(burned, seat).table);
assert(burnedViews.every((table) => table[0].faceDown && table[0].card === undefined), 'A identidade da carta queimada não deveria ser enviada aos jogadores');

const revealedPile = newGame(2);
setStartingHands(revealedPile, [
  [{ r: 3, s: 'espadas' }, { r: 2, s: 'paus' }, { r: 1, s: 'copas' }],
  [{ r: 7, s: 'espadas' }, { r: 5, s: 'paus' }, { r: 6, s: 'copas' }],
]);
assert(act(revealedPile, 0, { t: 'play', i: 0 }) === null, 'O jogador deveria poder jogar uma carta normal');
assert(act(revealedPile, 1, { t: 'play', i: 0 }) === null, 'O adversário deveria poder jogar uma carta normal');
assert(revealedPile.shown.length === 2, 'Todas as cartas jogadas deveriam formar a pilha da rodada');
assert(revealedPile.shown.every((play) => Math.abs(play.angle) <= 10 && !('x' in play) && !('y' in play)), 'As jogadas deveriam variar somente a rotação, em até 10 graus');
const revealedViews = [0, 1].map((seat) => view(revealedPile, seat).table);
assert(revealedViews[0][0].card.r === 3 && revealedViews[0][1].card.r === 7, 'A pilha deveria revelar as cartas jogadas pelos dois jogadores');
assert(revealedViews[1][0].card.r === 3 && revealedViews[1][1].card.r === 7, 'Os dois jogadores deveriam ver a pilha completa');
assert(revealedViews.every((table) => table.every((play) => !('x' in play) && !('y' in play))), 'A visão da mesa não deveria incluir desvios aleatórios de posição');
assert(revealedPile.log.every((line) => !line.includes('espadas') && !line.includes('paus') && !line.includes('copas') && !line.includes('ouros')), 'O histórico não deveria revelar o naipe da carta jogada');

for (const n of [2, 4]) for (let k = 0; k < 300; k++) {
  const g = newGame(n, 12); let steps = 0;
  while (g.winner === null) {
    if (++steps > 5000) throw new Error('loop');
    const now = g.special?.reveal ? g.special.reveal.until : Date.now();
    const seats = [...Array(n).keys()].filter((s) => legal(g, s, now).length);
    if (!seats.length) throw new Error('travado');
    const s = seats[(Math.random() * seats.length) | 0];
    const choices = legal(g, s, now).filter(x => x.t !== 'fold');
    const a = Math.random() < 0.5 || choices.length === 0 ? decide(g, s) : choices[(Math.random() * choices.length) | 0];
    const e = act(g, s, a, now); if (e) throw new Error(e + JSON.stringify(a));
  }
}
console.log('ok: 600 partidas simuladas sem erro');
