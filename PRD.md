# Blackjack Room — Product Requirements Document

## Overview

Blackjack Room is a multiplayer turn-based blackjack game designed for the **Scam Center dynasty fantasy football league draft position event** on **July 29, 2026 at 9:00 PM PT**. After a duck race determines playing order, each of 12 players takes turns playing blackjack on a shared screen. The player who finishes with the most chips gets first pick of their draft position (1–12). Ties are broken by duck race finishing order.

The app is a single-screen, fully client-side web application optimized for screen sharing on a video call. No sign-in, no backend, no persistent storage — just a casino-green felt table that runs in the browser.

---

## Context & Event Flow

1. **Duck Race** determines the playing order for the 12 league members
2. **Room Setup** — the host enters all player names in duck-race finishing order
3. **Blackjack Rounds** — each player takes their turn (up to 3 hands of blackjack)
4. **Final Leaderboard** — players ranked by chip count; highest chips picks draft position first

---

## Game Rules

### Core Blackjack Rules (Las Vegas Strip Standard)

| Rule | Setting |
|---|---|
| **Decks** | 6-deck shoe |
| **Reshuffle** | At ~75% penetration (~234 cards dealt) |
| **Blackjack payout** | 3:2 (natural 21 on first two cards) |
| **Dealer rule** | Hits on soft 17 |
| **Dealer peek** | Yes — dealer checks for blackjack when showing Ace or 10-value |
| **Push** | Tie — bet returned |

### Card Values

| Card | Value |
|---|---|
| 2–10 | Face value |
| J, Q, K | 10 |
| Ace | 1 or 11 (best for the hand) |

### Player Actions

| Action | Rule |
|---|---|
| **Hit** | Draw one more card. Available until bust or stand. |
| **Stand** | Keep current hand, end turn. |
| **Double Down** | Double the bet, receive exactly one more card, then stand. Available on any first two cards (including after split, except split Aces). |
| **Split** | When dealt a pair (two cards of equal rank), split into two separate hands. Each hand receives one additional card and is played independently. Requires a second bet equal to the original. |
| **Insurance** | When dealer's face-up card is an Ace. Side bet of up to half the original bet. Pays 2:1 if dealer has blackjack. |

### Split Rules

- Pairs of equal rank may be split (including unlike 10-value cards, e.g. Q-K)
- Up to 3 splits per hand (maximum 4 total hands from one original hand)
- Split Aces receive only one card each — no further hits
- 21 on split Aces does **not** count as blackjack (pays 1:1, not 3:2)
- Double down is allowed after split (except on split Aces)
- Re-splitting Aces is allowed (within the 3-split limit)

### Dealer Play

1. Dealer reveals hole card after all player actions complete
2. Dealer must hit on any total of 16 or less
3. Dealer must hit on soft 17 (Ace + 6, or any soft total of 17)
4. Dealer stands on hard 17 or higher, and soft 18 or higher
5. If dealer busts (exceeds 21), all remaining player hands win

---

## Betting Mechanics

| Parameter | Value |
|---|---|
| **Starting chips** | $500 per player |
| **Minimum bet** | $25 |
| **Maximum bet** | Player's entire current stack (all-in) |
| **Chip denominations** | $25, $50, $100, $250, $500 |
| **Bet placement** | Before each hand — player selects/adjusts bet using chip buttons |

### Payout Table

| Outcome | Payout |
|---|---|
| Win (non-blackjack) | 1:1 |
| Blackjack (natural 21) | 3:2 |
| Insurance (dealer has BJ) | 2:1 on insurance bet |
| Push (tie) | Bet returned |
| Bust or dealer wins | Bet lost |
| Double Down win | 2:1 on doubled bet (1:1 on total wagered) |

---

## Turn-Based Game Flow

### Phase 1: Room Setup

1. Host opens the app — lands on the **Room Setup Screen**
2. Host enters player names in order (playing order from the duck race)
3. Supports 2–12 players
4. Host can reorder, edit, or remove names before starting
5. Host clicks **"Start Game"** to begin

### Phase 2: Player Turns

Each player's turn follows this loop:

```
┌─────────────────────────────────────┐
│          PLAYER TURN START          │
│   Show player name, chips: $500    │
│   Hand 1 of 3                      │
├─────────────────────────────────────┤
│                                     │
│  1. BET SELECTION                   │
│     Select bet ($25 min, stack max) │
│     Confirm bet → Deal cards        │
│                                     │
│  2. PLAY HAND                       │
│     Hit / Stand / Double / Split    │
│     Insurance if dealer shows Ace   │
│     Resolve hand vs dealer          │
│                                     │
│  3. HAND RESULT                     │
│     Show win/loss/push + amount     │
│     Update chip count               │
│                                     │
│  4. BETWEEN HANDS                   │
│     Show current chip total         │
│     Options:                        │
│       • "Deal Next Hand" (if < 3    │
│          hands and chips > 0)       │
│       • "Cash Out" (keep chips,     │
│          end turn voluntarily)      │
│                                     │
│  Turn ends when:                    │
│   - 3 hands played, OR             │
│   - Player cashes out, OR          │
│   - Chips reach $0 (eliminated)    │
│                                     │
└─────────────────────────────────────┘
```

**Between players:** Transition screen showing "Next up: [Player Name]" with a "Ready" button so the group can prepare.

### Phase 3: Final Leaderboard

After all players finish:

1. Display **Final Leaderboard** sorted by chip count (highest first)
2. Each row shows:
   - Rank (1st – 12th)
   - Player name
   - Final chip count
   - Draft Pick Order label (1st pick, 2nd pick, ... 12th pick)
   - Number of hands played
3. Footer note: *"Ties broken by Duck Race finish order"*
4. Eliminated players ($0 chips) ranked at bottom by their duck race order

### Tie-Breaking Logic

When two or more players end with the same chip count:
- The player who finished higher in the duck race (i.e., has an earlier playing order) ranks higher
- This is automatic since playing order = duck race order; no manual intervention needed

---

## Screen Descriptions

### 1. Room Setup Screen

**Purpose:** Configure the game session before play begins.

**Layout:**
- Title: "Blackjack Room" with a subtitle referencing the draft event
- Numbered list of player name input fields (1–12)
- "Add Player" button (up to 12)
- Each row has: order number, name input, remove button
- Drag-to-reorder or arrow buttons for adjusting order
- "Start Game" button (enabled when ≥2 players entered)
- Visual: casino green background, card-themed decorative elements

### 2. Betting Screen

**Purpose:** Player selects their bet before each hand.

**Layout:**
- Top bar: current player name, chip count, hand number (e.g., "Hand 2 of 3")
- Center: betting area with current bet displayed
- Chip tray: clickable chip denominations ($25, $50, $100, $250, $500)
- Clicking a chip adds it to the bet; clicking the bet area removes chips
- "Clear Bet" button to reset
- "Deal" button (enabled when bet ≥ $25)
- Quick-bet buttons: "Min ($25)", "Half", "All In"
- Spectator sidebar: list of all players with their current chip counts

### 3. Game Table Screen

**Purpose:** The main blackjack gameplay screen.

**Layout:**
- **Dealer area (top):** Dealer's cards displayed horizontally. Hole card shown face-down until reveal. Dealer's hand value shown after reveal.
- **Player area (bottom):** Player's cards displayed horizontally. Current hand value shown (e.g., "18" or "Soft 17"). If split, each sub-hand displayed side by side with active hand highlighted.
- **Action buttons (bottom center):** Hit, Stand, Double Down, Split — only enabled actions shown. Large, clearly labeled buttons.
- **Insurance prompt:** Modal overlay when dealer shows Ace. "Take Insurance?" with Yes/No buttons and cost displayed.
- **Info bar:** Player name, chip count, current bet, hand number — always visible.
- **Spectator sidebar (right or collapsible):** Other players listed with chip counts and status (Waiting / Done / Eliminated).

**Card rendering:** Pure CSS cards — white rectangles with rounded corners, suit symbols (♠ ♥ ♦ ♣) and rank text rendered via CSS/HTML. Red for hearts/diamonds, black for spades/clubs. Face-down cards show a patterned back design. No image assets required.

### 4. Hand Result Overlay

**Purpose:** Show the outcome after each hand resolves.

**Layout:**
- Semi-transparent overlay on the game table
- Large result text: "BLACKJACK!", "YOU WIN!", "PUSH", "BUST!", "DEALER WINS"
- Payout amount: "+$150" or "-$100"
- Updated chip total
- Brief pause (2–3 seconds), then transition to between-hands state

### 5. Between-Hands / Cash-Out Screen

**Purpose:** Decide whether to continue or cash out.

**Layout:**
- Player name and current chip count prominently displayed
- Hands played: "2 of 3 hands played"
- Two large buttons:
  - **"Deal Next Hand"** — proceed to betting for next hand
  - **"Cash Out"** — end turn, keep current chips
- If 3 hands played: only "Finish" button shown
- If $0 chips: "Eliminated" message, auto-advance after brief display

### 6. Player Transition Screen

**Purpose:** Smooth handoff between players.

**Layout:**
- Previous player's result summary: name + final chip count
- "Next Up: [Player Name]" in large text
- Playing order position (e.g., "Player 5 of 12")
- "Ready" button to begin the next player's turn
- Background: subtle animation (e.g., card shuffle visual)

### 7. Final Leaderboard Screen

**Purpose:** Display results and draft pick order.

**Layout:**
- Title: "Final Standings"
- Ranked table:

| Rank | Player | Chips | Draft Pick |
|------|--------|-------|------------|
| 1st  | Mike   | $1,200 | 1st Pick  |
| 2nd  | Sarah  | $875   | 2nd Pick  |
| ...  | ...    | ...    | ...       |
| 12th | Dave   | $0     | 12th Pick |

- Trophy/medal icons for top 3
- Eliminated players marked distinctly (e.g., "$0 — Eliminated" in red)
- Footer: *"Ties broken by Duck Race finish order"*
- "New Game" button to reset and return to Room Setup
- Celebratory animation for the winner (confetti, glow effect)

---

## Visual Design

### Aesthetic

- **Primary theme:** Casino green felt table — the classic deep green (#0B6623 / #1a5c2e range) with subtle fabric texture via CSS gradient patterns
- **Cards:** CSS-rendered, white with rounded corners, large suit symbols and rank text
- **Chips:** CSS circles with layered borders and denomination text, colored by value:
  - $25 = green
  - $50 = blue
  - $100 = black
  - $250 = purple
  - $500 = gold/orange
- **Typography:** Clean sans-serif for UI, serif or display font for card ranks. Large text throughout — must be readable from across a room on a shared screen.
- **Color palette:**
  - Background: deep casino green
  - Cards: white with red/black suits
  - UI chrome: dark wood brown / gold accents
  - Win states: gold/yellow highlights
  - Lose states: muted red
  - Buttons: high-contrast, large touch targets

### Animations

- **Card dealing:** Cards slide in from the shoe/deck position with a slight rotation
- **Card flip:** Hole card reveal with a 3D CSS flip animation
- **Chip movements:** Chips slide to/from the betting area
- **Win/loss:** Chip stack visually increases/decreases
- **Blackjack:** Special celebration animation (glow, particles)
- **Screen transitions:** Smooth fade or slide between screens

### Screen-Sharing Optimization

- Minimum effective resolution: 1280×720
- All text ≥ 18px; critical info (player name, chips, hand value) ≥ 28px
- High contrast ratios (WCAG AA minimum)
- No information hidden behind hovers or tooltips — everything visible at a glance
- Spectator sidebar shows all players' status so everyone on the call can follow along

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Build tool** | Vite |
| **Framework** | React 18 |
| **Language** | TypeScript |
| **Styling** | CSS Modules or Tailwind CSS |
| **Card rendering** | Pure CSS/HTML (no image assets) |
| **State management** | React Context + useReducer (single global game state) |
| **Animations** | CSS keyframes + transitions, React transition hooks |
| **Deployment** | Cloudflare Pages |
| **Backend** | None — fully client-side |
| **Storage** | In-memory only (game state lost on refresh) |

---

## Component Architecture

```
App
├── RoomSetup
│   ├── PlayerNameInput (×12)
│   ├── PlayerList (reorderable)
│   └── StartGameButton
│
├── GameRoom
│   ├── GameHeader
│   │   ├── CurrentPlayerInfo (name, chips, hand #)
│   │   └── GameProgress (player X of Y)
│   │
│   ├── SpectatorSidebar
│   │   └── PlayerStatusCard (×N: name, chips, status)
│   │
│   ├── BettingPhase
│   │   ├── ChipTray (denomination buttons)
│   │   ├── BetDisplay (current bet)
│   │   ├── QuickBetButtons (Min / Half / All In)
│   │   └── DealButton
│   │
│   ├── PlayPhase
│   │   ├── DealerHand
│   │   │   ├── Card (×N)
│   │   │   └── HandValue
│   │   ├── PlayerHand (supports split sub-hands)
│   │   │   ├── Card (×N)
│   │   │   └── HandValue
│   │   ├── ActionButtons (Hit, Stand, Double, Split)
│   │   └── InsuranceModal
│   │
│   ├── HandResult (overlay)
│   │   ├── ResultText
│   │   ├── PayoutAmount
│   │   └── ChipAnimation
│   │
│   ├── BetweenHands
│   │   ├── ChipSummary
│   │   ├── DealNextButton
│   │   └── CashOutButton
│   │
│   └── PlayerTransition
│       ├── PreviousPlayerSummary
│       ├── NextPlayerIntro
│       └── ReadyButton
│
├── Leaderboard
│   ├── RankingTable
│   │   └── PlayerRow (rank, name, chips, draft pick)
│   ├── TieBreakNote
│   ├── WinnerCelebration
│   └── NewGameButton
│
└── Shared
    ├── Card (CSS-rendered playing card)
    ├── Chip (CSS-rendered casino chip)
    ├── DeckManager (6-deck shoe logic, shuffle)
    └── GameStateProvider (Context + Reducer)
```

### Key State Shape

```typescript
interface GameState {
  phase: 'setup' | 'playing' | 'leaderboard';
  players: Player[];
  currentPlayerIndex: number;
  turnPhase: 'betting' | 'playing' | 'result' | 'between' | 'transition';
  deck: Card[];
  deckCutIndex: number; // reshuffle point (~75%)
  dealerHand: Card[];
  playerHands: Hand[]; // supports splits
  activeHandIndex: number;
  currentBet: number;
  insuranceBet: number | null;
}

interface Player {
  name: string;
  chips: number;
  handsPlayed: number;
  status: 'waiting' | 'playing' | 'done' | 'eliminated';
  duckRaceOrder: number; // for tie-breaking (same as array index + 1)
  finalChips: number | null;
}

interface Hand {
  cards: Card[];
  bet: number;
  doubled: boolean;
  resolved: boolean;
  result: 'win' | 'loss' | 'push' | 'blackjack' | null;
}

interface Card {
  rank: Rank; // '2'-'10', 'J', 'Q', 'K', 'A'
  suit: Suit; // 'spades' | 'hearts' | 'diamonds' | 'clubs'
  faceUp: boolean;
}
```

### Deck Management

- **Initialization:** Create 6 copies of a standard 52-card deck (312 cards total)
- **Shuffle:** Fisher-Yates shuffle algorithm
- **Cut card:** Place at ~75% penetration (~234 cards). When the cut card is reached during play, finish the current hand, then reshuffle before the next hand.
- **Deal:** Pop cards from the top of the deck array

---

## Edge Cases & Business Logic

### Insufficient Chips
- If player's remaining chips are less than $25 after a hand, they are eliminated regardless of hands remaining
- If a player has exactly $25 left, minimum bet is $25 — they must go all-in on their next hand
- Double down is only available if the player has enough chips to double the current bet
- Split is only available if the player has enough chips for the additional bet

### Dealer Blackjack
- If dealer has blackjack (and player does not): player loses immediately
- If both dealer and player have blackjack: push
- Insurance pays 2:1 if dealer has blackjack; insurance bet lost if dealer doesn't

### All-In Scenarios
- Player can bet their entire stack
- If player doubles down while all-in: double down for whatever chips remain (partial double)
- If player goes all-in and wins: they continue with their winnings

### Shoe Exhaustion
- Extremely unlikely with 312 cards and max 36 hands (12 players × 3), but if the shoe runs out mid-hand, reshuffle all used cards immediately and continue

### Navigation & Refresh
- Browser back/refresh will lose game state — show a confirmation dialog on beforeunload during active games
- No URL routing needed — single-page state machine

---

## Accessibility & Responsiveness

- **Desktop-optimized** (primary use case: shared screen on a video call)
- **Mobile-friendly** as secondary consideration (for players who want to follow along on their phones)
- Breakpoints:
  - Desktop: ≥1024px (full layout with sidebar)
  - Tablet: 768–1023px (sidebar collapses to bottom bar)
  - Mobile: <768px (stacked layout, no sidebar)
- All interactive elements have clear focus states
- Color is never the sole indicator — text labels accompany all color-coded statuses
- Card suits use both color (red/black) and symbol shape for differentiation

---

## Non-Goals

- No real money or gambling
- No multiplayer networking / WebSocket connections
- No user accounts or authentication
- No persistent game history across sessions
- No sound effects (optional future enhancement — screen sharing audio is unreliable)
- No side bets (21+3, Perfect Pairs, etc.)
- No surrender option
- No card counting aids or strategy hints
