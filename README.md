# Truco Gaudério
Node (Express + Socket.IO) + React (Vite). Modos: bot local, online 1x1 e 2x2.

O lobby permite criar salas públicas ou privadas. Salas públicas aparecem para outros jogadores com o modo e a quantidade de vagas; salas privadas só podem ser acessadas pelo código ou link. A partida começa quando a sala está cheia e todos confirmam que estão prontos.

Desenvolvimento: `npm install && npm --prefix client install`, depois `npm run dev:server` e `npm run dev:client` (abre em localhost:5173).
Produção / Render, Railway: Build `npm install && npm run build`, Start `npm start` (usa a variável PORT).
Testes do motor: `npm test`.
Cartas: SVGs da baraja espanhola em `client/public/cards` (CC BY-SA 3.0); atribuição e origem em `client/public/cards/README.md`.
Bot de ML: implemente a mesma função `decide(g, seat)` de `shared/bot.js` (ex.: chamando um serviço Python).
