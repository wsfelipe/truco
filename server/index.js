import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import { newGame, act, view } from '../shared/engine.js';

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../client/dist');
const app = express();
app.use(express.static(dist));
app.get('*', (_, res) => res.sendFile(path.join(dist, 'index.html')));
const server = http.createServer(app);
const io = new Server(server);
const rooms = new Map();

const newCode = () => { let c; do c = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[(Math.random() * 24) | 0]).join(''); while (rooms.has(c)); return c; };
const roomPayload = (r, seat) => ({
  code: r.code,
  size: r.size,
  visibility: r.visibility,
  hostName: r.players[0]?.name || '',
  names: r.players.map((p) => p.name),
  ready: r.players.map((p) => p.ready),
  seat,
});
const publicRooms = () => [...rooms.values()]
  .filter((r) => r.visibility === 'public' && !r.g)
  .map((r) => ({ code: r.code, size: r.size, hostName: r.players[0]?.name || '', players: r.players.length }));
const sendLobby = () => io.emit('lobby', publicRooms());
const sendRoom = (r) => r.players.forEach((p, seat) => {
  io.to(p.id).emit('room', roomPayload(r, seat));
  if (r.g) io.to(p.id).emit('state', view(r.g, seat));
});

io.on('connection', (s) => {
  let room = null;
  const join = (r, name, cb) => {
    if (r.g || r.players.length >= r.size) return cb({ error: 'Sala cheia ou já em jogo.' });
    room = r; r.players.push({ id: s.id, name: (name || 'Jogador').slice(0, 14), ready: false });
    sendRoom(r); sendLobby(); cb({});
  };
  s.on('listRooms', () => s.emit('lobby', publicRooms()));
  s.on('create', ({ name, size, visibility }, cb) => {
    const reply = typeof cb === 'function' ? cb : () => {};
    const r = { code: newCode(), size: size === 4 ? 4 : 2, visibility: visibility === 'public' ? 'public' : 'private', players: [], g: null };
    rooms.set(r.code, r); join(r, name, reply);
  });
  s.on('join', ({ name, code }, cb) => {
    const reply = typeof cb === 'function' ? cb : () => {};
    const r = rooms.get(String(code || '').toUpperCase().trim());
    r ? join(r, name, reply) : reply({ error: 'Sala não encontrada.' });
  });
  s.on('ready', (ready, cb) => {
    const reply = typeof cb === 'function' ? cb : () => {};
    if (!room || room.g) return reply({ error: 'A partida já começou.' });
    const player = room.players.find((p) => p.id === s.id);
    if (!player) return reply({ error: 'Jogador não encontrado na sala.' });
    player.ready = Boolean(ready);
    if (room.players.length === room.size && room.players.every((p) => p.ready)) {
      room.g = newGame(room.size, 12, room.players.map((p) => p.name));
    }
    sendRoom(room); sendLobby(); reply({});
  });
  s.on('act', (a) => {
    if (!room?.g) return;
    const err = act(room.g, room.players.findIndex((p) => p.id === s.id), a);
    err ? s.emit('err', err) : sendRoom(room);
  });
  s.on('rematch', () => {
    if (!room || room.players.length !== room.size || room.players.some((p) => !io.sockets.sockets.has(p.id))) return;
    room.g = newGame(room.size, 12, room.players.map((p) => p.name));
    sendRoom(room);
  });
  s.on('disconnect', () => {
    if (!room) return;
    room.players.forEach((p) => p.id !== s.id && io.to(p.id).emit('left'));
    rooms.delete(room.code);
    sendLobby();
  });
});

server.listen(process.env.PORT || 3001, () => console.log('Truco rodando'));
