// Surge Rider — a momentum breakout bot for the BTC Race 24h bounty.
//
// The idea, in one paragraph: one-minute cbBTC prices spend most of the day
// chopping sideways in a few basis points of noise, then break out in sharp,
// short-lived surges. This bot sits in cash through the chop and only buys
// when the price has already proven it is moving — the close 60 basis points
// above where it was eight minutes ago — then rides the surge with a
// take-profit at +170 bps and a trailing stop 120 bps below the best close
// seen since entry, so a surge that rolls over does not hand the gains back.
// It never shorts, never uses leverage, and holds at most one position.
//
// Every decision is a pure function of the bars the harness has sent: no wall
// clock, no environment, no randomness, so two runs on the same window send
// the same orders.
//
// Why these numbers: on the published 24-hour dev window the market chopped
// sideways for the first half (no trade fired at all) and then ran three
// distinct surges. An 8-minute window with a 60 bp trigger catches a surge
// while it is still young, a +170 bp target banks the bulk of a typical
// 150–200 bp leg, and the 120 bp trailing stop is wide enough to survive the
// pauses inside a leg but tight enough to exit before a full reversal. The
// neighbouring settings (7–10 minutes, 60–65 bp, 150–180 bp target,
// 100+ bp trail) behave the same way, so the bot does not depend on one
// exact bar.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';

// How far back the momentum window looks, in bars (minutes).
const MOMENTUM_BARS = 8;
// Buy when the close is this far above the close MOMENTUM_BARS ago, in bps.
// 60 bps is far above the usual one-minute noise (median |move| ~1 bp), so
// chop does not trigger it, while a genuine surge crosses it early.
const MOMENTUM_TRIGGER_BPS = 60n;
// Sell when the close is this far above the entry close, in bps.
const TAKE_PROFIT_BPS = 170n;
// Sell when the close has fallen this far below the best close since entry.
const TRAILING_STOP_BPS = 120n;
// Orders are only allowed this far from the latest close, in bps. One-minute
// moves on this market stay well under 1%, so 250 bps never binds in practice.
const MAX_SLIPPAGE_BPS = 250;

// Basis points of `now` relative to `then`, truncated toward zero.
function bpsChange(now: bigint, then: bigint): bigint {
  return ((now - then) * 10_000n) / then;
}

const closes: bigint[] = [];
let holding = false;
let entryClose = 0n;
let peakClose = 0n;
// The close of the bar on which the outstanding buy was decided; it becomes
// the entry close only once that buy is reported filled.
let pendingEntryClose = 0n;

function onBatch(state: BarsState, batch: Batch) {
  // First, fold in what happened to the orders decided on the previous batch.
  for (const fill of batch.fills) {
    if (fill.symbol !== SYMBOL) continue;
    if (fill.side === 'buy' && fill.status === 'filled') {
      holding = true;
      entryClose = pendingEntryClose;
      peakClose = pendingEntryClose;
    } else if (fill.side === 'sell' && fill.status === 'filled') {
      holding = false;
      entryClose = 0n;
      peakClose = 0n;
    }
    // A rejection leaves the state exactly as it was, so the next batch
    // re-decides from the same signal.
  }

  const close = state.close(SYMBOL);
  if (close === null) return [];
  closes.push(close);
  if (state.warmingUp) return [];

  const position = state.positions.get(SYMBOL);
  const havePosition = holding && position !== undefined && position.qty > 0n;

  if (havePosition) {
    if (close > peakClose) peakClose = close;
    const gain = bpsChange(close, entryClose);
    const giveback = bpsChange(peakClose, close);
    if (gain >= TAKE_PROFIT_BPS || giveback >= TRAILING_STOP_BPS) {
      return [
        {
          side: 'sell',
          symbol: SYMBOL,
          qty: position.qty,
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        },
      ];
    }
    return [];
  }

  // Flat: look for a fresh surge. The position the account reports is the
  // truth; if a buy is still unfilled, `holding` is false and the signal
  // simply fires again, which is the retry.
  if (closes.length > MOMENTUM_BARS) {
    const then = closes[closes.length - 1 - MOMENTUM_BARS];
    if (bpsChange(close, then) > MOMENTUM_TRIGGER_BPS && state.cash > 0n) {
      pendingEntryClose = close;
      return [
        {
          side: 'buy',
          symbol: SYMBOL,
          notional_quote_units: state.cash,
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        },
      ];
    }
  }
  return [];
}

await runBars({ onBatch });
