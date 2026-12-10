import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { newGame, act, view } from '../../shared/engine.js';
import { decide } from '../../shared/bot.js';
import Table from './Table.jsx';
import Rules from './Rules.jsx';
import { I18nProvider, useI18n } from './i18n.jsx';

function Local({ onExit }) {
  const g = useRef(null);
  const [v, setV] = useState(null);
  const sync = () => setV(view(g.current, 0));
  const start = () => { g.current = newGame(2, 12, ['Você', 'Bot']); sync(); };
  useEffect(start, []);
  useEffect(() => { // vez do bot (no 1x1, assento = equipe)
    if (!v || v.winner !== null) return;
    const G = g.current, who = G.pending ? G.pending.to : G.turn;
    if (G.special) {
      if (G.special.seat !== 1) return;
      if (G.special.reveal) {
        const timer = setTimeout(() => { act(G, 1, { t: 'specialClose' }, G.special.reveal.until); sync(); }, Math.max(0, G.special.reveal.until - Date.now()));
        return () => clearTimeout(timer);
      }
      const timer = setTimeout(() => { act(G, 1, decide(G, 1)); sync(); }, 1000);
      return () => clearTimeout(timer);
    }
    if (who === 0) return;
    const delay = Math.max(1000, (v.noticeUntil || 0) - Date.now());
    const t = setTimeout(() => { act(G, 1, decide(G, 1)); sync(); }, delay);
    return () => clearTimeout(t);
  }, [v]);
  if (!v) return null;
  return <Table v={v} names={['Você', 'Bot']} onAct={(a) => { act(g.current, 0, a); sync(); }} onExit={onExit} onAgain={start} />;
}

function Online({ size, onExit }) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get('sala') || '');
  const [room, setRoom] = useState(null);
  const [lobby, setLobby] = useState([]);
  const [visibility, setVisibility] = useState('public');
  const [v, setV] = useState(null);
  const [msg, setMsg] = useState('');
  const s = useRef(null);
  useEffect(() => {
    const so = io(); s.current = so;
    so.on('connect', () => {
      so.emit('listRooms');
      const linked = new URLSearchParams(location.search).get('sala');
      if (linked) so.emit('join', { name: name || t('defaultPlayer'), code: linked.toUpperCase() });
    });
    so.on('room', setRoom); so.on('lobby', setLobby); so.on('state', setV);
    so.on('err', setMsg); so.on('left', () => setMsg('Um jogador saiu. A sala foi encerrada.') || setV(null) || setRoom(null));
    const refresh = setInterval(() => so.emit('listRooms'), 3000);
    return () => { clearInterval(refresh); so.close(); };
  }, []);
  const go = (ev, data) => s.current.emit(ev, data, (r) => setMsg(r?.error || ''));
  const join = (roomCode) => go('join', { name, code: roomCode });
  const copyLink = async () => {
    const link = `${location.origin}${location.pathname}?sala=${room.code}`;
    await navigator.clipboard.writeText(link);
    setMsg('Link copiado.');
  };
  if (v) return <Table v={v} names={room.names} onAct={(a) => s.current.emit('act', a)} onExit={onExit} onAgain={() => s.current.emit('rematch')} />;
  return (
    <div className="panel online-panel">
      <h2>{room?.size === 4 || !room && size === 4 ? t('online4') : t('online2')}</h2>
      {room ? (
        <>
          <p>Código da sala:</p><div className="code">{room.code}</div>
          <button className="btn alt" onClick={copyLink}>Copiar link da sala</button>
          <p>{room.visibility === 'public' ? 'Sala pública' : 'Sala privada'} · {room.names.length}/{room.size} {room.names.length === 1 ? t('player') : t('players')}</p>
          <div className="players">
            {room.names.map((playerName, seat) => <div key={`${playerName}-${seat}`}><span>{playerName}{seat === 0 ? ' (host)' : ''}</span><b className={room.ready[seat] ? 'ready' : ''}>{room.ready[seat] ? 'Pronto' : 'Aguardando'}</b></div>)}
          </div>
          <p>{room.names.length < room.size ? `Aguardando ${room.size - room.names.length} ${room.size - room.names.length === 1 ? t('player') : t('players')}...` : 'Todos os jogadores estão na sala.'}</p>
          <button className={`btn ${room.ready[room.seat] ? 'ghost' : ''}`} onClick={() => s.current.emit('ready', !room.ready[room.seat])}>
            {room.ready[room.seat] ? 'Cancelar prontidão' : t('ready')}
          </button>
          {room.size === 4 && <p>Duplas: 1º e 3º jogadores contra 2º e 4º.</p>}
        </>
      ) : (
        <>
          <input placeholder="Teu nome" value={name} maxLength={14} onChange={(e) => setName(e.target.value)} />
          <label className="visibility-option">
            <span>Sala privada</span>
            <input
              type="checkbox"
              checked={visibility === 'private'}
              onChange={(e) => setVisibility(e.target.checked ? 'private' : 'public')}
            />
            <span className="switch" aria-hidden="true"><span /></span>
          </label>
          <button className="btn" onClick={() => go('create', { name, size, visibility })}>Criar sala</button>
          <input placeholder="Código da sala" value={code} maxLength={4} onChange={(e) => setCode(e.target.value)} />
          <button className="btn alt" onClick={() => go('join', { name, code })}>Entrar na sala</button>
          <section className="room-list">
            <div className="room-list-title"><h3>Salas públicas</h3><button className="btn ghost sm" onClick={() => s.current.emit('listRooms')}>Atualizar</button></div>
            {lobby.length ? lobby.map((publicRoom) => (
              <button className="room-card" key={publicRoom.code} onClick={() => join(publicRoom.code)} disabled={!name.trim() || publicRoom.players >= publicRoom.size}>
                <span><b>{publicRoom.hostName}</b><small>{publicRoom.size === 4 ? '2x2' : '1x1'}</small></span>
                <span>{publicRoom.players >= publicRoom.size ? 'Sala cheia' : `${publicRoom.players}/${publicRoom.size} ${publicRoom.players === 1 ? t('player') : t('players')}`}</span>
                <b>{publicRoom.players >= publicRoom.size ? '' : 'Entrar'}</b>
              </button>
            )) : <p>Nenhuma sala pública esperando jogadores.</p>}
            {!name.trim() && <small>Digite teu nome para entrar em uma sala.</small>}
          </section>
        </>
      )}
      {msg && <p className="err">{msg}</p>}
      <button className="btn ghost" onClick={onExit}>Voltar</button>
    </div>
  );
}

function SelectControl({ value, options, onChange, icon }) {
  const [open, setOpen] = useState(false);
  const control = useRef(null);
  const selected = options.find((option) => option.value === value) || options[0];

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event) => {
      if (!control.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return (
    <span className="select-control" ref={control}>
      <button type="button" className="select-trigger" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        {icon && <img src={icon(value)} alt="" />}
        <span>{selected.label}</span>
        <b aria-hidden="true">▾</b>
      </button>
      {open && <div className="select-menu" role="listbox">
        {options.map((option) => (
          <button type="button" key={option.value} className={option.value === value ? 'selected' : ''} role="option" aria-selected={option.value === value} onClick={() => { onChange(option.value); setOpen(false); }}>
            {icon && <img src={icon(option.value)} alt="" />}
            <span>{option.label}</span>
            {option.value === value && <b aria-hidden="true">✓</b>}
          </button>
        ))}
      </div>}
    </span>
  );
}

function AppContent() {
  const { locale, setLocale, t } = useI18n();
  const linkedRoom = new URLSearchParams(location.search).get('sala');
  const [mode, setMode] = useState(() => linkedRoom ? 'on2' : 'menu');
  const [look, setLook] = useState(() => { try { return { page: '#ffd23f', table: '#2a9d5c', card: '#e63946', cardSkin: 'stripes', ...JSON.parse(localStorage.getItem('truco-look')) }; } catch { return { page: '#ffd23f', table: '#2a9d5c', card: '#e63946', cardSkin: 'stripes' }; } });
  useEffect(() => {
    document.body.style.setProperty('--page-color', look.page);
    document.body.style.backgroundColor = look.page;
  }, [look.page]);
  const exit = () => setMode('menu');
  const saveLook = (next) => { setLook(next); localStorage.setItem('truco-look', JSON.stringify(next)); };
  let screen;
  if (mode === 'local') screen = <Local onExit={exit} />;
  else if (mode === 'on2') screen = <Online size={2} onExit={exit} />;
  else if (mode === 'on4') screen = <Online size={4} onExit={exit} />;
  else if (mode === 'rules') screen = <Rules onExit={exit} />;
  else if (mode === 'preferences') screen = (
    <div className="panel preferences-panel">
      <h1>{t('preferences')}</h1>
      <section className="customize">
        <b>{t('customize')}</b>
        <label>Fundo <input type="color" value={look.page} onChange={(e) => saveLook({ ...look, page: e.target.value })} /></label>
        <label>Mesa <input type="color" value={look.table} onChange={(e) => saveLook({ ...look, table: e.target.value })} /></label>
        <label>Cartas <input type="color" value={look.card || '#e63946'} onChange={(e) => saveLook({ ...look, card: e.target.value })} /></label>
        <label className="card-skin-select">Skin do verso <SelectControl value={look.cardSkin || 'stripes'} onChange={(cardSkin) => saveLook({ ...look, cardSkin })} options={[
          { value: 'stripes', label: 'Listras' },
          { value: 'diagonal', label: 'Diagonal' },
          { value: 'dots', label: 'Poá' },
          { value: 'diamond', label: 'Losangos' },
          { value: 'solid', label: 'Lisa' },
        ]} /></label>
      </section>
      <div className="language-select">
        <span>{t('language')}</span>
        <SelectControl value={locale} onChange={setLocale} icon={(value) => `/icons/${value.toLowerCase()}.png`} options={[
          { value: 'pt-BR', label: 'Português brasileiro' },
          { value: 'pt-RS', label: 'Português gaúcho' },
        ]} />
      </div>
      <button className="btn ghost" onClick={exit}>{t('back')}</button>
    </div>
  );
  else {
    screen = (
      <div className="panel menu-panel" style={{ '--page-color': look.page }}>
        <button className="home-logo" type="button" onClick={exit} aria-label="Voltar ao início">
          <img src="/icons/favicon-truco-antigo.png" alt="" />
        </button>
        <h1>TRUCO GAUDÉRIO</h1>
        <nav className="menu-actions">
          <button className="btn" onClick={() => setMode('local')}>{t('local')}</button>
          <button className="btn alt" onClick={() => setMode('on2')}>{t('online2')}</button>
          <button className="btn alt" onClick={() => setMode('on4')}>{t('online4')}</button>
          <button className="btn ghost" onClick={() => setMode('rules')}>Como jogar</button>
          <button className="btn ghost" onClick={() => setMode('preferences')}>{t('preferences')}</button>
        </nav>
      </div>
    );
  }
  return <div className="app-shell">{screen}</div>;
}

export default function App() {
  return <I18nProvider><AppContent /></I18nProvider>;
}
