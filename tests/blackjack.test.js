import test from 'node:test';
import assert from 'node:assert/strict';
import { BlackjackGame, handValue } from '../src/blackjack-engine.js';

test('handValue handles soft aces correctly', () => {
  assert.deepEqual(handValue([{ rank: 1, suit: 'spades' }, { rank: 6, suit: 'hearts' }]), { total: 17, soft: true });
  assert.deepEqual(handValue([{ rank: 1, suit: 'spades' }, { rank: 6, suit: 'hearts' }, { rank: 9, suit: 'clubs' }]), { total: 16, soft: false });
});

test('natural blackjack pays 3:2', () => {
  const g = new BlackjackGame(1000);
  g.deal(100, {
    player: [{ rank: 1, suit: 'spades' }, { rank: 13, suit: 'hearts' }],
    dealer: [{ rank: 9, suit: 'clubs' }, { rank: 8, suit: 'diamonds' }],
  });
  assert.equal(g.phase, 'over');
  assert.equal(g.outcome, 'blackjack');
  assert.equal(g.bankroll, 1150);
});

test('hit bust loses immediately and doubleDown doubles bet', () => {
  const g = new BlackjackGame(1000);
  g.deal(50, {
    player: [{ rank: 10, suit: 'spades' }, { rank: 6, suit: 'hearts' }],
    dealer: [{ rank: 7, suit: 'clubs' }, { rank: 10, suit: 'diamonds' }],
  });
  g.hit({ rank: 9, suit: 'clubs' });
  assert.equal(g.phase, 'over');
  assert.equal(g.outcome, 'lose');
  assert.equal(g.bankroll, 950);

  g.deal(50, {
    player: [{ rank: 5, suit: 'spades' }, { rank: 6, suit: 'hearts' }],
    dealer: [{ rank: 10, suit: 'clubs' }, { rank: 7, suit: 'diamonds' }],
  });
  g.doubleDown({ rank: 10, suit: 'hearts' });
  assert.equal(g.phase, 'over');
  assert.equal(g.outcome, 'win');
  assert.equal(g.bankroll, 1050);
});

test('multiple aces evaluate without busting and both blackjacks push', () => {
  assert.deepEqual(handValue([{ rank: 1, suit: 'spades' }, { rank: 1, suit: 'hearts' }, { rank: 9, suit: 'clubs' }]), { total: 21, soft: true });
  assert.deepEqual(handValue([{ rank: 1, suit: 'spades' }, { rank: 1, suit: 'hearts' }, { rank: 1, suit: 'clubs' }, { rank: 9, suit: 'diamonds' }]), { total: 12, soft: false });

  const g = new BlackjackGame(1000);
  g.deal(100, {
    player: [{ rank: 1, suit: 'spades' }, { rank: 13, suit: 'hearts' }],
    dealer: [{ rank: 1, suit: 'clubs' }, { rank: 12, suit: 'diamonds' }],
  });
  assert.equal(g.outcome, 'push');
  assert.equal(g.bankroll, 1000);
});

test('dealer hits below 17 and stands at 17+, and invalid bets are rejected', () => {
  const g = new BlackjackGame(100);
  assert.equal(g.deal(0), false);
  assert.equal(g.deal(150), false);
  assert.equal(g.deal(50, {
    player: [{ rank: 10, suit: 'spades' }, { rank: 8, suit: 'hearts' }],
    dealer: [{ rank: 10, suit: 'clubs' }, { rank: 6, suit: 'diamonds' }],
  }), true);
  g.stand();
  assert.equal(g.phase, 'over');
  assert.ok(handValue(g.dealer).total >= 17);
});
