import { useState } from 'react';

const cardSuit = { espadas: 'swords', paus: 'clubs', copas: 'cups', ouros: 'coins' };
const order = [
  ['Ás de espadas', [[1, 'espadas']]], ['Ás de paus', [[1, 'paus']]],
  ['7 de espadas', [[7, 'espadas']]], ['7 de ouros', [[7, 'ouros']]],
  ['Todos os 3', [1, 2, 3, 4].map((_, i) => [3, ['espadas', 'paus', 'copas', 'ouros'][i]])],
  ['Todos os 2', [1, 2, 3, 4].map((_, i) => [2, ['espadas', 'paus', 'copas', 'ouros'][i]])],
  ['Ás de copas e de ouros', [[1, 'copas'], [1, 'ouros']]],
  ...[[12, 'Reis'], [11, 'Cavalos'], [10, 'Sotas']].map(([rank, label]) => [label, ['espadas', 'paus', 'copas', 'ouros'].map((suit) => [rank, suit])]),
  ['7 de copas e de paus', [[7, 'copas'], [7, 'paus']]],
  ...[6, 5, 4].map((rank) => [String(rank), ['espadas', 'paus', 'copas', 'ouros'].map((suit) => [rank, suit])]),
];

function CardOrder() {
  return <ol className="card-order">{order.map(([label, cards]) => <li key={label}><span>{label}</span><span className="card-order-images">{cards.map(([rank, suit]) => <img key={`${rank}-${suit}`} src={`/cards/card_${cardSuit[suit]}_${String(rank).padStart(2, '0')}.svg`} alt={`${rank} de ${suit}`} title={`${rank} de ${suit}`} />)}</span></li>)}</ol>;
}

export function RulesContent() {
  return <div className="rules-content">
      <h3>Objetivo</h3>
      <p>Chegar a 12 pontos primeiro. No 2x2 as duplas são o 1º e o 3º jogador contra o 2º e o 4º.</p>
      <h3>Ordem das cartas</h3>
      <p>Da mais forte para a mais fraca:</p><CardOrder />
      <p>O baralho tem 40 cartas: não usa 8, 9 nem coringas.</p>
      <h3>A mão</h3>
      <p>Cada jogador recebe 3 cartas. Joga-se até 3 rodadas; quem vencer duas leva a mão (vale 1 ponto). Se a 1ª rodada empatar (parda), vence quem ganhar a 2ª. Se a 1ª foi ganha e a 2ª empatou, vence quem ganhou a 1ª. Se todas empatarem, vence o jogador que começou a mão. Quem começa muda a cada nova mão.</p>
      <h3>Truco</h3>
      <p>Na tua vez, peça TRUCO (2 pontos). O adversário pode QUERER, NÃO QUERER (você leva 1 ponto) ou subir pra RETRUCO (3), e depois VALE QUATRO (4). Na primeira rodada, o adversário pode pedir ENVIDO antes de responder ao TRUCO; o ENVIDO é resolvido primeiro. Quem aumentou por último só pode aumentar de novo depois que o outro aumentar. Quem foge perde os pontos do nível anterior. Também dá pra ir ao baralho (desistir da mão).</p>
      <h3>Envido</h3>
      <p>Só na 1ª rodada, antes de alguém trucar. Compara-se os pontos de duas cartas do mesmo naipe: 20 + soma delas (figuras 10, 11 e 12 valem 0). Sem par do mesmo naipe, vale a maior carta. Pedidos: ENVIDO (2), REAL ENVIDO (3) e FALTA ENVIDO (o que falta pro líder fechar o jogo). Em caso de empate, ganha a equipe do jogador que começou. Se recusar, quem pediu leva os pontos anteriores (mínimo 1). No 2x2 conta o melhor envido de cada dupla.</p>
      <h3>Flor</h3>
      <p>Com as 3 cartas do mesmo naipe (20 + soma delas), cante FLOR na 1ª rodada e ganhe 3 pontos. Se os dois lados tiverem flor, vence a maior. Havendo flor na mesa, não tem envido.</p>
      <h3>Família Real</h3>
      <p>Somente no início da mão, quem tiver 3 cartas entre 10, 11 e 12 pode optar por usar FAMÍLIA REAL. Ela tem prioridade sobre ENVIDO, TRUCO e FLOR: o pedido pendente volta depois que as 3 cartas atuais forem mostradas por 5 segundos e trocadas por cartas ainda não usadas do baralho. A pontuação não muda.</p>
      <h3>Procurar o 4</h3>
      <p>Somente no início da mão, quem tiver exatamente 2 cartas de valor 4 pode optar por procurar a terceira. Essa opção também tem prioridade sobre ENVIDO, TRUCO e FLOR. O baralho completo aparece aberto; se houver um 4 na mão de um adversário, ele é embaralhado junto. O jogador tem 3 tentativas: ao tirar uma carta, ela fica revelada por 5 segundos. Se for 4, a carta substitui a outra carta da mão e o jogador ganha 3 pontos; após 3 erros, o adversário ganha 1 ponto.</p>
      <h3>Queimar carta</h3>
      <p>Na tua vez, toque em “Queimar carta” e depois escolha uma carta. Ela é jogada virada para baixo e vale menos que o 4.</p>
      <h3>Como jogar</h3><p>Toque numa carta para jogá-la. Os botões de pedido e resposta aparecem quando estiverem disponíveis.</p>
  </div>;
}

const pages = [
  <section className="book-page" key="basics">
    <h3>Objetivo</h3>
    <p>Chegar a 12 pontos primeiro. No 2x2, as duplas são o 1º e o 3º jogador contra o 2º e o 4º.</p>
    <h3>Ordem das cartas</h3>
    <p>Da mais forte para a mais fraca:</p>
    <CardOrder />
    <p>O baralho tem 40 cartas: não usa 8, 9 nem coringas.</p>
    <h3>A mão</h3>
    <p>Cada jogador recebe 3 cartas. Quem vencer duas das três rodadas leva a mão e marca 1 ponto. Em caso de empate, a primeira rodada ganha prioridade; se todas empatarem, vence quem começou a mão. Quem começa muda a cada nova mão.</p>
  </section>,
  <section className="book-page" key="calls">
    <h3>Truco</h3>
    <p>Na tua vez, peça TRUCO (2 pontos). O adversário pode aceitar, recusar (você leva 1 ponto) ou subir para RETRUCO (3) e VALE QUATRO (4). Na primeira rodada, o adversário pode pedir ENVIDO antes de responder ao TRUCO; o ENVIDO é resolvido primeiro. Quem aumentou por último só pode aumentar de novo depois que o outro aumentar. Também dá para ir ao baralho e desistir da mão.</p>
    <h3>Envido</h3>
    <p>Só na primeira rodada, antes de alguém trucar. Conta-se 20 mais o valor de duas cartas do mesmo naipe (figuras valem 0). Sem par do mesmo naipe, vale a carta de maior valor. ENVIDO vale 2, REAL ENVIDO 3 e FALTA ENVIDO os pontos que faltam para o líder vencer. Em caso de empate, ganha a equipe do jogador que começou. Se recusado, quem pediu ganha os pontos anteriores, no mínimo 1.</p>
    <h3>Flor</h3>
    <p>Com as 3 cartas do mesmo naipe, cante FLOR na primeira rodada e ganhe 3 pontos. Se os dois lados tiverem flor, vence a maior. Havendo flor na mesa, não tem envido.</p>
  </section>,
  <section className="book-page" key="plays">
    <h3>Jogadas</h3>
    <p>Durante sua vez, você pode jogar uma carta ou escolher uma destas ações:</p>
    <ul className="rules-list">
      <li><b>Jogar carta:</b> vence a rodada quem apresentar a carta mais forte.</li>
      <li><b>Queimar carta:</b> joga uma carta virada para baixo; ela vale 0, portanto perde para o 4.</li>
      <li><b>Ir ao baralho:</b> abandona a mão e entrega os pontos atuais à dupla adversária.</li>
      <li><b>Truco / Retruco / Vale quatro:</b> aumenta o valor da mão.</li>
      <li><b>Envido / Real Envido / Falta Envido:</b> disputa pontos pelas cartas.</li>
      <li><b>Flor:</b> canta três cartas do mesmo naipe.</li>
      <li><b>Família Real / Procurar o 4:</b> usa uma regra especial disponível no início da mão.</li>
    </ul>
    <h3>Pontuação</h3>
    <table className="score-table">
      <tbody>
        <tr><th>Jogada ou resultado</th><th>Pontos</th></tr>
        <tr><td>Vencer a mão</td><td>1</td></tr>
        <tr><td>Ir ao baralho</td><td>1 / 2 / 3</td></tr>
        <tr><td>Truco aceito</td><td>2</td></tr>
        <tr><td>Retruco aceito</td><td>3</td></tr>
        <tr><td>Vale quatro aceito</td><td>4</td></tr>
        <tr><td>Recusar truco / retruco / vale quatro</td><td>1 / 2 / 3</td></tr>
        <tr><td>Envido aceito</td><td>2</td></tr>
        <tr><td>Real Envido aceito</td><td>3</td></tr>
        <tr><td>Falta Envido aceito</td><td>pontos restantes do líder</td></tr>
        <tr><td>Recusar Envido</td><td>pontos anteriores, mínimo 1</td></tr>
        <tr><td>Flor</td><td>3</td></tr>
        <tr><td>Encontrar o 4</td><td>3</td></tr>
      </tbody>
    </table>
  </section>,
  <section className="book-page" key="specials">
    <h3>Família Real</h3>
    <p>No início da mão, quem tiver 3 cartas entre 10, 11 e 12 pode optar por usar FAMÍLIA REAL. Ela tem prioridade sobre ENVIDO, TRUCO e FLOR: o pedido pendente volta depois que as 3 cartas atuais forem mostradas por 5 segundos e trocadas por cartas ainda não usadas do baralho. A pontuação não muda.</p>
    <h3>Procurar o 4</h3>
    <p>No início da mão, quem tiver exatamente 2 cartas de valor 4 pode optar por procurar a terceira. Essa opção também tem prioridade sobre ENVIDO, TRUCO e FLOR. O baralho completo aparece aberto; 4s de adversários são embaralhados junto. O jogador tem 3 tentativas, cada carta revelada por 5 segundos. Se for 4, substitui a outra carta da mão e ganha 3 pontos; após 3 erros, o adversário ganha 1 ponto.</p>
    <h3>Como jogar</h3>
    <p>Toque numa carta para jogá-la ou use “Queimar carta” para jogá-la virada para baixo. Os botões de pedido e resposta aparecem quando estiverem disponíveis. Durante a partida, abra “Como jogar” para consultar estas regras.</p>
    <div className="rules-tip"><b>Dica:</b> a dupla que chegar a 12 pontos primeiro vence a partida.</div>
  </section>,
];

export default function Rules({ onExit }) {
  const [spread, setSpread] = useState(0);
  const firstPage = spread * 2;
  const visiblePages = pages.slice(firstPage, firstPage + 2);

  return <main className="book-wrap">
    <article className="book">
      <header className="book-title"><h2>Como jogar</h2><p>Truco gaudério · guia rápido</p></header>
      <div className="book-pages">{visiblePages}</div>
      <footer className="book-footer">
        <button className="btn ghost" onClick={() => setSpread(0)} disabled={spread === 0}>Anterior</button>
        <span className="book-page-number">{firstPage + 1}–{firstPage + visiblePages.length} de {pages.length}</span>
        <button className="btn ghost" onClick={() => setSpread(1)} disabled={spread === 1}>Próxima</button>
        <button className="btn" onClick={onExit}>Voltar</button>
      </footer>
    </article>
  </main>;
}
