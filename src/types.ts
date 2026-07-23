// ── Card Types ──
export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type Rank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A';

export interface Card {
  rank: Rank;
  suit: Suit;
  faceUp: boolean;
}

// ── Hand Types ──
export interface Hand {
  cards: Card[];
  bet: number;
  doubled: boolean;
  resolved: boolean;
  result: HandResult | null;
  payout: number;
  fromSplit: boolean;
  splitFromAces: boolean;
}

export type HandResult = 'win' | 'loss' | 'push' | 'blackjack';

// ── Player Types ──
export interface Player {
  name: string;
  chips: number;
  handsPlayed: number;
  status: 'waiting' | 'playing' | 'done' | 'eliminated';
  duckRaceOrder: number;
  finalChips: number | null;
}

// ── Game State ──
export type GamePhase = 'setup' | 'playing' | 'leaderboard';
export type TurnPhase = 'betting' | 'dealing' | 'playing' | 'dealerTurn' | 'result' | 'between' | 'transition';

export interface GameState {
  phase: GamePhase;
  players: Player[];
  currentPlayerIndex: number;
  turnPhase: TurnPhase;
  deck: Card[];
  deckCutIndex: number;
  dealerHand: Card[];
  playerHands: Hand[];
  activeHandIndex: number;
  currentBet: number;
  insuranceBet: number | null;
  insuranceOffered: boolean;
  insuranceResolved: boolean;
  message: string | null;
  handsThisTurn: number;
}

// ── Action Types ──
export type GameAction =
  | { type: 'SET_PLAYERS'; players: string[] }
  | { type: 'START_GAME' }
  | { type: 'PLACE_BET'; amount: number }
  | { type: 'DEAL' }
  | { type: 'HIT' }
  | { type: 'STAND' }
  | { type: 'DOUBLE_DOWN' }
  | { type: 'SPLIT' }
  | { type: 'TAKE_INSURANCE' }
  | { type: 'DECLINE_INSURANCE' }
  | { type: 'DEALER_PLAY' }
  | { type: 'RESOLVE_HANDS' }
  | { type: 'NEXT_HAND' }
  | { type: 'CASH_OUT' }
  | { type: 'NEXT_PLAYER' }
  | { type: 'READY' }
  | { type: 'FINISH_GAME' }
  | { type: 'NEW_GAME' }
  | { type: 'SET_MESSAGE'; message: string | null }
  | { type: 'ADVANCE_DEAL' }
  | { type: 'DEALER_STEP' };
