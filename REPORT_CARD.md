# Engineering Report Card

| Field | Assessment |
|---|---|
| Repository | `dcleung/blackjack-room` |
| Audit baseline | `8883feb5e3a40b9734ac42dd1eb0c4beead487e2` |
| Review date | 2026-09-23 |
| Prototype value | **7/10** |
| Engineering readiness | **3/10** |
| Current disposition | Prototype only; correct the turn-state invariants before using it to run a real group session. |

The score describes this repository snapshot, not who authored any individual line.

## Strengths

- Compact, understandable React/TypeScript implementation with game rules centralized in a reducer.
- The visual flow covers setup, betting, play, results, between-hand decisions, and transitions.
- The result and transition views already reveal the intended two-step cash-out/advance behavior, making the main state bug narrowly fixable.

## Required work

### BJR-001 — Advance after a terminal hand

- **Priority:** High
- **Status:** Open
- **Owner:** Unassigned
- **Dependency:** None; reducer behavior is self-contained.
- **Target:** Unscheduled
- **Type:** Correctness / state-machine invariant
- **Evidence:** `src/App.tsx:380-388` dispatches only `CASH_OUT` when a player is broke or has exhausted their hands. `src/gameReducer.ts:496-500` changes status and enters `transition` but does not advance `currentPlayerIndex`. `src/App.tsx:135`, `src/App.tsx:147-150`, and `src/gameReducer.ts:73-74` consequently send that same indexed player back to betting. The working two-action pattern is visible at `src/App.tsx:470-478`.
- **Impact:** A completed or eliminated player can be presented as “Next Up” and receive another turn, making a group game's result and player order unreliable.
- **Acceptance criteria:**
  - Every terminal path marks the current player finished and advances to the next eligible player atomically.
  - Finished or eliminated players can never re-enter betting through `READY`.
  - The last eligible player's completion transitions to the correct game-ending state.
  - The implementation defines behavior for one player, consecutive eliminated players, and all players finished.
- **Verification:** Add reducer-level table tests for final-hand completion, zero-chip elimination, ordinary cash-out, consecutive eliminated players, and the final player. Add one UI test that follows Result → Transition → Ready and asserts the next eligible player's identity.

### BJR-002 — Include insurance in displayed net results

- **Priority:** Medium
- **Status:** Open
- **Owner:** Unassigned
- **Dependency:** Agreement on one authoritative round-result calculation.
- **Target:** Unscheduled
- **Type:** Correctness / accounting presentation
- **Evidence:** `src/gameReducer.ts:194-200` credits winning insurance to chips, while `src/App.tsx:362-368` and `src/App.tsx:453-455` calculate the displayed result from hand payout and an insurance-inclusive stake without applying the insurance payout. Insurance-aware intermediate values are calculated but unused.
- **Impact:** A financially break-even hand can be displayed as a loss, undermining trust in the game's accounting even when the chip balance is correct.
- **Acceptance criteria:**
  - The displayed net change equals ending chips minus starting chips for the round.
  - Winning, losing, and absent insurance are each represented consistently in the breakdown and total.
  - The UI does not maintain a second, divergent payout formula when the reducer can provide an authoritative result.
- **Verification:** Add deterministic examples for a lost main hand plus winning insurance, blackjack with losing insurance, dealer non-blackjack with insurance returned/lost according to the rules, and no-insurance control cases. Assert both chip balance and rendered net result.

### BJR-003 — Establish automated release checks

- **Priority:** Medium
- **Status:** Open
- **Owner:** Unassigned
- **Dependency:** BJR-001 and BJR-002 define the first required regression cases.
- **Target:** Unscheduled
- **Type:** Quality gate
- **Evidence:** `package.json:6` exposes only development, build, and preview commands; the audited snapshot contains no test files or dedicated lint/typecheck command.
- **Impact:** Reducer regressions and edge cases can ship unnoticed, including the two correctness failures above.
- **Acceptance criteria:**
  - `package.json` provides non-interactive `test`, `typecheck`, and `lint` commands.
  - CI installs from the committed lockfile and runs typecheck, lint, unit tests, and a production build on every pull request.
  - Random behavior is seedable or injectable in tests.
  - State-machine invariants cover every terminal and transition action.
- **Verification:** Run the complete documented command sequence from a clean checkout. Intentionally break player advancement and confirm CI fails for the behavioral reason, then restore it and record a passing run.

## Evaluation rules

- **PV (prototype value):** usefulness and completeness of the demonstrated experience. **ER (engineering readiness):** correctness, security, reproducibility, and enforced release evidence.
- Priorities are `Critical` (do not expose), `High` (release blocker), `Medium` (required hardening/correctness), and `Low` (polish).
- Status must be one of `Open`, `In progress`, `Fixed pending verification`, `Verified`, `Accepted risk`, or `Not reproducible`. Only independent evidence moves an item to `Verified`.
- A fix is complete only when its acceptance criteria pass from a clean checkout. A generated audit, test count, or model assertion is supporting material, not proof.
- Re-score ER only after all High items are verified and the release checks in BJR-003 enforce them.
- Evidence locations refer to the audit baseline and may move in later commits. This was a source-level review; no live exploit or deployment mutation was performed.
