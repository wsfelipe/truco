import { useEffect, useMemo, useState } from 'react';
import { RulesContent } from './Rules.jsx';
import { useI18n } from './i18n.jsx';
const LABEL = { truco: 'TRUCO!', retruco: 'RETRUCO!', vale4: 'VALE QUATRO!', envido: 'ENVIDO', real: 'REAL ENVIDO', falta: 'FALTA ENVIDO', flor: 'FLOR', family: 'FAMÍLIA REAL', four: 'PROCURAR O 4', resolveFlor: 'CONTINUAR', quero: 'QUERO!', nao: 'no', fold: 'fold' };
const FACE = { 10: 'S', 11: 'C', 12: 'R' }; // sota, cavalo, rei

const ASSET_SUIT = { paus: 'clubs', ouros: 'coins', copas: 'cups', espadas: 'swords' };

export function Card({ card, onClick, back, backSkin = 'stripes' }) {
  if (back) return <div className={`card back skin-${backSkin}`} />;
  return (
    <div className={'card ' + card.s + (onClick ? ' hot' : '')} onClick={onClick}>
      <img
        src={`/cards/card_${ASSET_SUIT[card.s]}_${String(card.r).padStart(2, '0')}.svg`}
        alt={`${FACE[card.r] || card.r} de ${card.s}`}
        draggable="false"
      />
    </div>
  );
}

export default function Table({ v, names, onAct, onExit, onAgain }) {
  const { locale, t, randomT } = useI18n();
  const [help, setHelp] = useState(false);
  const [announcement, setAnnouncement] = useState(null);
  const [burnMode, setBurnMode] = useState(false);
  const me = v.seat, mine = me % 2, rel = (s) => (s - me + v.n) % v.n;
  const pos = (s) => (v.n === 2 ? ['b', 't'][rel(s)] : ['b', 'l', 't', 'r'][rel(s)]);
  const can = (i) => v.legal.some((x) => x.t === (burnMode ? 'burn' : 'play') && x.i === i);
  const canBurn = v.legal.some((x) => x.t === 'burn');
  const buttons = v.legal.filter((x) => x.t !== 'play' && x.t !== 'burn');
  const p = v.pending;
  const turnText = useMemo(() => randomT('turn'), [locale, v.turn, me, randomT]);
  const winStatusText = useMemo(() => randomT('winStatus'), [locale, randomT]);
  const loseStatusText = useMemo(() => randomT('loseStatus'), [locale, randomT]);
  const victoryText = useMemo(() => randomT('victory'), [locale, randomT]);
  const defeatText = useMemo(() => randomT('defeat'), [locale, randomT]);
  const rematchText = useMemo(() => randomT('rematch'), [locale, randomT]);
  const exitText = useMemo(() => randomT('exit'), [locale, randomT]);
  let status = v.turn === me ? turnText : `Vez de ${names[v.turn]}`;
  if (p) {
    const kind = p.kind === 'truco' ? ['truco', 'retruco', 'vale quatro'][p.lvl - 1] : p.kind === 'flor' ? 'flor' : p.chain.at(-1);
    status = p.to % 2 === mine ? `${names[p.by]} pediu ${kind.toUpperCase()}!` : 'Aguardando resposta...';
  }
  if (v.special) status = v.special.seat === me ? 'Escolha uma carta do baralho.' : `${names[v.special.seat]} está procurando no baralho...`;
  useEffect(() => {
    if (!v.special?.reveal || v.special.seat !== me) return;
    const timer = setTimeout(() => onAct({ t: 'specialClose' }), Math.max(0, v.special.reveal.until - Date.now()));
    return () => clearTimeout(timer);
  }, [v.special?.reveal?.until, v.special?.seat, me, onAct]);
  useEffect(() => {
    const next = announcementFromLog(v.log, randomT);
    if (!next) return;
    setAnnouncement(next);
  }, [v.logLength, locale, randomT]);
  useEffect(() => {
    setBurnMode(false);
  }, [v.turn, v.pending, v.special, v.logLength]);
  useEffect(() => {
    if (!announcement) return;
    const remaining = v.noticeUntil > Date.now() ? v.noticeUntil - Date.now() : 3000;
    const timer = setTimeout(() => setAnnouncement(null), remaining);
    return () => clearTimeout(timer);
  }, [announcement, v.noticeUntil]);
  let look = { page: '#ffd23f', table: '#2a9d5c', card: '#e63946', cardSkin: 'stripes' }; try { look = { ...look, ...JSON.parse(localStorage.getItem('truco-look')) }; } catch {}
  return (
    <div className="board" style={{ '--page-color': look.page, '--table-color': look.table, '--card-back-color': look.card || '#e63946' }}>
      <div className="top">
        <button className="btn ghost sm" onClick={onExit}>{exitText}</button>
        <button className="btn ghost sm" onClick={() => setHelp(true)}>Como jogar</button>
      </div>
      <div className="table-layout">
        <div className="log"><b>Histórico da partida</b>{v.log.slice().reverse().map((l, i) => <div key={i}>{l}</div>)}</div>
        <div className="game-main">
          <div className="opponent-hands">
            {v.counts.map((c, s) => s !== me && (
              <div key={s} className={'opponent-hand' + (v.turn === s ? ' turn' : '')}>
                <div className="name">{names[s]}{s === v.mano ? ' (começa)' : ''}</div>
                <div className="row">{Array.from({ length: c }, (_, i) => <Card key={i} back backSkin={look.cardSkin || 'stripes'} />)}</div>
              </div>
            ))}
          </div>
          <div className="seats">
        {v.counts.map((c, s) => s !== me && (
          <div key={s} className={'seat ' + pos(s) + (v.turn === s ? ' turn' : '')}><div className="name">{names[s]}</div></div>
        ))}
        <div className="center">
          {v.table.map(({ seat, card, faceDown, angle, x, y }, i) => <div key={`${seat}-${i}`} className="played" style={{ left: `calc(50% + ${x}px)`, top: `calc(50% + ${y}px)`, transform: `translate(-50%, -50%) rotate(${angle}deg)`, zIndex: i + 1 }}><Card card={card} back={faceDown} backSkin={look.cardSkin || 'stripes'} /></div>)}
        </div>
          </div>
          <div className="row hand">{v.hand.map((c, i) => <Card key={i} card={c} onClick={can(i) && !announcement ? () => { onAct({ t: burnMode ? 'burn' : 'play', i }); setBurnMode(false); } : undefined} />)}</div>
          <div className="status">{v.winner !== null ? (v.winner === mine ? winStatusText : loseStatusText) : status}</div>
          <div className="actions">
            {canBurn && <button className={'btn sm ' + (burnMode ? 'alt' : 'ghost')} onClick={() => setBurnMode((current) => !current)} disabled={!!announcement}>{burnMode ? 'CANCELAR QUEIMA' : 'QUEIMAR CARTA'}</button>}
            {buttons.map((a) => {
              const label = LABEL[a.k] || LABEL[a.t];
              return <button key={a.t + a.k} className={'btn sm ' + (a.t === 'resp' && a.k === 'nao' || a.t === 'fold' ? 'alt' : '')} onClick={() => onAct(a)} disabled={!!announcement}>{label === 'no' || label === 'fold' ? t(label) : label}</button>;
            })}
          </div>
        </div>
        <aside className="score-panel"><div className="team-score"><b>NÓS</b><Tally value={v.score[mine]} target={v.target} /></div><div className="score-divider"/><div className="team-score"><b>ELES</b><Tally value={v.score[1 - mine]} target={v.target} /></div><small>Valendo {[1, 2, 3, 4][v.truco]}</small></aside>
      </div>
      {v.special && <SpecialModal v={v} names={names} onAct={onAct} />}
      {announcement && <div className="announcement-layer" aria-live="polite" aria-atomic="true"><div key={v.logLength} className={`comic-announcement tone-${announcement.tone}`}><strong>{announcement.title}</strong><span>{announcement.detail}</span></div></div>}
      {help && <div className="modal-backdrop" onClick={() => setHelp(false)}><div className="modal help-modal" onClick={e => e.stopPropagation()}><button className="close" onClick={() => setHelp(false)}>Fechar</button><RulesContent /><button className="btn" onClick={() => setHelp(false)}>Voltar à partida</button></div></div>}
      {v.winner !== null && <div className="modal-backdrop"><div className="modal"><h2>{v.winner === mine ? victoryText : defeatText}</h2><p>Ganhadores: {names.filter((_, s) => s % 2 === v.winner).join(' e ') || `Equipe ${v.winner + 1}`}</p><p>Placar final — NÓS {v.score[mine]} a ELES {v.score[1 - mine]}</p><div className="modal-actions">{onAgain && <button className="btn" onClick={onAgain}>{rematchText}</button>}<button className="btn ghost" onClick={onExit}>{exitText}</button></div></div></div>}
    </div>
  );
}

function announcementFromLog(log, randomT) {
  const latest = log.at(-1) || '';
  const previous = log.at(-2) || '';
  if (latest.startsWith('Nova mão.')) {
    const result = scoreAnnouncement(previous);
    return result || { title: randomT('newHand'), detail: latest.replace(/^Nova mão\. /, ''), tone: 'info' };
  }
  const result = scoreAnnouncement(latest);
  if (result) return result;
  const call = latest.match(/^(.+): (TRUCO|RETRUCO|VALE QUATRO|ENVIDO|REAL ENVIDO|FALTA ENVIDO|FLOR)!$/);
  if (call) {
    const [, player, kind] = call;
    const points = kind === 'TRUCO' ? '2' : kind === 'RETRUCO' ? '3' : kind === 'VALE QUATRO' ? '4' : kind === 'FLOR' ? '3' : null;
    return { title: kind, detail: `${player} pediu ${kind.toLowerCase()}${points ? ` — a mão passa a valer ${points} pontos.` : '.'}`, tone: kind === 'FLOR' ? 'flower' : 'warn' };
  }
  if (latest.endsWith(': QUERO!')) return { title: 'QUERO!', detail: `${latest.slice(0, -8)} aceitou o desafio.`, tone: 'good' };
  if (latest.endsWith(': NÃO QUERO')) return { title: randomT('no'), detail: `${latest.slice(0, -12)} recusou o desafio e os pontos vão para quem chamou.`, tone: 'bad' };
  if (latest.includes('usou Família Real')) return { title: 'FAMÍLIA REAL!', detail: 'A mão antiga foi revelada e três novas cartas foram tiradas do baralho.', tone: 'flower' };
  if (latest.includes('abriu o baralho para procurar o 4')) return { title: 'PROCURAR O 4!', detail: `${latest.split(' ')[0]} está buscando um 4 no baralho.`, tone: 'warn' };
  if (latest.includes('tirou ') && latest.includes(' de ')) return { title: 'CARTA REVELADA!', detail: latest, tone: 'info' };
  if (latest.includes('foi ao baralho')) return { title: 'BARALHO!', detail: `${latest.replace(' foi ao baralho', '')} desistiu desta mão.`, tone: 'bad' };
  if (latest.endsWith(' queimou uma carta')) return { title: 'CARTA QUEIMADA!', detail: `${latest.replace(' queimou uma carta', '')} jogou uma carta virada para baixo.`, tone: 'bad' };
  return null;
}

function scoreAnnouncement(line) {
  const score = line.match(/^(.+): equipe ([12]) \+(\d+)$/);
  if (!score) return null;
  const [, reason, team, points] = score;
  return { title: reason.toUpperCase(), detail: `Equipe ${team} ganhou ${points} ponto${points === '1' ? '' : 's'}.`, tone: 'good' };
}

function SpecialModal({ v, names, onAct }) {
  const active = v.special.seat === v.seat;
  const reveal = v.special.reveal;
  return (
    <div className="modal-backdrop special-backdrop">
      <div className="modal special-modal">
        {reveal ? (
          <>
            <h2>{v.special.kind === 'family' ? 'Família Real' : reveal.success ? 'Encontrou o 4!' : 'Não foi desta vez'}</h2>
            <div className="special-reveal">
              {(reveal.cards || [reveal.card]).map((card, i) => <Card key={`${card.r}-${card.s}-${i}`} card={card} />)}
            </div>
            <p>{v.special.kind === 'family' ? 'Estas eram as 3 cartas da mão. Novas cartas foram retiradas do baralho.' : reveal.success ? 'Você ganha 3 pontos.' : `Tentativa ${v.special.attempts} de 3. ${v.special.attempts === 3 ? 'A dupla adversária ganha 1 ponto.' : 'Pode tentar novamente.'}`}</p>
            <small>A revelação dura 5 segundos.</small>
          </>
        ) : v.special.kind === 'four' && active ? (
          <>
            <h2>Procure o 4</h2>
            <p>Tentativa {v.special.attempts + 1} de 3. Escolha uma carta do baralho.</p>
            <div className="deck-fan">{v.special.deck.map((card, i) => <Card key={`${card.r}-${card.s}-${i}`} card={card} onClick={() => onAct({ t: 'fourDraw', i })} />)}</div>
          </>
        ) : (
          <>
            <h2>Baralho em jogo</h2>
            <p>{names[v.special.seat]} está fazendo uma regra especial.</p>
          </>
        )}
      </div>
    </div>
  );
}

function Tally({ value, target }) {
  const count = Math.min(value, target);
  return <div className="tally">{Array.from({ length: Math.ceil(count / 5) }, (_, group) => {
    const inGroup = Math.min(5, count - group * 5);
    return <span className="match-group" key={group} aria-label={`${inGroup} palitos`}>{Array.from({ length: Math.min(inGroup, 4) }, (_, i) => <i className="match" key={i} style={matchVariation(group, i)} />)}{inGroup === 5 && <i className="match cross" style={matchVariation(group, 4)} />}</span>;
  })}</div>;
}

function matchVariation(group, index) {
  const seed = (group + 1) * 37 + (index + 1) * 19;
  const angle = ((seed * 17) % 9) - 4;
  const x = ((seed * 11) % 3) - 1;
  const y = ((seed * 13) % 3) - 1;
  return { '--match-angle': `${angle / 2}deg`, '--match-x': `${x * 0.5}px`, '--match-y': `${y * 0.5}px` };
}
