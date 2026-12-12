import { test, expect, describe } from "bun:test";
import { gameReducer, initialState } from "../src/gameReducer";
import type { Card, GameAction, GameState, Rank } from "../src/types";

// Run with: bun test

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

function startGame(names: string[]): GameState {
  return dispatch(initialState(), { type: "SET_PLAYERS", players: names }, { type: "START_GAME" });
}

// One hand from the betting screen to the result screen. Cards are dealt
// player, dealer, player, dealer; the player stands on the first two cards.
function playHand(state: GameState, bet: number, ranks: Rank[]): GameState {
  let s = dispatch(stackDeck(state, ranks), { type: "PLACE_BET", amount: bet }, { type: "DEAL" }, { type: "STAND" });
  // The app steps the dealer on a timer while the phase is dealerTurn.
  for (let i = 0; i < 10 && s.turnPhase === "dealerTurn"; i++) {
    s = gameReducer(s, { type: "DEALER_STEP" });
  }
  expect(s.turnPhase).toBe("result");
  return s;
}

const WIN: Rank[] = ["10", "10", "10", "8"]; // player 20, dealer 18
const LOSS: Rank[] = ["10", "10", "8", "9"]; // player 18, dealer 19

// What the Continue button on the result screen dispatches (ResultView in
// src/App.tsx): on to the next hand while the player has hands and chips left...
function continueToNextHand(state: GameState): GameState {
  return dispatch(state, { type: "SET_MESSAGE", message: null }, { type: "NEXT_HAND" });
}

// ...and CASH_OUT alone once the turn is over (three hands played, or not
// enough chips left for the minimum bet).
function endTurn(state: GameState): GameState {
  return gameReducer(state, { type: "CASH_OUT" });
}

// A whole turn: Ready, three winning $25 hands, then the end of the turn.
function playThreeHandTurn(state: GameState): GameState {
  let s = gameReducer(state, { type: "READY" });
  s = continueToNextHand(playHand(s, 25, WIN));
  s = continueToNextHand(playHand(s, 25, WIN));
  return endTurn(playHand(s, 25, WIN));
}

describe("passing the turn", () => {
  test("after player 1's three hands the turn moves on to player 2", () => {
    let s = playThreeHandTurn(startGame(["P1", "P2"]));

    expect(s.phase).toBe("playing");
    expect(s.currentPlayerIndex).toBe(1);
    expect(s.turnPhase).toBe("transition");
    expect(s.handsThisTurn).toBe(0);
    expect(s.players[0].status).toBe("done");
    expect(s.players[0].finalChips).toBe(575);
    expect(s.players[1].status).toBe("playing");

    // Ready now starts player 2's turn: the next bet comes out of player 2's chips.
    s = dispatch(stackDeck(s, WIN), { type: "READY" }, { type: "PLACE_BET", amount: 25 }, { type: "DEAL" });
    expect(s.turnPhase).toBe("playing");
    expect(s.handsThisTurn).toBe(1);
    expect(s.players[1].chips).toBe(475);
    expect(s.players[0].chips).toBe(575);
  });

  test("a player who runs out of chips hands the turn on as well", () => {
    let s = gameReducer(startGame(["P1", "P2"]), { type: "READY" });
    s = playHand(s, 500, LOSS);
    expect(s.players[0].chips).toBe(0);

    s = endTurn(s);

    expect(s.phase).toBe("playing");
    expect(s.currentPlayerIndex).toBe(1);
    expect(s.turnPhase).toBe("transition");
    expect(s.players[0].finalChips).toBe(0);
    expect(s.players[0].status).not.toBe("playing");
    expect(s.players[1].status).toBe("playing");
  });

  test("after the last player the game reaches the leaderboard", () => {
    let s = startGame(["P1", "P2", "P3"]);
    const turnOrder: number[] = [];

    for (let turn = 0; turn < 3; turn++) {
      turnOrder.push(s.currentPlayerIndex);
      s = playThreeHandTurn(s);
    }

    expect(s.phase).toBe("leaderboard");
    expect(turnOrder).toEqual([0, 1, 2]);
    expect(s.players.map(p => p.status)).toEqual(["done", "done", "done"]);
    expect(s.players.map(p => p.finalChips)).toEqual([575, 575, 575]);
  });
});
