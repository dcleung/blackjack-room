import { GameState, GameAction, Hand, Player } from './types';
import {
  createShoe, dealCard, fullHandValue, isBusted, isBlackjack,
  shouldDealerHit, canSplit, needsReshuffle,
} from './deck';

const STARTING_CHIPS = 500;
const MIN_BET = 25;
const MAX_HANDS = 3;

export function initialState(): GameState {
  const { deck, cutIndex } = createShoe();
  return {
    phase: 'setup',
    players: [],
    currentPlayerIndex: 0,
    turnPhase: 'transition',
    deck,
    deckCutIndex: cutIndex,
    dealerHand: [],
    playerHands: [],
    activeHandIndex: 0,
    currentBet: MIN_BET,
    insuranceBet: null,
    insuranceOffered: false,
    insuranceResolved: false,
    message: null,
    handsThisTurn: 0,
  };
}

function ensureDeck(state: GameState): GameState {
  if (needsReshuffle(state.deck, state.deckCutIndex)) {
    const { deck, cutIndex } = createShoe();
    return { ...state, deck, deckCutIndex: cutIndex };
  }
  return state;
}

function createEmptyHand(bet: number): Hand {
  return { cards: [], bet, doubled: false, resolved: false, result: null, payout: 0, fromSplit: false, splitFromAces: false };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'SET_PLAYERS': {
      const players: Player[] = action.players.map((name, i) => ({
        name,
        chips: STARTING_CHIPS,
        handsPlayed: 0,
        status: 'waiting',
        duckRaceOrder: i + 1,
        finalChips: null,
      }));
      return { ...state, players };
    }

    case 'START_GAME': {
      const players = state.players.map((p, i) => ({
        ...p,
        status: (i === 0 ? 'playing' : 'waiting') as Player['status'],
      }));
      return {
        ...state,
        phase: 'playing',
        players,
        currentPlayerIndex: 0,
        turnPhase: 'transition',
        handsThisTurn: 0,
      };
    }

    case 'READY': {
      return { ...state, turnPhase: 'betting', currentBet: MIN_BET };
    }

    case 'PLACE_BET': {
      const amount = Math.max(MIN_BET, Math.min(action.amount, currentPlayer(state).chips));
      return { ...state, currentBet: amount };
    }

    case 'DEAL': {
      let s = ensureDeck(state);
      let { deck } = s;
      const hand = createEmptyHand(s.currentBet);

      // Deal: player, dealer, player, dealer
      let c;
      c = dealCard(deck); hand.cards.push(c.card); deck = c.deck;
      const dealerHand = [];
      c = dealCard(deck); dealerHand.push(c.card); deck = c.deck;
      c = dealCard(deck); hand.cards.push(c.card); deck = c.deck;
      c = dealCard(deck, false); dealerHand.push({ ...c.card, faceUp: false }); deck = c.deck;

      const player = currentPlayer(s);
      const players = [...s.players];
      players[s.currentPlayerIndex] = { ...player, chips: player.chips - s.currentBet };

      const dealerShowsAce = dealerHand[0].rank === 'A';
      const playerBJ = isBlackjack(hand.cards);
      const dealerUpIs10 = ['10', 'J', 'Q', 'K'].includes(dealerHand[0].rank);

      // Dealer peek logic
      const dealerBJ = isBlackjack(dealerHand.map(c => ({ ...c, faceUp: true })));

      if (dealerBJ && !dealerShowsAce && dealerUpIs10) {
        // Dealer has BJ with 10 showing — reveal immediately
        const revealedDealer = dealerHand.map(c => ({ ...c, faceUp: true }));
        const resolvedHand = { ...hand, resolved: true };
        if (playerBJ) {
          resolvedHand.result = 'push';
          resolvedHand.payout = hand.bet;
        } else {
          resolvedHand.result = 'loss';
          resolvedHand.payout = 0;
        }
        return {
          ...s,
          deck,
          players: creditPayout(players, s.currentPlayerIndex, resolvedHand.payout),
          dealerHand: revealedDealer,
          playerHands: [resolvedHand],
          activeHandIndex: 0,
          turnPhase: 'result',
          insuranceBet: null,
          insuranceOffered: false,
          insuranceResolved: false,
          handsThisTurn: s.handsThisTurn + 1,
          message: resolvedHand.result === 'push' ? 'PUSH' : 'DEALER BLACKJACK',
        };
      }

      if (dealerShowsAce) {
        return {
          ...s,
          deck,
          players,
          dealerHand,
          playerHands: [hand],
          activeHandIndex: 0,
          turnPhase: 'playing',
          insuranceBet: null,
          insuranceOffered: true,
          insuranceResolved: false,
          handsThisTurn: s.handsThisTurn + 1,
          message: null,
        };
      }

      if (playerBJ) {
        // Player has blackjack, no insurance scenario — go straight to dealer turn
        return {
          ...s,
          deck,
          players,
          dealerHand,
          playerHands: [hand],
          activeHandIndex: 0,
          turnPhase: 'dealerTurn',
          insuranceBet: null,
          insuranceOffered: false,
          insuranceResolved: false,
          handsThisTurn: s.handsThisTurn + 1,
          message: null,
        };
      }

      return {
        ...s,
        deck,
        players,
        dealerHand,
        playerHands: [hand],
        activeHandIndex: 0,
        turnPhase: 'playing',
        insuranceBet: null,
        insuranceOffered: false,
        insuranceResolved: true,
        handsThisTurn: s.handsThisTurn + 1,
        message: null,
      };
    }

    case 'TAKE_INSURANCE': {
      const player = currentPlayer(state);
      const maxInsurance = Math.floor(state.currentBet / 2);
      const insuranceAmt = Math.min(maxInsurance, player.chips);
      const players = [...state.players];
      players[state.currentPlayerIndex] = { ...player, chips: player.chips - insuranceAmt };

      const dealerBJ = isBlackjack(state.dealerHand.map(c => ({ ...c, faceUp: true })));
      const playerBJ = isBlackjack(state.playerHands[0].cards);

      if (dealerBJ) {
        const revealedDealer = state.dealerHand.map(c => ({ ...c, faceUp: true }));
        const insurancePayout = insuranceAmt * 3; // original + 2:1
        players[state.currentPlayerIndex] = {
          ...players[state.currentPlayerIndex],
          chips: players[state.currentPlayerIndex].chips + insurancePayout,
        };
        const hand = { ...state.playerHands[0], resolved: true };
        if (playerBJ) {
          hand.result = 'push';
          hand.payout = hand.bet;
        } else {
          hand.result = 'loss';
          hand.payout = 0;
        }
        return {
          ...state,
          players: creditPayout(players, state.currentPlayerIndex, hand.payout),
          dealerHand: revealedDealer,
          playerHands: [hand],
          insuranceBet: insuranceAmt,
          insuranceOffered: false,
          insuranceResolved: true,
          turnPhase: 'result',
          message: `DEALER BLACKJACK — Insurance pays $${insurancePayout - insuranceAmt}`,
        };
      }

      // Dealer doesn't have BJ — insurance lost
      if (playerBJ) {
        return {
          ...state,
          players,
          insuranceBet: insuranceAmt,
          insuranceOffered: false,
          insuranceResolved: true,
          turnPhase: 'dealerTurn',
          message: null,
        };
      }

      return {
        ...state,
        players,
        insuranceBet: insuranceAmt,
        insuranceOffered: false,
        insuranceResolved: true,
        message: null,
      };
    }

    case 'DECLINE_INSURANCE': {
      const dealerBJ = isBlackjack(state.dealerHand.map(c => ({ ...c, faceUp: true })));
      const playerBJ = isBlackjack(state.playerHands[0].cards);

      if (dealerBJ) {
        const revealedDealer = state.dealerHand.map(c => ({ ...c, faceUp: true }));
        const hand = { ...state.playerHands[0], resolved: true };
        if (playerBJ) {
          hand.result = 'push';
          hand.payout = hand.bet;
        } else {
          hand.result = 'loss';
          hand.payout = 0;
        }
        return {
          ...state,
          players: creditPayout(state.players, state.currentPlayerIndex, hand.payout),
          dealerHand: revealedDealer,
          playerHands: [hand],
          insuranceOffered: false,
          insuranceResolved: true,
          turnPhase: 'result',
          message: hand.result === 'push' ? 'PUSH' : 'DEALER BLACKJACK',
        };
      }

      if (playerBJ) {
        return {
          ...state,
          insuranceOffered: false,
          insuranceResolved: true,
          turnPhase: 'dealerTurn',
        };
      }

      return {
        ...state,
        insuranceOffered: false,
        insuranceResolved: true,
      };
    }

    case 'HIT': {
      const { card, deck } = dealCard(state.deck);
      const hands = [...state.playerHands];
      const hand = { ...hands[state.activeHandIndex] };
      hand.cards = [...hand.cards, card];
      hands[state.activeHandIndex] = hand;

      if (isBusted(hand.cards)) {
        hand.resolved = true;
        hand.result = 'loss';
        hand.payout = 0;
        const nextUnresolved = hands.findIndex((h, i) => i > state.activeHandIndex && !h.resolved);
        if (nextUnresolved >= 0) {
          return { ...state, deck, playerHands: hands, activeHandIndex: nextUnresolved };
        }
        const allBusted = hands.every(h => h.resolved);
        if (allBusted) {
          return { ...state, deck, playerHands: hands, turnPhase: 'result', message: 'BUST!' };
        }
        return { ...state, deck, playerHands: hands, turnPhase: 'dealerTurn' };
      }

      // Auto-stand on 21
      if (fullHandValue(hand.cards).total === 21) {
        const nextUnresolved = hands.findIndex((h, i) => i > state.activeHandIndex && !h.resolved);
        if (nextUnresolved >= 0) {
          return { ...state, deck, playerHands: hands, activeHandIndex: nextUnresolved };
        }
        return { ...state, deck, playerHands: hands, turnPhase: 'dealerTurn' };
      }

      return { ...state, deck, playerHands: hands };
    }

    case 'STAND': {
      const hands = [...state.playerHands];
      const nextUnresolved = hands.findIndex((h, i) => i > state.activeHandIndex && !h.resolved);
      if (nextUnresolved >= 0) {
        return { ...state, playerHands: hands, activeHandIndex: nextUnresolved };
      }
      return { ...state, turnPhase: 'dealerTurn' };
    }

    case 'DOUBLE_DOWN': {
      const player = currentPlayer(state);
      const hand = { ...state.playerHands[state.activeHandIndex] };
      const additionalBet = Math.min(hand.bet, player.chips);
      const { card, deck } = dealCard(state.deck);
      hand.cards = [...hand.cards, card];
      hand.bet += additionalBet;
      hand.doubled = true;

      const players = [...state.players];
      players[state.currentPlayerIndex] = { ...player, chips: player.chips - additionalBet };

      const hands = [...state.playerHands];
      hands[state.activeHandIndex] = hand;

      if (isBusted(hand.cards)) {
        hand.resolved = true;
        hand.result = 'loss';
        hand.payout = 0;
        const nextUnresolved = hands.findIndex((h, i) => i > state.activeHandIndex && !h.resolved);
        if (nextUnresolved >= 0) {
          return { ...state, deck, players, playerHands: hands, activeHandIndex: nextUnresolved };
        }
        const allBusted = hands.every(h => h.resolved);
        if (allBusted) {
          return { ...state, deck, players, playerHands: hands, turnPhase: 'result', message: 'BUST!' };
        }
        return { ...state, deck, players, playerHands: hands, turnPhase: 'dealerTurn' };
      }

      // After double, auto-stand
      const nextUnresolved = hands.findIndex((h, i) => i > state.activeHandIndex && !h.resolved);
      if (nextUnresolved >= 0) {
        return { ...state, deck, players, playerHands: hands, activeHandIndex: nextUnresolved };
      }
      return { ...state, deck, players, playerHands: hands, turnPhase: 'dealerTurn' };
    }

    case 'SPLIT': {
      const player = currentPlayer(state);
      const hand = state.playerHands[state.activeHandIndex];
      const splitBet = Math.min(hand.bet, player.chips);
      const isAces = hand.cards[0].rank === 'A';

      const players = [...state.players];
      players[state.currentPlayerIndex] = { ...player, chips: player.chips - splitBet };

      let { deck } = state;

      // Create two new hands
      const hand1: Hand = {
        cards: [hand.cards[0]],
        bet: hand.bet,
        doubled: false,
        resolved: false,
        result: null,
        payout: 0,
        fromSplit: true,
        splitFromAces: isAces,
      };
      const hand2: Hand = {
        cards: [hand.cards[1]],
        bet: splitBet,
        doubled: false,
        resolved: false,
        result: null,
        payout: 0,
        fromSplit: true,
        splitFromAces: isAces,
      };

      // Deal one card to each
      let c = dealCard(deck); hand1.cards.push(c.card); deck = c.deck;
      c = dealCard(deck); hand2.cards.push(c.card); deck = c.deck;

      const hands = [...state.playerHands];
      hands.splice(state.activeHandIndex, 1, hand1, hand2);

      // If split aces, only one card each — auto-resolve unless they can re-split
      if (isAces) {
        let activeIdx = state.activeHandIndex;
        // Check if any ace hand can re-split
        for (let i = state.activeHandIndex; i < state.activeHandIndex + 2; i++) {
          const h = hands[i];
          if (canSplit(h.cards) && hands.length < 4 && players[state.currentPlayerIndex].chips >= h.bet) {
            // Can re-split, let player decide
            activeIdx = i;
            return { ...state, deck, players, playerHands: hands, activeHandIndex: activeIdx };
          }
        }
        // Can't re-split — both hands are done (aces get only one card)
        // Move to dealer turn
        const nextUnresolved = hands.findIndex((h, i) => i >= state.activeHandIndex && !h.resolved && !h.splitFromAces);
        if (nextUnresolved >= 0) {
          return { ...state, deck, players, playerHands: hands, activeHandIndex: nextUnresolved };
        }
        return { ...state, deck, players, playerHands: hands, turnPhase: 'dealerTurn' };
      }

      return { ...state, deck, players, playerHands: hands, activeHandIndex: state.activeHandIndex };
    }

    case 'DEALER_STEP': {
      // Reveal hole card first if not revealed
      let dealerHand = state.dealerHand.map(c => ({ ...c, faceUp: true }));

      // Check if all player hands are busted
      const allBusted = state.playerHands.every(h => h.resolved && h.result === 'loss');
      if (allBusted) {
        return { ...state, dealerHand, turnPhase: 'result', message: 'BUST!' };
      }

      // Check if player has blackjack and no splits
      const onlyHand = state.playerHands.length === 1 && !state.playerHands[0].fromSplit;
      const playerBJ = onlyHand && isBlackjack(state.playerHands[0].cards);

      if (!shouldDealerHit(dealerHand)) {
        // Dealer stands — resolve
        return resolveHands({ ...state, dealerHand });
      }

      // Dealer hits
      const { card, deck } = dealCard(state.deck);
      dealerHand = [...dealerHand, card];

      if (isBusted(dealerHand)) {
        return resolveHands({ ...state, deck, dealerHand });
      }

      if (!shouldDealerHit(dealerHand)) {
        return resolveHands({ ...state, deck, dealerHand });
      }

      return { ...state, deck, dealerHand, turnPhase: 'dealerTurn' };
    }

    case 'RESOLVE_HANDS': {
      return resolveHands(state);
    }

    case 'NEXT_HAND': {
      const player = currentPlayer(state);
      if (player.chips < MIN_BET) {
        // Eliminated
        const players = [...state.players];
        players[state.currentPlayerIndex] = { ...player, status: 'eliminated', finalChips: 0 };
        return {
          ...state,
          players,
          turnPhase: 'transition',
          message: `${player.name} is eliminated!`,
        };
      }
      return {
        ...state,
        turnPhase: 'betting',
        currentBet: MIN_BET,
        playerHands: [],
        dealerHand: [],
        activeHandIndex: 0,
        insuranceBet: null,
        insuranceOffered: false,
        insuranceResolved: false,
        message: null,
      };
    }

    case 'CASH_OUT': {
      const player = currentPlayer(state);
      const players = [...state.players];
      players[state.currentPlayerIndex] = { ...player, status: 'done', finalChips: player.chips };
      return { ...state, players, turnPhase: 'transition' };
    }

    case 'NEXT_PLAYER': {
      const player = currentPlayer(state);
      const players = [...state.players];
      if (player.status === 'playing') {
        players[state.currentPlayerIndex] = {
          ...player,
          status: player.chips > 0 ? 'done' : 'eliminated',
          finalChips: player.chips,
        };
      }

      const nextIdx = state.currentPlayerIndex + 1;
      if (nextIdx >= players.length) {
        return { ...state, players, phase: 'leaderboard', turnPhase: 'transition' };
      }
      players[nextIdx] = { ...players[nextIdx], status: 'playing' };
      return {
        ...state,
        players,
        currentPlayerIndex: nextIdx,
        turnPhase: 'transition',
        handsThisTurn: 0,
        playerHands: [],
        dealerHand: [],
        message: null,
      };
    }

    case 'FINISH_GAME': {
      return { ...state, phase: 'leaderboard' };
    }

    case 'NEW_GAME': {
      return initialState();
    }

    case 'SET_MESSAGE': {
      return { ...state, message: action.message };
    }

    default:
      return state;
  }
}

function currentPlayer(state: GameState): Player {
  return state.players[state.currentPlayerIndex];
}

// A hand that ends on the dealer's blackjack peek goes straight to the result
// and never reaches resolveHands, so its payout (the bet on a push) is credited here.
function creditPayout(players: Player[], index: number, payout: number): Player[] {
  const credited = [...players];
  credited[index] = { ...credited[index], chips: credited[index].chips + payout };
  return credited;
}

function resolveHands(state: GameState): GameState {
  const dealerHand = state.dealerHand.map(c => ({ ...c, faceUp: true }));
  const dealerVal = fullHandValue(dealerHand).total;
  const dealerBusted = dealerVal > 21;
  const dealerBJ = isBlackjack(dealerHand);

  const hands = state.playerHands.map(h => {
    if (h.resolved) return h;
    const resolved = { ...h, resolved: true };
    const playerVal = fullHandValue(h.cards).total;
    const playerBJ = !h.fromSplit && isBlackjack(h.cards);

    if (playerBJ && !dealerBJ) {
      resolved.result = 'blackjack';
      resolved.payout = Math.floor(h.bet * 2.5); // original bet + 3:2
    } else if (playerBJ && dealerBJ) {
      resolved.result = 'push';
      resolved.payout = h.bet;
    } else if (dealerBJ) {
      resolved.result = 'loss';
      resolved.payout = 0;
    } else if (dealerBusted) {
      resolved.result = 'win';
      resolved.payout = h.bet * 2;
    } else if (playerVal > dealerVal) {
      resolved.result = 'win';
      resolved.payout = h.bet * 2;
    } else if (playerVal === dealerVal) {
      resolved.result = 'push';
      resolved.payout = h.bet;
    } else {
      resolved.result = 'loss';
      resolved.payout = 0;
    }
    return resolved;
  });

  const totalPayout = hands.reduce((sum, h) => sum + h.payout, 0);
  const player = currentPlayer(state);
  const players = [...state.players];
  players[state.currentPlayerIndex] = { ...player, chips: player.chips + totalPayout, handsPlayed: state.handsThisTurn };

  // Build message
  const results = hands.map(h => {
    switch (h.result) {
      case 'blackjack': return 'BLACKJACK!';
      case 'win': return 'YOU WIN!';
      case 'push': return 'PUSH';
      case 'loss': return h.cards.length > 0 && fullHandValue(h.cards).total > 21 ? 'BUST!' : 'DEALER WINS';
      default: return '';
    }
  });
  const msg = hands.length > 1 ? results.join(' | ') : results[0];

  return {
    ...state,
    dealerHand,
    playerHands: hands,
    players,
    turnPhase: 'result',
    message: msg,
  };
}
