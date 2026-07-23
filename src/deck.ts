import { Card, Rank, Suit } from './types';

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: Rank[] = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const NUM_DECKS = 6;
const CUT_RATIO = 0.75;

export function createShoe(): { deck: Card[]; cutIndex: number } {
  const deck: Card[] = [];
  for (let d = 0; d < NUM_DECKS; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        deck.push({ rank, suit, faceUp: true });
      }
    }
  }
  fisherYatesShuffle(deck);
  return { deck, cutIndex: Math.floor(deck.length * CUT_RATIO) };
}

function fisherYatesShuffle(arr: Card[]): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

export function dealCard(deck: Card[], faceUp = true): { card: Card; deck: Card[] } {
  const newDeck = [...deck];
  const card = { ...newDeck.pop()!, faceUp };
  return { card, deck: newDeck };
}

export function cardValue(card: Card): number {
  if (card.rank === 'A') return 11;
  if (['K', 'Q', 'J'].includes(card.rank)) return 10;
  return parseInt(card.rank, 10);
}

export function handValue(cards: Card[]): { total: number; soft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (!c.faceUp) continue;
    total += cardValue(c);
    if (c.rank === 'A') aces++;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return { total, soft: aces > 0 && total <= 21 };
}

export function fullHandValue(cards: Card[]): { total: number; soft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    total += cardValue(c);
    if (c.rank === 'A') aces++;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return { total, soft: aces > 0 && total <= 21 };
}

export function isBusted(cards: Card[]): boolean {
  return fullHandValue(cards).total > 21;
}

export function isBlackjack(cards: Card[]): boolean {
  return cards.length === 2 && fullHandValue(cards).total === 21;
}

export function canSplit(cards: Card[]): boolean {
  if (cards.length !== 2) return false;
  const v1 = cardValue(cards[0]);
  const v2 = cardValue(cards[1]);
  return v1 === v2;
}

export function shouldDealerHit(cards: Card[]): boolean {
  const { total, soft } = fullHandValue(cards);
  if (total < 17) return true;
  if (total === 17 && soft) return true; // hit on soft 17
  return false;
}

export function needsReshuffle(deck: Card[], cutIndex: number): boolean {
  return deck.length <= (312 - cutIndex);
}

export function suitSymbol(suit: Suit): string {
  switch (suit) {
    case 'spades': return '♠';
    case 'hearts': return '♥';
    case 'diamonds': return '♦';
    case 'clubs': return '♣';
  }
}

export function isRed(suit: Suit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}
