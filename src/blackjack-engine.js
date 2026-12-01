export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'];
export const SUIT_SYMBOL = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };
export const RANK_LABEL = {
  1: 'A', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7',
  8: '8', 9: '9', 10: '10', 11: 'J', 12: 'Q', 13: 'K',
};

export function createShoe(decks = 6) {
  const shoe = [];
  for (let d = 0; d < decks; d++) {
    for (const suit of SUITS) {
      for (let rank = 1; rank <= 13; rank++) {
        shoe.push({ rank, suit, id: `${d}-${rank}-${suit}` });
      }
    }
  }
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
  }
  return shoe;
}

export function handValue(cards) {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 1) {
      aces += 1;
      total += 11;
    } else if (c.rank >= 10) {
      total += 10;
    } else {
      total += c.rank;
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return { total, soft: aces > 0 };
}

export function isBlackjack(cards) {
  return cards.length === 2 && handValue(cards).total === 21;
}

export class BlackjackGame {
  constructor(bankroll = 1000) {
    this.bankroll = bankroll;
    this.shoe = createShoe(6);
    this.player = [];
    this.dealer = [];
    this.bet = 0;
    this.phase = 'bet'; // 'bet' | 'player' | 'over'
    this.outcome = null; // 'blackjack' | 'win' | 'lose' | 'push'
    this.history = [];
  }

  _draw() {
    if (this.shoe.length < 20) this.shoe = createShoe(6);
    return this.shoe.pop();
  }

  deal(bet = 25, forcedCards = null) {
    if (bet <= 0 || bet > this.bankroll) return false;
    this.bankroll -= bet;
    this.bet = bet;
    if (forcedCards) {
      this.player = forcedCards.player.slice();
      this.dealer = forcedCards.dealer.slice();
    } else {
      this.player = [this._draw(), this._draw()];
      this.dealer = [this._draw(), this._draw()];
    }
    this.outcome = null;

    const pBJ = isBlackjack(this.player);
    const dBJ = isBlackjack(this.dealer);
    if (pBJ || dBJ) {
      this.phase = 'over';
      if (pBJ && dBJ) this._settle('push');
      else if (pBJ) this._settle('blackjack');
      else this._settle('lose');
    } else {
      this.phase = 'player';
    }
    return true;
  }

  hit(forcedCard = null) {
    if (this.phase !== 'player') return null;
    const card = forcedCard || this._draw();
    this.player.push(card);
    if (handValue(this.player).total > 21) {
      this.phase = 'over';
      this._settle('lose');
    }
    return card;
  }

  doubleDown(forcedCard = null) {
    if (this.phase !== 'player' || this.player.length !== 2 || this.bankroll < this.bet) return false;
    this.bankroll -= this.bet;
    this.bet *= 2;
    this.hit(forcedCard);
    if (this.phase === 'player') this.stand();
    return true;
  }

  stand() {
    if (this.phase !== 'player') return null;
    while (handValue(this.dealer).total < 17) {
      this.dealer.push(this._draw());
    }
    this.phase = 'over';
    const pTotal = handValue(this.player).total;
    const dTotal = handValue(this.dealer).total;
    if (dTotal > 21 || pTotal > dTotal) this._settle('win');
    else if (pTotal < dTotal) this._settle('lose');
    else this._settle('push');
    return this.outcome;
  }

  _settle(outcome) {
    this.outcome = outcome;
    let payout = 0;
    if (outcome === 'blackjack') payout = Math.floor(this.bet * 2.5);
    else if (outcome === 'win') payout = this.bet * 2;
    else if (outcome === 'push') payout = this.bet;
    this.bankroll += payout;
    this.history.unshift({
      outcome,
      bet: this.bet,
      net: payout - this.bet,
      playerTotal: handValue(this.player).total,
      dealerTotal: handValue(this.dealer).total,
    });
  }
}
