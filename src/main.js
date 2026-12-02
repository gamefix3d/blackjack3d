import './style.css';
import { showEndgame, hideEndgame } from './endgame.js';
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

document.querySelectorAll('[data-bet]').forEach((b) =>
  b.addEventListener('click', () => {
    betAmount = Number(b.dataset.bet);
    document.querySelectorAll('[data-bet]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  })
);

$('btn-deal').addEventListener('click', () => {
  hideEndgame($('board').parentElement);
  endgameShown = false;
  if (game.bankroll < betAmount) { game.bankroll = 1000; showToast('Bankroll refilled to $1,000'); }
  game.deal(betAmount);
  updateUI();
});
$('btn-hit').addEventListener('click', () => { game.hit(); updateUI(); });
$('btn-stand').addEventListener('click', () => { game.stand(); updateUI(); });
$('btn-double').addEventListener('click', () => { game.doubleDown(); updateUI(); });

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
