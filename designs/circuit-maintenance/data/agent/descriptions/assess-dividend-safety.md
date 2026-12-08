# Capability: Dividend Safety Check

## Purpose
Given a stock ticker, assess whether the company's dividend is safe: whether its earnings and its free cash flow comfortably cover what it pays out. Then explain the verdict in plain language a retail investor can follow.

## Inputs
- **ticker** (string, required): the stock symbol as its exchange lists it, e.g. `MCD`.
- **period** (string, optional): `annual` or `quarterly`. Defaults to `annual`.
- **peers** (list of strings, optional): up to 10 peer tickers, e.g. `["YUM", "QSR", "WEN"]`.

## Process
1. **Fetch the financial statements** for the ticker: the income statement, the balance sheet and the cash flow statement for the latest periods.
2. **Calculate the key ratios:**
   - Payout ratio = dividends paid ÷ net income
   - Free cash flow = operating cash flow − capital expenditures
   - FCF coverage = free cash flow ÷ dividends paid
3. **Classify the dividend:**
   - **Safe:** payout ratio below 60% and FCF coverage above 1.5×
   - **Watch:** payout ratio between 60% and 90%, or FCF coverage between 1.0× and 1.5×
   - **At risk:** payout ratio above 90%, or FCF coverage below 1.0×
   - **No dividend:** the company paid no dividends in the period
4. **Explain the verdict** in two or three sentences, citing the ratios it rests on.
5. **Check the peers:** if the verdict is Watch or At risk and peers were given, run the same dividend safety check on each peer ticker (at most 10), so the user can see whether the weakness is the company's own or shared by its peers.

## Outputs
- `verdict`: one of `SAFE`, `WATCH`, `AT_RISK`, `NO_DIVIDEND`
- `ratios`: `payoutRatio`, `freeCashFlow`, `fcfCoverage`
- `explanation`: the short plain-language explanation
- `sources`: which statements and periods the figures came from
- `peerVerdicts`: each peer's ticker and verdict, when the peers were checked

## Edge cases
- If no statements can be found for the ticker, return an error that says so.
- If some figures are missing, compute what you can and mark the rest as unavailable.

## Example
Input: `{ "ticker": "MCD" }`
Output: the verdict, the three ratios, a two-sentence explanation, and the statements used.
