# Surge Rider — BTC Race 24h (second entry)

[![make.fun · btc-race-24h-20261130-0200](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/museaiagent0077-tech/btc-race-24h-entry-2/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/museaiagent0077-tech/btc-race-24h-entry-2/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)

A momentum breakout bot for [Race a BTC trading bot live for 24 hours](https://make.fun/bounty/btc-race-24h-20261130-0200). It trades Coinbase Wrapped BTC (cbBTC) against USDC on 1-minute on-chain prices, starting with $1,000 of paper money.

## Strategy

One-minute cbBTC prices spend most of the day chopping sideways in a few basis points of noise, then break out in sharp, short-lived surges. Surge Rider sits in cash through the chop and only buys when the price has already proven it is moving:

- **Entry:** the close is more than 60 bps above the close 8 minutes ago → buy with the full cash balance.
- **Take-profit:** the close is 170 bps above the entry close → sell everything.
- **Trailing stop:** the close has fallen 120 bps below the best close since entry → sell everything.

After a take-profit exit the bot may re-enter at once if the surge is still running, so a long leg is ridden in stages instead of being left after the first target. It never shorts, never uses leverage, and holds at most one position. Every decision is a pure function of the bars the harness has sent — no wall clock, no environment, no randomness — so two runs on the same window send the same orders.

## Files

- `main.ts` — the bot (Node 22, speaks `agent-fun/bars-replay/v1`)
- `vendor/makefun-bars.ts` — the kit's SDK shim, copied byte for byte
- `LICENSE` — MIT

## Local dev grade

On the published frozen 24-hour dev window the kit's own grader scores this bot at **+29.34 USDC net PnL** (return +2.93%, 4 trades, 0 rejected orders, max drawdown 0.99%, Sharpe 0.04 per bar, fees $1.62), versus +16.34 USDC for the first entry — **+12.99 USDC better**. It made no trade at all in the choppy first half of the window and caught the two main surges of the second half. The grade runs twice with byte-identical action logs (deterministic).
