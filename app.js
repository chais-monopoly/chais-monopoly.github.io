import {
  BAIL, board, CASINO_STAKES, groups, LOAN_AMOUNT, matchPaces, MAX_PLAYERS,
  MIN_PLAYERS, pawns, routeDistances,
} from './board.js?v=fce60ef';

const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const connection = document.querySelector('#connection');
const chat = document.querySelector('#room-chat');
const chatPanel = document.querySelector('#chat-panel');
const chatToggle = document.querySelector('#chat-toggle');
const chatMessages = document.querySelector('#chat-messages');
const chatInput = document.querySelector('#chat-input');
const chatUnread = document.querySelector('#chat-unread');
const apiOrigin = document.querySelector('meta[name="game-api-origin"]').content || location.origin;
const queryCode = new URLSearchParams(location.search).get('room')?.toUpperCase() || '';
const validCode = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/;
const storageKey = 'high-street-rush:last-room';
const tokenKey = (code) => 'high-street-rush:seat:' + code;
const rupees = (value) => '₹' + value.toLocaleString('en-IN');
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
));
const get = (key) => {
  try { return localStorage.getItem(key); } catch { return null; }
};
const store = (key, value) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* The current page can still play without storage. */ }
};

let game = null;
let session = null;
let mode = queryCode ? 'join' : 'create';
let pending = false;
let busyPolling = false;
let draftName = '';
let draftCode = validCode.test(queryCode) ? queryCode : '';
let toastTimer;
let bidDraft = '';
let bidTile = null;
let unreadMessages = 0;

function notify(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4400);
}

function status(message = '') {
  connection.hidden = !message;
  connection.textContent = message;
}

function updateChat(next, previous) {
  const entries = next.chat || [];
  if (chatPanel.hidden && previous?.code === next.code) {
    unreadMessages += entries.filter((message) => message.id > (previous.chatRevision || 0) && message.player !== next.you).length;
  }
  chatUnread.textContent = unreadMessages > 99 ? '99+' : String(unreadMessages);
  chatUnread.hidden = !unreadMessages;
  chatMessages.innerHTML = entries.length ? entries.map((message) => `<div class="chat-message">
    <strong>${escape(message.name)}</strong><p>${escape(message.text)}</p></div>`).join('') : '<p class="muted">No messages yet.</p>';
  chatMessages.scrollTop = chatMessages.scrollHeight;
  chat.hidden = false;
}

function setChatOpen(open) {
  chatPanel.hidden = !open;
  chatToggle.setAttribute('aria-expanded', String(open));
  if (open) {
    unreadMessages = 0;
    chatUnread.hidden = true;
    chatMessages.scrollTop = chatMessages.scrollHeight;
    chatInput.focus({ preventScroll: true });
  }
}

function position(index) {
  if (index <= 7) return [8, 8 - index];
  if (index <= 14) return [15 - index, 1];
  if (index <= 21) return [1, index - 13];
  return [index - 20, 8];
}

function pawn(player) {
  const mark = pawns[player.seat];
  return '<span class="pawn" style="--pawn:' + mark.colour + '" title="' + escape(player.name) + '" aria-label="' + escape(player.name) + '">' + mark.icon + '</span>';
}

function boardView(current) {
  const piecesByTile = current?.phase === 'lobby' ? [] : current?.players.filter((player) => !player.out) || [];
  const destinations = current?.phase === 'route' ? routeDistances(current.dice)
    .map((distance) => (current.players[current.turn].pos + distance) % board.length) : [];
  const tiles = board.map((tile, index) => {
    const [row, col] = position(index);
    const deed = current?.deeds[index];
    const owner = deed && current.players.find((player) => player.id === deed.owner);
    const pieces = piecesByTile.filter((player) => player.pos === index);
    const isTurn = current && !['lobby', 'finished'].includes(current.phase) && current.players[current.turn].pos === index;
    const colour = groups[tile.group]?.colour || '#dfd5c1';
    return `<button class="tile ${tile.type} ${index % 7 === 0 ? 'corner' : ''} ${isTurn ? 'current-tile' : ''} ${destinations.includes(index) ? 'route-tile' : ''}" style="--row:${row};--col:${col};--tile:${colour};--owner:${owner ? pawns[owner.seat].colour : 'transparent'}" data-tile="${index}" aria-label="${escape(tile.name)}${tile.price ? ', ' + rupees(tile.price) : ''}">
      ${tile.type === 'street' ? '<span class="tile-band"></span>' : ''}
      ${tile.icon ? '<span class="tile-icon" aria-hidden="true">' + tile.icon + '</span>' : ''}
      <span class="tile-name">${tile.name}</span>
      ${tile.price ? '<span class="tile-note">' + rupees(tile.price) + '</span>' : '<span class="tile-note">' + tile.note + '</span>'}
      ${owner ? '<span class="owner-mark" aria-label="Owned by ' + escape(owner.name) + '"></span>' : ''}
      ${pieces.length ? '<span class="pieces">' + pieces.map(pawn).join('') + '</span>' : ''}
    </button>`;
  }).join('');
  const live = current && !['lobby', 'finished'].includes(current.phase);
  const centre = live && current.casinoRoll ? `<div class="centre-play casino-result">
    <div class="dice-pair" aria-label="Casino die: ${current.casinoRoll}">${diceFace(current.casinoRoll)}</div>
    <p>Casino roll · ${current.casinoRoll}</p>
  </div>` : live ? `<div class="centre-play">
    <div class="dice-pair" aria-label="${current.dice ? 'Dice: ' + current.dice.join(' and ') : 'Ready to roll'}">
      ${diceFace(current.dice?.[0] || 0)}${diceFace(current.dice?.[1] || 0)}
    </div>
    <p>${current.phase === 'route' ? 'Route Pass' : current.dice ? 'Rolled ' + current.dice.reduce((a, b) => a + b) : escape(current.players[current.turn].name) + ' to roll'}</p>
  </div>` : `<div class="board-brand"><span class="board-emblem" aria-hidden="true">✦</span><span>CHAI’S</span><strong>MONOPOLY</strong><span class="board-tag">THE INDIA EDITION</span></div>`;
  return `<section class="board-shell" aria-label="Game board"><div class="board">${tiles}<div class="board-centre">${centre}</div></div></section>`;
}

function diceFace(value) {
  const dots = { 0: [], 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[value];
  return '<div class="die" aria-hidden="true">' + (value ? dots.map((dot) => '<i style="grid-area:' + Math.ceil(dot / 3) + '/' + ((dot - 1) % 3 + 1) + '"></i>').join('') : '<span>?</span>') + '</div>';
}

function button(label, action, options = {}) {
  const { disabled = false, secondary = false, extra = '' } = options;
  return `<button class="${secondary ? 'secondary' : 'primary'}" data-action="${action}" ${disabled ? 'disabled' : ''} ${extra}>${label}</button>`;
}

function renderHome() {
  app.className = 'landing';
  app.innerHTML = `<section class="home-content">
    <div class="eyebrow"><span class="live-dot"></span> ${MIN_PLAYERS}–${MAX_PLAYERS} PLAYERS ONLINE</div>
    <h1>Chai’s<br><em>Monopoly</em></h1>
    <p class="intro">Buy your favourite Indian companies, outbid your mates and see who comes out on top.</p>
    <div class="entry-card">
      <div class="tabs" aria-label="Room options">
        <button data-mode="create" aria-pressed="${mode === 'create'}">Create a room</button>
        <button data-mode="join" aria-pressed="${mode === 'join'}">Join a room</button>
      </div>
      <form id="entry-form">
        <label for="name">Your name</label>
        <input id="name" name="name" value="${escape(draftName)}" placeholder="e.g. Kavya" maxlength="20" autocomplete="nickname" required>
        ${mode === 'join' ? `<label for="code">Room code</label><input id="code" name="code" value="${escape(draftCode)}" placeholder="6-character code" maxlength="6" autocapitalize="characters" autocomplete="off" required>` : `<div class="match-options">
          <div><label for="rounds">Rounds</label><select name="rounds" id="rounds"><option value="8">8 rounds</option><option value="12">12 rounds</option><option value="16">16 rounds</option></select></div>
          <div><label for="pace">Pace</label><select name="pace" id="pace">${Object.entries(matchPaces).map(([id, pace]) =>
    `<option value="${id}" ${id === 'classic' ? 'selected' : ''}>${pace.name} · ${pace.turnMs / 1000}s</option>`).join('')}</select></div></div>`}
        <button class="primary entry-submit" type="submit">${mode === 'create' ? 'Create room' : 'Join room'} <span aria-hidden="true">→</span></button>
      </form>
    </div>
    <div class="feature-strip"><span>Live auctions</span><span>Headline votes</span><span>Room chat</span></div>
  </section><div class="home-board">${boardView(null)}</div>`;
}

function playerList(current) {
  const active = ['lobby', 'finished'].includes(current.phase) ? null : current.players[current.turn].id;
  return `<div class="player-list">${current.players.map((player) => `<div class="player ${player.id === active ? 'player-active' : ''} ${player.out ? 'player-out' : ''}">
    ${pawn(player)}<span class="player-name">${escape(player.name)} ${player.id === current.you ? '<small>YOU</small>' : ''}
      ${player.jailed && !player.out ? '<small>IN JAIL</small>' : ''}</span>
    <span class="player-value">${current.phase === 'lobby' ? (player.id === current.host ? 'Host' : 'Ready') : (player.out ? 'Out' : rupees(player.cash))}</span></div>`).join('')}</div>`;
}

function offerSummary(tile, cash) {
  return [tile === null ? '' : board[tile].name, cash ? rupees(cash) : ''].filter(Boolean).join(' + ') || 'Nothing';
}

function headlineVote(current) {
  const vote = current.headlineVote;
  if (!vote) return '';
  const active = current.players.filter((player) => !player.out);
  const voted = vote.votes[current.you];
  const canVote = active.some((player) => player.id === current.you);
  return `<section class="panel headline-vote" aria-label="Headline vote">
    <div class="panel-heading"><h3>Vote on round ${current.round + 1}’s headline</h3><span>${active.filter((player) => vote.votes[player.id]).length}/${active.length} voted</span></div>
    <div class="headline-choices">${vote.choices.map((choice) => {
    const count = active.filter((player) => vote.votes[player.id] === choice.id).length;
    return `<button class="secondary headline-choice" data-action="headline-vote" data-choice="${choice.id}" aria-pressed="${voted === choice.id}" ${canVote ? '' : 'disabled'}>
      <span><strong>${choice.title}</strong><small>${choice.text}</small></span><b>${count}</b></button>`;
  }).join('')}</div></section>`;
}

function actionPanel(current) {
  const player = current.players.find((candidate) => candidate.id === current.you);
  const turn = current.players[current.turn];
  const mine = turn.id === current.you;
  const tile = board[turn.pos];
  const clock = current.deadline ? '<span class="timer" id="timer" aria-label="Time remaining"></span>' : '';
  if (current.phase === 'lobby') {
    const host = current.host === current.you;
    return `<section class="panel action-panel"><div class="eyebrow"><span class="live-dot"></span> ROOM ${current.code}</div>
      <h2>${current.match > 1 ? 'Rematch lobby' : 'Gather your crew'}</h2><p>Share the invite link. You’ll need at least ${MIN_PLAYERS} players.</p>
      <p class="lobby-pace">${matchPaces[current.pace || 'relaxed'].name} · ${current.rounds} rounds</p>
      <button class="secondary wide" data-action="invite">Copy invite link <span aria-hidden="true">↗</span></button>
      <div class="room-progress" aria-label="${current.players.length} of ${MAX_PLAYERS} seats filled">${Array.from({ length: MAX_PLAYERS }, (_, index) => '<span class="' + (index < current.players.length ? 'filled' : '') + '"></span>').join('')}</div>
      ${host ? button('Start match →', 'start', { disabled: current.players.length < MIN_PLAYERS }) : '<p class="muted">The host will start the match.</p>'}
      <button class="text-button leave-button" data-action="leave">Leave room</button></section>`;
  }
  if (current.phase === 'finished') {
    const winner = current.players.find((candidate) => candidate.id === current.standings[0]);
    return `<section class="panel action-panel"><div class="eyebrow">✦ FINAL STANDINGS</div><h2>${winner.id === current.you ? 'You won!' : escape(winner.name) + ' wins!'}</h2>
      <ol class="standings">${current.standings.map((id) => {
        const rank = current.players.find((candidate) => candidate.id === id);
        return `<li>${pawn(rank)} <span>${escape(rank.name)}</span> <strong>${rupees(rank.wealth)}</strong></li>`;
      }).join('')}</ol>${current.host === current.you ? button('Open rematch lobby →', 'rematch') : '<p class="muted">The host can open a rematch.</p>'}
      <button class="text-button" data-action="new">Start a new room</button></section>`;
  }

  let title = mine ? 'Your turn' : escape(turn.name) + '’s turn';
  let description = mine ? 'Roll to see where you land.' : 'Waiting for ' + escape(turn.name) + ' to roll.';
  let controls = '';
  if (current.phase === 'auction') {
    const auction = current.auction;
    const leader = current.players.find((candidate) => candidate.id === auction.leader);
    const minimum = auction.high + 10;
    const canBid = !player.out && player.cash >= minimum && leader?.id !== player.id && !auction.passed.includes(player.id);
    if (bidTile !== auction.tile) {
      bidDraft = '';
      bidTile = auction.tile;
    }
    title = 'Live auction';
    description = board[auction.tile].name + ' · ' + (leader ? escape(leader.name) + ' leads at ' + rupees(auction.high) : 'Bidding starts at ₹10');
    controls = canBid ? `<form id="bid-form" class="bid-form"><label for="bid">Your bid</label><div class="bid-row">
      <input id="bid" name="bid" type="number" min="${minimum}" max="${player.cash}" value="${Math.min(player.cash, Math.max(minimum, Number(bidDraft) || 0))}" required>
      <button class="primary" type="submit">Bid</button></div></form><div class="optional-actions">
      ${button('Bid ' + rupees(minimum), 'quick-bid', { secondary: true, extra: 'data-amount="' + minimum + '"' })}
      ${button('Bid ' + rupees(auction.high + 50), 'quick-bid', { secondary: true, disabled: player.cash < auction.high + 50, extra: 'data-amount="' + (auction.high + 50) + '"' })}
      ${button('Pass', 'pass', { secondary: true })}</div>` :
      '<p class="muted">' + (leader?.id === player.id ? 'You have the high bid.' : 'Watching the auction.') + '</p>';
  } else {
    bidTile = null;
    if (current.phase === 'roll' && mine) {
      controls = button('Roll the dice →', 'roll');
      if (!player.routeUsed) controls += button('Play Route Pass', 'route-pass', { secondary: true });
    }
    if (current.phase === 'route') {
      title = 'Choose your route';
      description = mine ? 'Pick either die or move the full roll.' : escape(turn.name) + ' is choosing where to land.';
      if (mine) controls = routeDistances(current.dice).map((distance) => {
        const destination = board[(turn.pos + distance) % board.length];
        return button(distance + ' spaces · ' + destination.name, 'choose-route', {
          secondary: distance !== current.dice[0] + current.dice[1], extra: 'data-distance="' + distance + '"',
        });
      }).join('');
    }
    if (current.phase === 'buy') {
      description = tile.name + ' is available for ' + rupees(current.landingPrice) + '.';
      if (mine) controls = button('Buy for ' + rupees(current.landingPrice), 'buy', { disabled: player.cash < current.landingPrice }) +
        button('Send to auction', 'auction', { secondary: true });
    }
    if (current.phase === 'break') {
      title = 'Chai Break';
      const jackpot = current.headline?.id === 'jackpot' ? 300 : 180;
      description = 'Take ₹55, or roll for ' + rupees(jackpot) + '. A roll of 1–3 costs ₹65.';
      if (mine) controls = button('Gamble for ' + rupees(jackpot), 'gamble') + button('Take ₹55', 'safe', { secondary: true });
    }
    if (current.phase === 'jail') {
      title = 'Central Jail';
      description = mine ? 'Pay ' + rupees(BAIL) + ' to roll now, or skip this turn to get out.' : escape(turn.name) + ' can pay bail or sit out one turn.';
      if (mine) controls = button('Pay ' + rupees(BAIL) + ' bail', 'bail', { disabled: player.cash < BAIL }) +
        button('Serve one turn', 'serve', { secondary: true });
    }
    if (current.phase === 'casino') {
      title = 'Goa Casino';
      description = 'Pick odd or even. A correct roll wins your stake. A wrong roll loses it.';
      const stakes = CASINO_STAKES.filter((stake) => stake <= player.cash);
      if (mine) {
        if (stakes.length) controls = `<form id="casino-form">
          <label for="casino-stake">Stake in game rupees</label>
          <select id="casino-stake" name="amount">${stakes.map((stake) => '<option value="' + stake + '">' + rupees(stake) + '</option>').join('')}</select>
          <div class="optional-actions"><button class="primary" name="pick" value="odd" type="submit">Bet odd</button>
          <button class="primary" name="pick" value="even" type="submit">Bet even</button></div>
        </form>`;
        controls += button('Walk away', 'skip-casino', { secondary: true });
      }
    }
    if (current.phase === 'debt') {
      title = 'Emergency loan';
      description = escape(turn.name) + ' owes ' + rupees(current.debt.amount) + ' and is short on cash.';
      if (mine) controls = button('Borrow ' + rupees(LOAN_AMOUNT) + ' and pay bill', 'borrow') +
        '<small class="muted">Repay ' + rupees(current.loanDue) + ' to the bank.</small>' +
        button('Declare bankruptcy', 'bankrupt', { secondary: true });
    }
    if (current.phase === 'end') {
      description = current.outcome ? escape(current.outcome) : 'Landed on ' + tile.name + '.';
      if (mine) controls = button('End turn →', 'end') + (current.trade ? '' :
        '<div class="optional-actions">' + button('Upgrade', 'upgrades', { secondary: true }) + button('Offer a trade', 'trade', { secondary: true }) + '</div>');
    }
    if (mine && !current.trade && ['roll', 'end'].includes(current.phase)) {
      if (player.loan) controls += button('Repay ' + rupees(player.loan) + ' bank loan', 'repay', {
        secondary: true, disabled: player.cash < player.loan,
      });
      else if (player.cash < LOAN_AMOUNT) controls += button('Borrow ' + rupees(LOAN_AMOUNT) + ' · repay ' + rupees(current.loanDue), 'borrow', { secondary: true });
    }
  }
  if (current.trade && [current.trade.from, current.trade.to].includes(current.you)) {
    const trade = current.trade;
    const sender = current.players.find((candidate) => candidate.id === trade.from);
    controls += `<div class="trade-offer"><strong>${trade.from === current.you ? 'Your pending trade' : 'Trade from ' + escape(sender.name)}</strong>
      <p>${trade.from === current.you ? 'You give' : 'You get'} ${offerSummary(trade.giveTile, trade.giveCash)}<br>
      ${trade.from === current.you ? 'You get' : 'You give'} ${offerSummary(trade.getTile, trade.getCash)}</p>
      ${trade.from === current.you ? button('Withdraw', 'cancel', { secondary: true }) : button('Accept trade', 'accept') + button('Decline', 'reject', { secondary: true })}</div>`;
  }
  return `<section class="panel action-panel"><div class="action-kicker"><div class="eyebrow">${mine ? 'YOU’RE UP' : 'IN PLAY'}</div>${clock}</div>
    <h2>${title}</h2><p>${description}</p><div class="control-stack">${controls}</div></section>`;
}

function renderGame() {
  const focused = document.activeElement;
  const restoreBid = focused?.id === 'bid';
  const casinoStake = document.querySelector('#casino-stake')?.value;
  const current = game;
  app.className = 'match';
  app.innerHTML = `<div class="match-heading"><div><div class="eyebrow">ROOM ${current.code}</div>
    <h1>${current.phase === 'lobby' ? 'Game lobby' : current.phase === 'finished' ? 'Match over' : 'Round ' + current.round + '<span> / ' + current.rounds + '</span>'}</h1></div>
    <button class="ghost" data-action="invite">Invite link <span aria-hidden="true">↗</span></button></div>
    <div class="match-layout"><div class="match-board">${boardView(current)}
      ${current.headline ? `<div class="headline" role="status"><span aria-hidden="true">✦</span><div><strong>${current.headline.title}</strong><p>${current.headline.text}</p></div></div>` : ''}
      ${headlineVote(current)}</div>
      <aside class="sidebar">${actionPanel(current)}
        ${current.phase === 'lobby' ? '' : `<button class="secondary portfolio-button" data-action="portfolio">Portfolio and goals <span>${(current.goals || []).filter((goal) => goal.earned).length}/${current.goals?.length || 4}</span></button>`}
        <section class="panel roster"><div class="panel-heading"><h3>Players</h3><span>${current.players.length}/${MAX_PLAYERS}</span></div>${playerList(current)}</section>
        ${current.feed.length ? `<section class="panel log-panel"><div class="panel-heading"><h3>Game feed</h3></div><ol class="game-feed">${current.feed.map((item) => '<li>' + escape(item) + '</li>').join('')}</ol></section>` : ''}
      </aside></div>`;
  if (restoreBid) document.querySelector('#bid')?.focus({ preventScroll: true });
  if (focused?.dataset.action === 'headline-vote' && focused.dataset.choice) {
    [...app.querySelectorAll('[data-action="headline-vote"]')]
      .find((option) => option.dataset.choice === focused.dataset.choice)?.focus({ preventScroll: true });
  }
  const stake = document.querySelector('#casino-stake');
  if (stake && [...stake.options].some((option) => option.value === casinoStake)) {
    stake.value = casinoStake;
    if (focused?.id === 'casino-stake') stake.focus({ preventScroll: true });
  }
  updateTimer();
}

function updateTimer() {
  const timer = document.querySelector('#timer');
  if (!timer || !game?.deadline) return;
  const seconds = Math.max(0, Math.ceil((game.deadline - Date.now()) / 1000));
  timer.textContent = seconds + 's';
  timer.classList.toggle('urgent', seconds <= 8);
}

function roomUrl(code) {
  const url = new URL(location.origin);
  url.searchParams.set('room', code);
  return url;
}

async function request(path, body, token) {
  const res = await fetch(new URL(path, apiOrigin), {
    method: body ? 'POST' : 'GET',
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(8500),
  });
  const result = await res.json();
  if (!res.ok) throw Object.assign(new Error(result.error || 'Request failed.'), { status: res.status });
  return result;
}

function applyGame(next) {
  if (next.code !== session?.code) return;
  const previous = game?.code === next.code ? game : null;
  if (previous && (previous.version > next.version || (previous.chatRevision || 0) > (next.chatRevision || 0))) return;
  game = next;
  if (!previous || previous.version < next.version) renderGame();
  if (!previous || (previous.chatRevision || 0) < (next.chatRevision || 0)) updateChat(next, previous);
}

function enter(token, current) {
  session = { token, code: current.code };
  store(tokenKey(current.code), token);
  store(storageKey, current.code);
  history.replaceState(null, '', roomUrl(current.code));
  applyGame(current);
}

function goHome(clearSeat = false) {
  if (session && clearSeat) store(tokenKey(session.code), null);
  store(storageKey, null);
  session = null;
  game = null;
  unreadMessages = 0;
  chatInput.value = '';
  setChatOpen(false);
  chat.hidden = true;
  status();
  history.replaceState(null, '', '/');
  if (dialog.open) dialog.close();
  renderHome();
}

async function poll() {
  if (!session || busyPolling || pending) return;
  const currentSession = session;
  busyPolling = true;
  try {
    const result = await request('/api/rooms/' + currentSession.code, null, currentSession.token);
    if (session !== currentSession) return;
    applyGame(result.game);
    status();
  } catch (error) {
    if (session !== currentSession) return;
    if ([401, 404].includes(error.status)) {
      mode = 'join';
      draftCode = currentSession.code;
      goHome(true);
      notify(error.message);
    } else {
      status('Reconnecting…');
    }
  } finally {
    busyPolling = false;
  }
}

async function send(action) {
  if (!session || pending) return false;
  pending = true;
  const currentSession = session;
  try {
    const result = await request('/api/rooms/' + currentSession.code, action, currentSession.token);
    if (session !== currentSession) return false;
    if (result.left) goHome(true);
    else applyGame(result.game);
    return true;
  } catch (error) {
    notify(error.status ? error.message : 'Connection interrupted. Try again.');
    return false;
  } finally {
    pending = false;
  }
}

function modal(title, content) {
  dialog.innerHTML = `<div class="dialog-heading"><h2 id="dialog-title">${title}</h2><form method="dialog"><button class="ghost close" aria-label="Close">×</button></form></div>${content}`;
  if (!dialog.open) dialog.showModal();
}

function showRules() {
  modal('How to play', `<ol class="rules">
    <li><strong>Get your crew together.</strong> Create a room, share the link and start with ${MIN_PLAYERS}–${MAX_PLAYERS} players. Everyone starts with ₹1,050.</li>
    <li><strong>Roll, buy and collect rent.</strong> Buy an available company or send it to auction. Anyone still in the game can bid. Pass Payday for ₹180. Once per match, play a Route Pass before rolling to choose either die or their total.</li>
    <li><strong>Build your portfolio.</strong> Owning every company in a sector doubles its base rent. Upgrade companies twice to raise rent, collect travel companies to multiply their rent, or trade with another player after rolling.</li>
    <li><strong>Vote on headlines.</strong> Pick the rule you want for the next even round. Ties are drawn at random. Visit your portfolio to see business goals that pay one-time cash rewards.</li>
    <li><strong>Jail and casino.</strong> Go to Jail sends you to Central Jail. Next turn, pay ₹80 bail or sit it out. At Goa Casino, bet in-game rupees on odd or even, or walk away. At Chai Break, take ₹55 or gamble for more.</li>
    <li><strong>Borrow when cash runs low.</strong> The bank lends ₹250 at a ₹35 fee, waived during Bank Scandal. You can carry one loan at a time. If you’re short on a bill, an eligible loan can save you.</li>
    <li><strong>Finish on top.</strong> Highest cash plus property and upgrade value, minus loan debt, wins at the round limit. The last player standing wins immediately.</li>
  </ol><p class="muted">Timed turns keep the game moving. An expired purchase goes to auction, and an expired Chai Break takes the safe payout.</p>`);
}

function tileInfo(index) {
  const tile = board[index];
  const deed = game?.deeds[index];
  const owner = deed && game.players.find((player) => player.id === deed.owner);
  if (!tile.price) {
    modal(tile.name, '<p>' + tile.note + '.</p>');
    return;
  }
  modal(tile.name, `<dl class="tile-details"><div><dt>Group</dt><dd>${groups[tile.group].name}</dd></div><div><dt>List price</dt><dd>${rupees(tile.price)}</dd></div><div><dt>${deed ? 'Current' : 'Base'} rent</dt><dd>${rupees(deed?.rent || tile.rent)}</dd></div><div><dt>Owner</dt><dd>${owner ? escape(owner.name) : 'Bank'}</dd></div>${deed ? '<div><dt>Upgrade level</dt><dd>' + deed.level + ' / 2</dd></div>' : ''}</dl>`);
}

function portfolioDialog() {
  const player = game.players.find((candidate) => candidate.id === game.you);
  const owned = Object.entries(game.deeds).filter(([, deed]) => deed.owner === game.you);
  modal('Portfolio and goals', `<div class="portfolio-totals">
    <div><small>Cash</small><strong>${rupees(player.cash)}</strong></div>
    <div><small>Net worth</small><strong>${rupees(player.wealth)}</strong></div>
    <div><small>Bank debt</small><strong>${rupees(player.loan || 0)}</strong></div>
  </div><h3>Business goals</h3><ul class="goal-list">${(game.goals || []).map((goal) => `<li>
    <div><strong>${goal.name}</strong><small>${goal.task}</small></div>
    <span>${goal.earned ? '✓ Earned' : goal.progress + '/' + goal.target + ' · ' + rupees(goal.reward)}</span>
  </li>`).join('')}</ul><h3>Your companies</h3>${owned.length ? '<ul class="goal-list">' + owned.map(([tile, deed]) => `<li>
    <div><strong>${board[tile].name}</strong><small>${groups[board[tile].group].name}${deed.level ? ' · Level ' + deed.level : ''}</small></div>
    <span>${rupees(deed.rent)} rent</span></li>`).join('') + '</ul>' : '<p>Companies you buy or trade for will appear here.</p>'}`);
}

function upgradeDialog() {
  const options = Object.entries(game.deeds).filter(([tile, deed]) => deed.owner === game.you && board[tile].group !== 'station' && deed.level < 2);
  const player = game.players.find((candidate) => candidate.id === game.you);
  modal('Upgrade a company', options.length ? '<div class="upgrade-list">' + options.map(([index, deed]) => {
    const price = Math.ceil(board[index].price / 20) * 10;
    return `<div><span>${board[index].name}<small>Level ${deed.level} → ${deed.level + 1}</small></span>${button(rupees(price), 'upgrade', { disabled: player.cash < price, extra: 'data-index="' + index + '"' })}</div>`;
  }).join('') + '</div>' : '<p>Buy a company to upgrade it here. Travel companies earn more rent as you collect them.</p>');
}

function propertyOptions(player) {
  return '<option value="">No property</option>' + Object.entries(game.deeds).filter(([, deed]) => deed.owner === player)
    .map(([index]) => '<option value="' + index + '">' + board[index].name + '</option>').join('');
}

function tradeDialog() {
  const players = game.players.filter((player) => player.id !== game.you && !player.out);
  if (!players.length) return;
  modal('Offer a trade', `<form id="trade-form" class="trade-form">
    <label for="trade-to">Trade with</label><select id="trade-to" name="to">${players.map((player) => `<option value="${player.id}">${escape(player.name)}</option>`).join('')}</select>
    <div class="trade-grid">
      <fieldset><legend>You give</legend><label for="giveTile">Property</label><select id="giveTile" name="giveTile">${propertyOptions(game.you)}</select>
      <label for="giveCash">Cash (₹)</label><input id="giveCash" name="giveCash" type="number" min="0" value="0" required></fieldset>
      <fieldset><legend>You get</legend><label for="getTile">Property</label><select id="getTile" name="getTile">${propertyOptions(players[0].id)}</select>
      <label for="getCash">Cash (₹)</label><input id="getCash" name="getCash" type="number" min="0" value="0" required></fieldset>
    </div><button class="primary" type="submit">Send offer →</button>
  </form>`);
}

document.addEventListener('click', async (event) => {
  const target = event.target.closest('button');
  if (!target) return;
  if (target.dataset.mode) {
    draftName = document.querySelector('#name').value;
    draftCode = document.querySelector('#code')?.value || draftCode;
    mode = target.dataset.mode;
    renderHome();
  } else if (target.dataset.tile !== undefined) {
    tileInfo(Number(target.dataset.tile));
  } else if (target.dataset.action) {
    const type = target.dataset.action;
    if (type === 'invite') {
      const url = roomUrl(game.code).href;
      try {
        await navigator.clipboard.writeText(url);
        notify('Invite link copied.');
      } catch {
        modal('Invite link', '<p>Share this link with your group.</p><input readonly aria-label="Invite link" value="' + escape(url) + '">');
        dialog.querySelector('input').select();
      }
    } else if (type === 'new') {
      mode = 'create';
      goHome();
    } else if (type === 'headline-vote') await send({ type, choice: target.dataset.choice });
    else if (type === 'choose-route') await send({ type, distance: Number(target.dataset.distance) });
    else if (type === 'quick-bid') await send({ type: 'bid', amount: Number(target.dataset.amount) });
    else if (type === 'portfolio') portfolioDialog();
    else if (type === 'upgrades') upgradeDialog();
    else if (type === 'trade') tradeDialog();
    else if (type === 'upgrade') {
      if (await send({ type, tile: Number(target.dataset.index) })) upgradeDialog();
    } else await send({ type });
  }
});

document.addEventListener('input', (event) => {
  if (event.target.id === 'bid') bidDraft = event.target.value;
});

dialog.addEventListener('change', (event) => {
  if (event.target.id === 'trade-to') dialog.querySelector('#getTile').innerHTML = propertyOptions(event.target.value);
});

document.addEventListener('submit', async (event) => {
  const form = event.target;
  if (!['entry-form', 'bid-form', 'trade-form', 'casino-form', 'chat-form'].includes(form.id)) return;
  event.preventDefault();
  const values = new FormData(form);
  if (form.id === 'chat-form') {
    const text = String(values.get('text')).trim();
    if (text && await send({ type: 'chat', text }) && chatInput.value.trim() === text) chatInput.value = '';
    return;
  }
  if (form.id === 'casino-form') {
    await send({ type: 'casino', amount: Number(values.get('amount')), pick: event.submitter?.value });
    return;
  }
  if (form.id === 'bid-form') {
    await send({ type: 'bid', amount: Number(values.get('bid')) });
    return;
  }
  if (form.id === 'trade-form') {
    const tile = (key) => values.get(key) === '' ? null : Number(values.get(key));
    if (await send({ type: 'offer', to: values.get('to'), giveTile: tile('giveTile'), getTile: tile('getTile'), giveCash: Number(values.get('giveCash')), getCash: Number(values.get('getCash')) })) dialog.close();
    return;
  }
  if (pending) return;
  pending = true;
  form.querySelector('button[type="submit"]').disabled = true;
  draftName = String(values.get('name'));
  draftCode = String(values.get('code') || draftCode).trim().toUpperCase();
  try {
    const create = mode === 'create';
    const result = await request(create ? '/api/rooms' : '/api/join', {
      name: draftName, code: draftCode, rounds: Number(values.get('rounds')), pace: values.get('pace'),
    });
    enter(result.token, result.game);
  } catch (error) {
    notify(error.status ? error.message : 'Could not reach the game server. Try again.');
  } finally {
    pending = false;
    form.querySelector('button[type="submit"]').disabled = false;
  }
});

document.querySelector('#rules-button').addEventListener('click', showRules);
chatToggle.addEventListener('click', () => setChatOpen(chatPanel.hidden));
document.querySelector('#chat-close').addEventListener('click', () => {
  setChatOpen(false);
  chatToggle.focus();
});
chatPanel.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    setChatOpen(false);
    chatToggle.focus();
  }
});
document.querySelector('#home-button').addEventListener('click', () => {
  if (!game || game.phase === 'finished') {
    mode = 'create';
    goHome();
  } else notify('You’re in room ' + game.code + '.');
});

renderHome();
const restoreCode = validCode.test(queryCode) ? queryCode : (!queryCode ? get(storageKey) : null);
const restoreToken = restoreCode && get(tokenKey(restoreCode));
if (restoreToken) {
  session = { code: restoreCode, token: restoreToken };
  poll();
}
setInterval(poll, 1250);
setInterval(updateTimer, 250);
