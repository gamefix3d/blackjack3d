import './style.css';
import './focus.js';
import { showEndgame, hideEndgame } from './endgame.js';
import { sfx } from './sfx.js';
import { BlackjackGame, handValue } from './blackjack-engine.js';
import { BlackjackRenderer } from './renderer.js';
import { TABLE_THEMES, CARD_BACKS, getTableTheme, getCardBack, loadThemePrefs, saveThemePrefs } from './themes.js';

const $ = (id) => document.getElementById(id);
const game = new BlackjackGame(1000);
const renderer = new BlackjackRenderer($('board'));
renderer.renderLoop();
window.addEventListener('resize', () => renderer.resize());

let betAmount = 25;
let toastTimer = null;
let endgameShown = false;
function showToast(msg) {
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
}

function updateUI() {
  renderer.sync(game);
  $('bank-pill').textContent = `$${game.bankroll.toLocaleString()}`;
  const inPlay = game.phase === 'player';
  $('btn-hit').disabled = !inPlay;
  $('btn-stand').disabled = !inPlay;
  $('btn-double').disabled = !inPlay || game.player.length !== 2 || game.bankroll < game.bet;
  $('btn-deal').disabled = inPlay;

  $('player-pill').textContent = game.player.length ? `You: ${handValue(game.player).total}` : 'You: —';
  $('dealer-pill').textContent = game.dealer.length ? (game.phase === 'over' ? `Dealer: ${handValue(game.dealer).total}` : `Dealer: ${handValue([game.dealer[0]]).total} + ?`) : 'Dealer: —';

  if (game.phase === 'over') {
    const map = { blackjack: 'Blackjack! You win 3:2!', win: 'You win!', lose: 'Dealer wins', push: 'Push (tie)' };
    $('status-pill').textContent = map[game.outcome];
    if (!endgameShown && (game.outcome === 'blackjack' || game.outcome === 'win')) {
      endgameShown = true;
      showEndgame({
        container: $('board').parentElement,
        outcome: 'round',
        title: game.outcome === 'blackjack' ? 'Blackjack! 3:2' : 'You Win!',
        subtitle: `You ${handValue(game.player).total} vs Dealer ${handValue(game.dealer).total}`,
        autoHideMs: 2200,
      });
    }
  } else if (inPlay) {
    endgameShown = false;
    $('status-pill').textContent = 'Hit, Stand, or Double';
  } else {
    endgameShown = false;
    $('status-pill').textContent = 'Place your bet & Deal';
  }

  $('log').replaceChildren();
  game.history.slice(0, 15).forEach((h) => {
    const li = document.createElement('li');
    li.className = 'flex justify-between px-1.5 py-0.5 rounded bg-white/[0.02]';
    const sign = h.net >= 0 ? `+$${h.net}` : `-$${Math.abs(h.net)}`;
    li.innerHTML = `<span>${h.outcome.toUpperCase()} (${h.playerTotal} vs ${h.dealerTotal})</span><span class="${h.net >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${sign}</span>`;
    $('log').appendChild(li);
  });
}

document.querySelectorAll('[data-bet]').forEach((b) => {
  b.dataset.sfx = 'off';
  b.addEventListener('click', () => {
    betAmount = Number(b.dataset.bet);
    document.querySelectorAll('[data-bet]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    sfx.play('chip');
  });
});
['btn-deal', 'btn-hit', 'btn-stand', 'btn-double'].forEach((id) => { $(id).dataset.sfx = 'off'; });

// Cards appear instantly, so sounds are staggered like a dealing motion; returns the delay after the last sound.
const DEAL_GAP = 0.25;
function outcomeSounds(at) {
  switch (game.outcome) {
    case 'blackjack': sfx.play('chime', { delay: at }); sfx.play('cash', { delay: at + 0.15 }); break;
    case 'win': sfx.play('cash', { delay: at }); break;
    case 'lose': sfx.play('bad', { delay: at }); break;
    case 'push': sfx.play('tick', { delay: at }); break;
  }
}
let dealtOnce = false;

function doDeal(forced = null) {
  hideEndgame($('board').parentElement);
  endgameShown = false;
  if (game.bankroll < betAmount) { game.bankroll = 1000; showToast('Bankroll refilled to $1,000'); }
  const shoeBefore = game.shoe.length;
  if (!game.deal(betAmount, forced)) return;
  if (!dealtOnce || game.shoe.length > shoeBefore) sfx.play('shuffle');
  const lead = dealtOnce ? 0 : 0.35;
  dealtOnce = true;
  sfx.play('chips', { delay: lead });
  for (let i = 0; i < 4; i++) sfx.play('deal', { delay: lead + 0.15 + i * DEAL_GAP, rate: 0.95 + Math.random() * 0.1 });
  if (game.phase === 'over') {
    const t = lead + 0.15 + 4 * DEAL_GAP;
    sfx.play('flip', { delay: t });
    outcomeSounds(t + 0.25);
  }
  updateUI();
}
function doHit(forced = null) {
  if (game.phase !== 'player') return;
  game.hit(forced);
  sfx.play('deal');
  if (game.phase === 'over') outcomeSounds(0.35);
  updateUI();
}
function dealerFinish(at) {
  // `at`: delay once the dealer starts to reveal (hole card, then each drawn card)
  sfx.play('flip', { delay: at });
  const drawn = game.dealer.length - 2;
  for (let i = 0; i < drawn; i++) sfx.play('deal', { delay: at + 0.3 + i * DEAL_GAP });
  outcomeSounds(at + 0.35 + drawn * DEAL_GAP);
}
function doStand() {
  if (game.phase !== 'player') return;
  game.stand();
  dealerFinish(0);
  updateUI();
}
function doDouble(forced = null) {
  if (!game.doubleDown(forced)) return;
  sfx.play('chips');
  sfx.play('deal', { delay: 0.2 });
  if (handValue(game.player).total > 21) outcomeSounds(0.55);
  else dealerFinish(0.55);
  updateUI();
}
$('btn-deal').addEventListener('click', () => doDeal());
$('btn-hit').addEventListener('click', () => doHit());
$('btn-stand').addEventListener('click', doStand);
$('btn-double').addEventListener('click', () => doDouble());
window.__gf3d = { game, deal: (forced) => doDeal(forced), hit: (c) => doHit(c), stand: doStand, double: (c) => doDouble(c) };

document.querySelectorAll('.tab-btn').forEach((b) =>
  b.addEventListener('click', () => {
    const t = b.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.tab === t)));
    $('panel-play').classList.toggle('hidden', t !== 'play');
    $('panel-play').classList.toggle('flex', t === 'play');
    $('panel-learn').classList.toggle('hidden', t !== 'learn');
    $('panel-learn').classList.toggle('flex', t === 'learn');
  })
);

let prefs = loadThemePrefs();
for (const t of TABLE_THEMES) { const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; $('table-theme').appendChild(o); }
for (const b of CARD_BACKS) { const o = document.createElement('option'); o.value = b.id; o.textContent = b.name; $('back-theme').appendChild(o); }
$('table-theme').value = prefs.tableId; $('back-theme').value = prefs.backId;
renderer.setTableTheme(getTableTheme(prefs.tableId)); renderer.setCardBack(getCardBack(prefs.backId));
$('table-theme').addEventListener('change', () => { prefs = { ...prefs, tableId: $('table-theme').value }; renderer.setTableTheme(getTableTheme(prefs.tableId)); saveThemePrefs(prefs); });
$('back-theme').addEventListener('change', () => { prefs = { ...prefs, backId: $('back-theme').value }; renderer.setCardBack(getCardBack(prefs.backId)); saveThemePrefs(prefs); });

updateUI();
