import { test, expect, describe } from "bun:test";
import { gameReducer, initialState } from "../src/gameReducer";
import type { Card, GameAction, GameState, Rank } from "../src/types";

// Run with: bun test

const STARTING_CHIPS = 500;
const BET = 100;

function card(rank: Rank): Card {
  return { rank, suit: "spades", faceUp: true };
}

// Stack the shoe so the next cards come out in the order listed. dealCard()
// pops from the end of the array, and a cut index of 312 keeps DEAL from
// reshuffling the stacked cards away.
function stackDeck(state: GameState, ranks: Rank[]): GameState {
  return { ...state, deck: ranks.map(card).reverse(), deckCutIndex: 312 };
}

function dispatch(state: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, state);
}

// Player 1 bets $100 from a fresh $500 stack and the hand is dealt from the
// stacked cards: player, dealer (face up), player, dealer (hole card).
function deal(ranks: Rank[]): GameState {
  const s = dispatch(
    initialState(),
    { type: "SET_PLAYERS", players: ["P1", "P2"] },
    { type: "START_GAME" },
    { type: "READY" },
    { type: "PLACE_BET", amount: BET },
  );
  expect(s.players[0].chips).toBe(STARTING_CHIPS);
  return gameReducer(stackDeck(s, ranks), { type: "DEAL" });
}

// The app steps the dealer on a timer while the phase is dealerTurn.
function playDealer(state: GameState): GameState {
  let s = state;
  for (let i = 0; i < 10 && s.turnPhase === "dealerTurn"; i++) {
    s = gameReducer(s, { type: "DEALER_STEP" });
  }
  return s;
}

function chips(state: GameState): number {
  return state.players[0].chips;
}

function expectPush(state: GameState): void {
  expect(state.turnPhase).toBe("result");
  expect(state.playerHands[0].result).toBe("push");
  expect(state.playerHands[0].payout).toBe(BET);
}

describe("blackjack against a dealer blackjack is a push that returns the bet", () => {
  test("dealer shows a ten", () => {
    const s = deal(["A", "K", "K", "A"]);

    expectPush(s);
    expect(chips(s)).toBe(STARTING_CHIPS);
    // Nothing is credited a second time on the way to the next hand.
    expect(chips(gameReducer(s, { type: "NEXT_HAND" }))).toBe(STARTING_CHIPS);
  });

  test("dealer shows an ace and insurance is declined", () => {
    const dealt = deal(["A", "A", "K", "K"]);
    expect(dealt.insuranceOffered).toBe(true);
    expect(chips(dealt)).toBe(STARTING_CHIPS - BET);

    const s = gameReducer(dealt, { type: "DECLINE_INSURANCE" });

    expectPush(s);
    expect(chips(s)).toBe(STARTING_CHIPS);
    expect(chips(gameReducer(s, { type: "NEXT_HAND" }))).toBe(STARTING_CHIPS);
  });

  test("dealer shows an ace and insurance is taken (even money)", () => {
    const dealt = deal(["A", "A", "K", "K"]);
    expect(dealt.insuranceOffered).toBe(true);

    const s = gameReducer(dealt, { type: "TAKE_INSURANCE" });

    expectPush(s);
    expect(s.insuranceBet).toBe(BET / 2);
    // The bet comes back and the $50 insurance pays 2:1, so the hand nets +$100.
    expect(chips(s)).toBe(STARTING_CHIPS + BET);
    expect(chips(gameReducer(s, { type: "NEXT_HAND" }))).toBe(STARTING_CHIPS + BET);
  });
});

// These hold before and after the push fix. They are here to catch a refund
// leaking onto a losing hand, or a payout being credited twice.
describe("payouts around the push fix stay as they were", () => {
  test("a dealer blackjack still takes the bet from a hand without blackjack", () => {
    const tenUp = deal(["10", "K", "9", "A"]);
    expect(tenUp.turnPhase).toBe("result");
    expect(tenUp.playerHands[0].result).toBe("loss");
    expect(chips(tenUp)).toBe(STARTING_CHIPS - BET);

    const declined = gameReducer(deal(["10", "A", "9", "K"]), { type: "DECLINE_INSURANCE" });
    expect(declined.playerHands[0].result).toBe("loss");
    expect(chips(declined)).toBe(STARTING_CHIPS - BET);

    // Insured: the $100 bet is lost and the $50 insurance wins $100.
    const insured = gameReducer(deal(["10", "A", "9", "K"]), { type: "TAKE_INSURANCE" });
    expect(insured.playerHands[0].result).toBe("loss");
    expect(chips(insured)).toBe(STARTING_CHIPS);
  });

  test("hands settled after the dealer's turn are paid once", () => {
    // Ordinary push: 20 against 20.
    const push = playDealer(gameReducer(deal(["10", "10", "K", "Q"]), { type: "STAND" }));
    expect(push.turnPhase).toBe("result");
    expect(push.playerHands[0].result).toBe("push");
    expect(chips(push)).toBe(STARTING_CHIPS);

    // Blackjack against a dealer 18 pays 3:2.
    const blackjack = playDealer(deal(["A", "10", "K", "8"]));
    expect(blackjack.turnPhase).toBe("result");
    expect(blackjack.playerHands[0].result).toBe("blackjack");
    expect(chips(blackjack)).toBe(STARTING_CHIPS + 150);

    // Blackjack with insurance declined, dealer has no blackjack under the ace.
    const aceUp = playDealer(gameReducer(deal(["A", "A", "K", "7"]), { type: "DECLINE_INSURANCE" }));
    expect(aceUp.turnPhase).toBe("result");
    expect(aceUp.playerHands[0].result).toBe("blackjack");
    expect(chips(aceUp)).toBe(STARTING_CHIPS + 150);
  });
});
