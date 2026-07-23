import { useReducer, useCallback, useEffect, useState } from 'react';
import { gameReducer, initialState } from './gameReducer';
import { GameState, TurnPhase } from './types';
import { suitSymbol, isRed, fullHandValue, isBlackjack, canSplit, handValue } from './deck';
import type { Card, Hand, Player } from './types';

const MIN_BET = 25;
const MAX_HANDS = 3;
const CHIP_DENOMS = [25, 50, 100, 250, 500] as const;

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, initialState);

  if (state.phase === 'setup') {
    return <SetupScreen state={state} dispatch={dispatch} />;
  }
  if (state.phase === 'leaderboard') {
    return <LeaderboardScreen state={state} dispatch={dispatch} />;
  }
  return <GameScreen state={state} dispatch={dispatch} />;
}

// ── Setup Screen ──
function SetupScreen({ state, dispatch }: { state: GameState; dispatch: React.Dispatch<any> }) {
  const [names, setNames] = useState<string[]>(['', '']);

  const addPlayer = () => {
    if (names.length < 12) setNames([...names, '']);
  };

  const removePlayer = (idx: number) => {
    if (names.length > 2) setNames(names.filter((_, i) => i !== idx));
  };

  const updateName = (idx: number, val: string) => {
    const updated = [...names];
    updated[idx] = val;
    setNames(updated);
  };

  const canStart = names.filter(n => n.trim()).length >= 2;

  const startGame = () => {
    const validNames = names.filter(n => n.trim()).map(n => n.trim());
    dispatch({ type: 'SET_PLAYERS', players: validNames });
    dispatch({ type: 'START_GAME' });
  };

  return (
    <div className="felt-bg setup-screen">
      <h1 className="setup-title">♠ Blackjack Room ♠</h1>
      <p className="setup-subtitle">Scam Center Draft Position — July 29, 2026</p>

      <div className="player-inputs">
        {names.map((name, i) => (
          <div key={i} className="player-input-row">
            <span className="player-number">{i + 1}.</span>
            <input
              type="text"
              value={name}
              onChange={e => updateName(i, e.target.value)}
              placeholder={`Player ${i + 1}`}
              maxLength={20}
              onKeyDown={e => { if (e.key === 'Enter' && canStart) startGame(); }}
            />
            {names.length > 2 && (
              <button className="remove-btn" onClick={() => removePlayer(i)}>✕</button>
            )}
          </div>
        ))}
      </div>

      <div className="setup-actions">
        {names.length < 12 && (
          <button className="btn btn-secondary" onClick={addPlayer}>+ Add Player</button>
        )}
        <button className="btn btn-primary btn-large" onClick={startGame} disabled={!canStart}>
          Start Game
        </button>
      </div>
    </div>
  );
}

// ── Game Screen ──
function GameScreen({ state, dispatch }: { state: GameState; dispatch: React.Dispatch<any> }) {
  const player = state.players[state.currentPlayerIndex];

  // Auto-advance dealer turn
  useEffect(() => {
    if (state.turnPhase === 'dealerTurn') {
      const timer = setTimeout(() => dispatch({ type: 'DEALER_STEP' }), 600);
      return () => clearTimeout(timer);
    }
  }, [state.turnPhase, state.dealerHand.length, dispatch]);

  return (
    <div className="felt-bg game-layout">
      <div className="game-main">
        <div className="game-header">
          <div className="player-info">
            <span className="player-name">{player.name}</span>
            <span className="chip-count"><span className="dollar">$</span>{player.chips.toLocaleString()}</span>
            {state.turnPhase !== 'transition' && (
              <span className="hand-info">Hand {state.handsThisTurn} of {MAX_HANDS}</span>
            )}
          </div>
          <span className="game-progress">Player {state.currentPlayerIndex + 1} of {state.players.length}</span>
        </div>

        {state.turnPhase === 'transition' && (
          <TransitionView state={state} dispatch={dispatch} />
        )}
        {state.turnPhase === 'betting' && (
          <BettingView state={state} dispatch={dispatch} player={player} />
        )}
        {(state.turnPhase === 'playing' || state.turnPhase === 'dealerTurn') && (
          <PlayingView state={state} dispatch={dispatch} player={player} />
        )}
        {state.turnPhase === 'result' && (
          <ResultView state={state} dispatch={dispatch} player={player} />
        )}
        {state.turnPhase === 'between' && (
          <BetweenView state={state} dispatch={dispatch} player={player} />
        )}
      </div>

      <Sidebar state={state} />
    </div>
  );
}

// ── Transition View ──
function TransitionView({ state, dispatch }: { state: GameState; dispatch: React.Dispatch<any> }) {
  const player = state.players[state.currentPlayerIndex];
  const prevIdx = state.currentPlayerIndex - 1;
  const prevPlayer = prevIdx >= 0 ? state.players[prevIdx] : null;

  return (
    <div className="transition-screen">
      {prevPlayer && (
        <div className="transition-prev">
          {prevPlayer.name}: <strong>${prevPlayer.finalChips?.toLocaleString() ?? prevPlayer.chips.toLocaleString()}</strong>
          {prevPlayer.status === 'eliminated' && ' — Eliminated'}
        </div>
      )}
      <div className="transition-next">Next Up: {player.name}</div>
      <div className="transition-order">Player {state.currentPlayerIndex + 1} of {state.players.length}</div>
      <button className="btn btn-primary btn-large" onClick={() => dispatch({ type: 'READY' })}>
        Ready
      </button>
    </div>
  );
}

// ── Betting View ──
function BettingView({ state, dispatch, player }: { state: GameState; dispatch: React.Dispatch<any>; player: Player }) {
  const [bet, setBet] = useState(MIN_BET);

  const addChip = (val: number) => {
    const newBet = Math.min(bet + val, player.chips);
    setBet(newBet);
  };

  const setQuick = (type: 'min' | 'half' | 'all') => {
    if (type === 'min') setBet(MIN_BET);
    else if (type === 'half') setBet(Math.max(MIN_BET, Math.floor(player.chips / 2 / 25) * 25));
    else setBet(player.chips);
  };

  const deal = () => {
    dispatch({ type: 'PLACE_BET', amount: bet });
    dispatch({ type: 'DEAL' });
  };

  return (
    <div className="betting-screen">
      <div style={{ fontSize: '1.2rem', color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: 2 }}>
        Place Your Bet
      </div>
      <div className="current-bet-display">${bet.toLocaleString()}</div>

      <div className="chip-tray">
        {CHIP_DENOMS.map(d => (
          <button
            key={d}
            className={`chip chip-${d}`}
            onClick={() => addChip(d)}
            disabled={bet + d > player.chips && bet < player.chips}
          >
            ${d}
          </button>
        ))}
      </div>

      <div className="quick-bets">
        <button className="btn btn-secondary" onClick={() => setQuick('min')}>Min ($25)</button>
        <button className="btn btn-secondary" onClick={() => setQuick('half')}>Half</button>
        <button className="btn btn-secondary" onClick={() => setQuick('all')}>All In</button>
        <button className="btn btn-secondary" onClick={() => setBet(MIN_BET)}>Clear</button>
      </div>

      <button className="btn btn-primary btn-large" onClick={deal} disabled={bet < MIN_BET}>
        Deal
      </button>
    </div>
  );
}

// ── Playing View ──
function PlayingView({ state, dispatch, player }: { state: GameState; dispatch: React.Dispatch<any>; player: Player }) {
  const activeHand = state.playerHands[state.activeHandIndex];
  const dealerVal = handValue(state.dealerHand);
  const allFaceUp = state.dealerHand.every(c => c.faceUp);

  const showInsurance = state.insuranceOffered && !state.insuranceResolved;
  const canHit = state.turnPhase === 'playing' && activeHand && !activeHand.resolved &&
    !showInsurance && !(activeHand.splitFromAces && activeHand.cards.length >= 2);
  const canStand = canHit;
  const canDouble = canHit && activeHand.cards.length === 2 && !activeHand.splitFromAces && player.chips >= activeHand.bet;
  const canSplitHand = canHit && activeHand.cards.length === 2 && canSplit(activeHand.cards) &&
    state.playerHands.length < 4 && player.chips >= activeHand.bet;

  return (
    <div className="table-area">
      {/* Dealer */}
      <div className="dealer-area">
        <div className="hand-label">Dealer</div>
        <div className="cards-row">
          {state.dealerHand.map((card, i) => (
            <CardView key={i} card={card} />
          ))}
        </div>
        {allFaceUp && state.dealerHand.length > 0 && (
          <div className={`hand-value${fullHandValue(state.dealerHand).total > 21 ? ' bust' : ''}`}>
            {fullHandValue(state.dealerHand).total}
          </div>
        )}
        {!allFaceUp && state.dealerHand.length > 0 && (
          <div className="hand-value">
            {dealerVal.total}
          </div>
        )}
      </div>

      {/* Player Hands */}
      <div className="player-hands-area">
        {state.playerHands.map((hand, i) => {
          const val = fullHandValue(hand.cards);
          const isBJ = !hand.fromSplit && isBlackjack(hand.cards);
          return (
            <div key={i} className={`split-hand${i === state.activeHandIndex ? ' active-hand' : ''}`}>
              {state.playerHands.length > 1 && <div className="bet-badge">Bet: ${hand.bet}</div>}
              <div className="cards-row">
                {hand.cards.map((card, j) => (
                  <CardView key={j} card={card} />
                ))}
              </div>
              <div className={`hand-value${val.total > 21 ? ' bust' : ''}${isBJ ? ' blackjack' : ''}`}>
                {isBJ ? 'BJ!' : val.soft ? `Soft ${val.total}` : val.total}
              </div>
            </div>
          );
        })}
      </div>

      {/* Actions */}
      {state.turnPhase === 'playing' && !showInsurance && activeHand && !activeHand.resolved && (
        <div className="actions-bar">
          <button className="btn btn-primary btn-action" onClick={() => dispatch({ type: 'HIT' })} disabled={!canHit}>
            Hit
          </button>
          <button className="btn btn-primary btn-action" onClick={() => dispatch({ type: 'STAND' })} disabled={!canStand}>
            Stand
          </button>
          {canDouble && (
            <button className="btn btn-secondary btn-action" onClick={() => dispatch({ type: 'DOUBLE_DOWN' })}>
              Double
            </button>
          )}
          {canSplitHand && (
            <button className="btn btn-secondary btn-action" onClick={() => dispatch({ type: 'SPLIT' })}>
              Split
            </button>
          )}
        </div>
      )}

      {/* Split aces auto-stand */}
      {state.turnPhase === 'playing' && activeHand && activeHand.splitFromAces && activeHand.cards.length >= 2 &&
        !canSplitHand && !showInsurance && (
        <div className="actions-bar">
          <button className="btn btn-primary btn-action" onClick={() => dispatch({ type: 'STAND' })}>
            Continue
          </button>
        </div>
      )}

      {state.turnPhase === 'dealerTurn' && (
        <div style={{ textAlign: 'center', fontSize: '1.2rem', color: 'rgba(255,255,255,0.7)', padding: '1rem' }}>
          Dealer is playing...
        </div>
      )}

      {/* Insurance Modal */}
      {showInsurance && (
        <div className="insurance-overlay">
          <div className="insurance-modal">
            <h2>Insurance?</h2>
            <p>Dealer shows an Ace. Insurance costs <strong>${Math.min(Math.floor(state.currentBet / 2), player.chips)}</strong> and pays 2:1 if dealer has Blackjack.</p>
            <div className="actions-bar">
              <button className="btn btn-primary" onClick={() => dispatch({ type: 'TAKE_INSURANCE' })}>
                Yes (${Math.min(Math.floor(state.currentBet / 2), player.chips)})
              </button>
              <button className="btn btn-secondary" onClick={() => dispatch({ type: 'DECLINE_INSURANCE' })}>
                No Thanks
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Card Component ──
function CardView({ card }: { card: Card }) {
  if (!card.faceUp) {
    return (
      <div className="card">
        <div className="card-back">
          <div className="card-back-pattern" />
        </div>
      </div>
    );
  }

  const colorClass = isRed(card.suit) ? 'card-red' : 'card-black';
  const sym = suitSymbol(card.suit);

  return (
    <div className="card">
      <div className={`card-inner ${colorClass}`}>
        <div className="card-face">
          <div className="card-corner">
            <span className="card-rank">{card.rank}</span>
            <span className="card-suit-small">{sym}</span>
          </div>
          <span className="card-center-suit">{sym}</span>
          <div className="card-corner card-corner-bottom">
            <span className="card-rank">{card.rank}</span>
            <span className="card-suit-small">{sym}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Result View ──
function ResultView({ state, dispatch, player }: { state: GameState; dispatch: React.Dispatch<any>; player: Player }) {
  const totalBet = state.playerHands.reduce((s, h) => s + h.bet, 0) + (state.insuranceBet ?? 0);
  const totalPayout = state.playerHands.reduce((s, h) => s + h.payout, 0);
  const net = totalPayout - totalBet + (state.insuranceBet ? 0 : 0);

  // Compute net including insurance
  const chipsBeforeHand = player.chips - totalPayout;
  const netChange = player.chips - (chipsBeforeHand + totalBet);

  const resultClass = () => {
    if (state.message?.includes('BLACKJACK') && !state.message?.includes('DEALER')) return 'blackjack';
    if (state.message?.includes('WIN')) return 'win';
    if (state.message?.includes('PUSH')) return 'push';
    return 'loss';
  };

  const continueGame = () => {
    // Check if player should continue
    const handsLeft = MAX_HANDS - state.handsThisTurn;
    if (player.chips < MIN_BET || handsLeft <= 0) {
      // Auto-advance
      if (player.chips < MIN_BET) {
        const players = [...state.players];
        players[state.currentPlayerIndex] = { ...player, status: 'eliminated', finalChips: 0 };
        dispatch({ type: 'CASH_OUT' });
      } else {
        dispatch({ type: 'CASH_OUT' });
      }
    } else {
      dispatch({ type: 'SET_MESSAGE', message: null });
      // Go to between-hands
      dispatch({ type: 'NEXT_HAND' });
    }
  };

  // Show multi-hand results
  const allFaceUp = state.dealerHand.every(c => c.faceUp);
  const dealerTotal = allFaceUp ? fullHandValue(state.dealerHand).total : null;

  return (
    <>
      {/* Show the table behind */}
      <div className="table-area">
        <div className="dealer-area">
          <div className="hand-label">Dealer</div>
          <div className="cards-row">
            {state.dealerHand.map((card, i) => (
              <CardView key={i} card={{ ...card, faceUp: true }} />
            ))}
          </div>
          {dealerTotal !== null && (
            <div className={`hand-value${dealerTotal > 21 ? ' bust' : ''}`}>{dealerTotal}</div>
          )}
        </div>
        <div className="player-hands-area">
          {state.playerHands.map((hand, i) => {
            const val = fullHandValue(hand.cards);
            return (
              <div key={i} className="split-hand active-hand">
                {state.playerHands.length > 1 && (
                  <div className="bet-badge">
                    {hand.result === 'win' || hand.result === 'blackjack' ? '✓ ' : hand.result === 'push' ? '= ' : '✗ '}
                    ${hand.bet}
                  </div>
                )}
                <div className="cards-row">
                  {hand.cards.map((card, j) => <CardView key={j} card={card} />)}
                </div>
                <div className={`hand-value${val.total > 21 ? ' bust' : ''}`}>{val.total}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Result overlay */}
      <div className="result-overlay" onClick={continueGame}>
        <div className="result-card" onClick={e => e.stopPropagation()}>
          <div className={`result-text ${resultClass()}`}>
            {state.message || 'Hand Complete'}
          </div>
          {state.playerHands.map((h, i) => {
            const p = h.payout - h.bet;
            if (state.playerHands.length > 1) {
              return (
                <div key={i} style={{ fontSize: '1rem', marginBottom: '0.25rem', color: p > 0 ? '#66bb6a' : p < 0 ? '#ef5350' : '#90caf9' }}>
                  Hand {i + 1}: {p >= 0 ? `+$${p}` : `-$${Math.abs(p)}`}
                </div>
              );
            }
            return null;
          })}
          {state.playerHands.length === 1 && (
            <div className={`result-payout ${totalPayout - totalBet > 0 ? 'positive' : totalPayout - totalBet < 0 ? 'negative' : 'neutral'}`}>
              {totalPayout - totalBet >= 0 ? `+$${totalPayout - totalBet}` : `-$${Math.abs(totalPayout - totalBet)}`}
            </div>
          )}
          <div className="result-chips">Chips: ${player.chips.toLocaleString()}</div>
          <button className="btn btn-primary" onClick={continueGame}>Continue</button>
        </div>
      </div>
    </>
  );
}

// ── Between Hands View ──
function BetweenView({ state, dispatch, player }: { state: GameState; dispatch: React.Dispatch<any>; player: Player }) {
  const handsLeft = MAX_HANDS - state.handsThisTurn;

  if (player.chips < MIN_BET) {
    return (
      <div className="between-screen">
        <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--loss-color)' }}>Eliminated!</div>
        <div className="between-chips">${player.chips.toLocaleString()}</div>
        <button className="btn btn-primary btn-large" onClick={() => {
          dispatch({ type: 'CASH_OUT' });
          setTimeout(() => dispatch({ type: 'NEXT_PLAYER' }), 100);
        }}>
          Next Player
        </button>
      </div>
    );
  }

  if (handsLeft <= 0) {
    return (
      <div className="between-screen">
        <div style={{ fontSize: '1.2rem', color: 'rgba(255,255,255,0.6)' }}>All 3 hands played</div>
        <div className="between-chips">${player.chips.toLocaleString()}</div>
        <button className="btn btn-primary btn-large" onClick={() => {
          dispatch({ type: 'CASH_OUT' });
          setTimeout(() => dispatch({ type: 'NEXT_PLAYER' }), 100);
        }}>
          Finish Turn
        </button>
      </div>
    );
  }

  return (
    <div className="between-screen">
      <div className="between-chips">${player.chips.toLocaleString()}</div>
      <div className="between-hands-info">
        {state.handsThisTurn} of {MAX_HANDS} hands played — {handsLeft} remaining
      </div>
      <div className="between-actions">
        <button className="btn btn-primary btn-large" onClick={() => dispatch({ type: 'NEXT_HAND' })}>
          Deal Next Hand
        </button>
        <button className="btn btn-danger btn-large" onClick={() => {
          dispatch({ type: 'CASH_OUT' });
          setTimeout(() => dispatch({ type: 'NEXT_PLAYER' }), 100);
        }}>
          Cash Out
        </button>
      </div>
    </div>
  );
}

// ── Sidebar ──
function Sidebar({ state }: { state: GameState }) {
  return (
    <div className="sidebar">
      <div className="sidebar-title">Players</div>
      {state.players.map((p, i) => (
        <div
          key={i}
          className={`sidebar-player ${
            i === state.currentPlayerIndex ? 'active' :
            p.status === 'eliminated' ? 'eliminated' :
            p.status === 'done' ? 'done' : ''
          }`}
        >
          <span className="sidebar-player-name">
            {i + 1}. {p.name}
          </span>
          <span className="sidebar-player-chips">
            {p.status === 'eliminated' ? '$0' :
             p.finalChips !== null ? `$${p.finalChips.toLocaleString()}` :
             `$${p.chips.toLocaleString()}`}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Leaderboard Screen ──
function LeaderboardScreen({ state, dispatch }: { state: GameState; dispatch: React.Dispatch<any> }) {
  // Sort by chips descending, tie-break by duck race order (lower = better)
  const ranked = [...state.players]
    .map(p => ({ ...p, finalChips: p.finalChips ?? p.chips }))
    .sort((a, b) => {
      if (b.finalChips !== a.finalChips) return b.finalChips - a.finalChips;
      return a.duckRaceOrder - b.duckRaceOrder;
    });

  const ordinalSuffix = (n: number) => {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };

  return (
    <div className="felt-bg leaderboard-screen">
      <Confetti />
      <h1 className="leaderboard-title">🏆 Final Standings</h1>
      <p className="leaderboard-subtitle">Scam Center Dynasty League — Draft Pick Order</p>

      <table className="leaderboard-table">
        <thead>
          <tr>
            <th style={{ textAlign: 'center' }}>Rank</th>
            <th>Player</th>
            <th>Chips</th>
            <th>Draft Pick</th>
          </tr>
        </thead>
        <tbody>
          {ranked.map((p, i) => (
            <tr key={i}>
              <td className={`leaderboard-rank rank-${i + 1}`}>
                {i === 0 && <span className="trophy">🥇</span>}
                {i === 1 && <span className="trophy">🥈</span>}
                {i === 2 && <span className="trophy">🥉</span>}
                {i > 2 && ordinalSuffix(i + 1)}
              </td>
              <td className="leaderboard-name">{p.name}</td>
              <td className={`leaderboard-chips${p.finalChips === 0 ? ' eliminated' : ''}`}>
                {p.finalChips === 0 ? '$0 — Eliminated' : `$${p.finalChips.toLocaleString()}`}
              </td>
              <td className="leaderboard-pick">{ordinalSuffix(i + 1)} Pick</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="leaderboard-footer">Ties broken by Duck Race finish order</div>

      <div className="leaderboard-actions">
        <button className="btn btn-primary btn-large" onClick={() => dispatch({ type: 'NEW_GAME' })}>
          New Game
        </button>
      </div>
    </div>
  );
}

// ── Confetti ──
function Confetti() {
  const pieces = Array.from({ length: 60 }, (_, i) => {
    const colors = ['#ffd700', '#ff6b6b', '#4ecdc4', '#45b7d1', '#ff9ff3', '#54a0ff', '#5f27cd'];
    return {
      id: i,
      left: Math.random() * 100,
      color: colors[i % colors.length],
      delay: Math.random() * 3,
      duration: 2 + Math.random() * 3,
      size: 6 + Math.random() * 8,
    };
  });

  return (
    <>
      {pieces.map(p => (
        <div
          key={p.id}
          className="confetti-piece"
          style={{
            left: `${p.left}%`,
            backgroundColor: p.color,
            width: p.size,
            height: p.size,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            borderRadius: Math.random() > 0.5 ? '50%' : '2px',
          }}
        />
      ))}
    </>
  );
}
