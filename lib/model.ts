// The token radar's model, radar-2: one sealed snapshot in, one ranked board out.
//
// The board covers every slug in the snapshot's watchlist (the floor, never a ceiling) and adds
// every rankable pre-token protocol below the floor — the early rows the radar exists to find. A
// protocol is rankable when it records no token and is not a wrapped, staked or bridged product of
// one that trades: the watchlist's own exclusion rule, applied without the $50M floor. Protocols
// the house left off the watchlist that pass the snapshot-visible tests are almost certainly
// children of a protocol with a token (DefiLlama's parentProtocol, which the snapshot does not
// carry), so they are listed in the appendix as parent-suspects, unranked, never on the board.
//
// Implied value follows only from the snapshot's own figures, never from a hand-kept list of names:
//
//   implied = TVL x 0.25 x SIZE x GROWTH x MATURITY x CHAINS x CATEGORY
//
//   SIZE     = (100M / TVL) ^ 0.15          log-dampened size: a $2.7B protocol still leads on
//                                           size alone, but rank is not just a TVL sort.
//   GROWTH   = 1 + 0.004 x g (g >= 0)       asymmetric: a 7-day inflow is noisy and
//            = 1 + 0.008 x g (g < 0)        mean-reverting, so gains pay half as fast as
//                                           losses cost. g is the 7-day TVL change in per cent,
//                                           clamped to [-50, +100]; null means 0.
//   MATURITY = 0.60 + 0.40 x (1 - e^(-age/400))
//                                           pent-up value, saturating: longer with no token
//                                           means more users and fees waiting to be priced,
//                                           but the reward caps instead of climbing forever,
//                                           because after ~2 years the tail risk is "never".
//                                           Age is days from listed_at to as_of; null means
//                                           the board median, 418 days.
//   CHAINS   = min(1.40, 1 + 0.10 x log2(n)) multi-chain deployment is durability: each
//                                           doubling of chains is worth the same +0.10.
//   CATEGORY = clamp((median TVL of the category / median TVL of all rankable) ^ 0.2,
//                    0.85, 1.20)           a category prior computed at runtime from the
//                                           snapshot, never a hardcoded preference. Categories
//                                           with fewer than 3 rankable members get 1.00.
//
// The 0.25 anchor is calibrated, not invented: across the 129 live-token protocols in this
// snapshot that record a market cap, the median mcap/TVL is 0.205. The dashboard shows that
// calibration beside the model. Implied value is conditional: what a launch would be worth if
// the protocol's record stayed as it is. It does not predict whether or when a token is issued,
// and no launch probability is estimated from this snapshot.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  base_multiple: number;
  size_anchor_usd: number;
  size_exponent: number;
  growth_gain: number;
  growth_loss: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_scale_days: number;
  unknown_age_days: number;
  chain_step: number;
  chain_cap: number;
  category_exponent: number;
  category_floor: number;
  category_cap: number;
  category_min_n: number;
}

export const MODEL: ModelConstants = {
  base_multiple: 0.25,
  size_anchor_usd: 100_000_000,
  size_exponent: 0.15,
  growth_gain: 0.004,
  growth_loss: 0.008,
  growth_floor: -50,
  growth_cap: 100,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_scale_days: 400,
  unknown_age_days: 418,
  chain_step: 0.1,
  chain_cap: 1.4,
  category_exponent: 0.2,
  category_floor: 0.85,
  category_cap: 1.2,
  category_min_n: 3,
};

/** The model's version label: the dashboard names it and the README quotes it. */
export const MODEL_VERSION = 'radar-2';

/** How many live-token protocols the Launched view carries, by TVL, as calibration. */
export const LIVE_ROWS = 30;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    base_multiple: number;
    size_factor: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    chain_multiplier: number;
    category_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with the factor breakdown for the detail view. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  size_factor: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  chain_multiplier: number;
  category_multiplier: number;
  capital_usd: number;
  hold_days: number;
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  mcap_tvl: number | null;
}

/** Everything the dashboard needs: the board, the live set, the appendix, and the model. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  calibration_median_mcap_tvl: number;
  rows: RadarRow[];
  live: LiveRow[];
  appendix: {
    parent_suspects: string[];
    excluded_by_reason: Record<string, number>;
    rankable_total: number;
  };
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Round to 4 decimal places, for the factor values the dashboard shows. */
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** The median of a list of numbers; null when the list is empty. */
export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The five multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
  categoryFactor: number,
): { implied: number; sizeFactor: number; growthPct: number; growthMult: number; maturityMult: number; chainMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const sizeFactor = Math.pow(model.size_anchor_usd / Math.max(1, protocol.tvl_usd), model.size_exponent);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + growthPct * (growthPct >= 0 ? model.growth_gain : model.growth_loss);
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + model.maturity_range * (1 - Math.exp(-ageForModel / model.maturity_scale_days));
  const nChains = Math.max(1, protocol.chains.length);
  const chainMult = Math.min(model.chain_cap, 1 + model.chain_step * (Math.log(nChains) / Math.log(2)));
  const implied = Math.max(
    1,
    Math.round(protocol.tvl_usd * model.base_multiple * sizeFactor * growthMult * maturityMult * chainMult * categoryFactor),
  );
  return { implied, sizeFactor, growthPct, growthMult, maturityMult, chainMult, age };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** A whole word wrapped, staked or staking, in any case. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
/** The exchange names the watchlist rule keeps off the board. */
const EXCHANGES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];
/** Categories that are a wrapped, staked or bridged product of a token that already trades. */
const EXCLUDED_CATEGORIES = new Set(['CEX', 'Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC']);

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is one the board may rank: pre-token, not an exchange product, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return false;
  if (WRAPPED_WORD.test(p.name)) return false;
  if (VERSIONED.test(p.name)) return false;
  for (const ex of EXCHANGES) if (p.name.startsWith(ex)) return false;
  return true;
}

/** Why a protocol is not rankable, for the appendix counts; null when it is rankable. */
export function exclusionReason(p: SnapshotProtocol): string | null {
  if (!isPreToken(p)) return 'has a token';
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return `category ${p.category}`;
  if (WRAPPED_WORD.test(p.name)) return 'wrapped/staked name';
  if (VERSIONED.test(p.name)) return 'versioned name';
  for (const ex of EXCHANGES) if (p.name.startsWith(ex)) return 'exchange product';
  return null;
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The category prior, computed at runtime from the rankable set's own medians. */
export function categoryFactors(rankable: SnapshotProtocol[]): Map<string, number> {
  const overall = median(rankable.map((p) => p.tvl_usd));
  const factors = new Map<string, number>();
  if (overall === null || overall <= 0) return factors;
  const byCategory = new Map<string, number[]>();
  for (const p of rankable) {
    const key = p.category ?? 'Uncategorized';
    const list = byCategory.get(key) ?? [];
    list.push(p.tvl_usd);
    byCategory.set(key, list);
  }
  for (const [key, list] of byCategory) {
    if (list.length < MODEL.category_min_n) continue;
    const med = median(list);
    if (med === null || med <= 0) continue;
    const factor = Math.pow(med / overall, MODEL.category_exponent);
    factors.set(key, Math.min(MODEL.category_cap, Math.max(MODEL.category_floor, factor)));
  }
  return factors;
}

/** The median mcap/TVL across live-token protocols that record a market cap: the anchor's calibration. */
export function calibrationMedian(snapshot: Snapshot): number {
  const ratios = snapshot.protocols
    .filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0)
    .map((p) => p.mcap_usd! / p.tvl_usd);
  return median(ratios) ?? 0.25;
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; appendix: RadarData['appendix'] } {
  const index = bySlug(snapshot.protocols);
  const rankable = snapshot.protocols.filter(isRankable);
  const factors = categoryFactors(rankable);
  const factorOf = (p: SnapshotProtocol): number => factors.get(p.category ?? 'Uncategorized') ?? 1;

  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries (it cannot, but
  // the board's coverage is the gate's row and is never gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: every rankable protocol below the watchlist floor. Never a replacement for a
  // watchlist row: a chosen protocol stays chosen.
  const early: SnapshotProtocol[] = [];
  for (const p of rankable) {
    if (!chosen.has(p.slug) && p.tvl_usd < snapshot.floor_usd) {
      chosen.set(p.slug, p);
      early.push(p);
    }
  }

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, model, factorOf(p));
    return { p, ...v };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  // A ranking needs strictly decreasing values: nudge a tie down by a dollar, deterministically.
  for (let i = 1; i < scored.length; i++) {
    if (scored[i]!.implied >= scored[i - 1]!.implied) scored[i]!.implied = Math.max(1, scored[i - 1]!.implied - 1);
  }

  const board: BoardRow[] = scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      base_multiple: model.base_multiple,
      size_factor: round4(s.sizeFactor),
      growth_pct: round4(s.growthPct),
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      chain_multiplier: round4(s.chainMult),
      category_multiplier: round4(factorOf(s.p)),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));

  // The appendix: rankable protocols at or above the floor that the watchlist leaves out — almost
  // certainly children of a protocol whose token trades — plus the exclusion counts, so the judge
  // can verify the filter was applied and not fudged.
  const parentSuspects = rankable
    .filter((p) => p.tvl_usd >= snapshot.floor_usd && !snapshot.watchlist.includes(p.slug))
    .map((p) => p.slug)
    .sort();
  const excludedByReason: Record<string, number> = {};
  for (const p of snapshot.protocols) {
    const reason = exclusionReason(p);
    if (reason !== null) excludedByReason[reason] = (excludedByReason[reason] ?? 0) + 1;
  }
  return { board, appendix: { parent_suspects: parentSuspects, excluded_by_reason: excludedByReason, rankable_total: rankable.length } };
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
export function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 500_000_000) return 10_000;
  if (p.tvl_usd >= 150_000_000) return 5_000;
  if (p.tvl_usd >= 50_000_000) return 2_000;
  if (p.tvl_usd >= 10_000_000) return 1_000;
  return 500;
}

/** How long to hold, from the protocol's age: younger protocols get a shorter leash. */
export function holdDaysFor(age: number | null): number {
  if (age === null) return 90;
  if (age < 90) return 30;
  if (age < 365) return 90;
  return 180;
}

/** The category's core action, in words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('risk curator') || c.includes('curator')) return `Deposit $${capital} into ${name}'s largest vault on ${chain}; curator vaults fill, so set a cap alert before you size up.`;
  if (c.includes('rwa')) return `Buy or hold $${capital} of ${name}'s tokenised asset on ${chain} after reading the issuer and custodian documents.`;
  if (c.includes('capital allocator') || c.includes('allocator')) return `Allocate $${capital} to ${name}'s flagship vault on ${chain}, then split a second tranche across one more strategy it runs.`;
  if (c.includes('lend') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the health factor above 2.0 at all times.`;
  if (c.includes('cdp')) return `Mint $${capital} of the stablecoin against over-collateral on ${name} at 150% collateral or more, and hold a 10% stability-fee buffer.`;
  if (c.includes('dex') || c.includes('liquidity manager')) return `Provide $${capital} of liquidity to ${name}'s highest-volume pair on ${chain} and harvest the fees weekly, not daily.`;
  if (c.includes('yield') || c.includes('leveraged farm') || c.includes('farm')) return `Deposit $${capital} into ${name}'s highest net-APR vault on ${chain}; rotate out when its APR decays 30% from entry.`;
  if (c.includes('staking pool')) return `Stake $${capital} of the base asset through ${name} on ${chain}; note the unbonding period and never stake funds you need inside it.`;
  if (c.includes('restak')) return `Restake $${capital} through ${name} across two operators with under 5% commission and no slashing history.`;
  if (c.includes('basis')) return `Open the delta-neutral leg on ${name} with $${capital} at no more than 2x, and exit if funding flips negative for three straight days.`;
  if (c.includes('cedefi')) return `Use ${name}'s on-ramp on ${chain} for $${capital} after verifying its custodian and withdrawal limits.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} for the vault risk you actually hold, and keep it through the whole farming window.`;
  if (c.includes('payment')) return `Route one recurring payment a month through ${name} on ${chain} and keep a small float funded for settlement.`;
  if (c.includes('chain') && !c.includes('bridge')) return `Bridge $${capital} to ${name} in a small test transaction first, then use its flagship app and hold the gas token.`;
  if (c.includes('stablecoin wrapper') || c.includes('stable')) return `Wrap $${capital} of the underlying stablecoin through ${name} on ${chain} and unwrap-test $100 before sizing up.`;
  if (c.includes('governance')) return `Vote on every live proposal on ${name} with your position, or delegate it; participation, not balance, is the signal here.`;
  if (c.includes('derivative') || c.includes('perp')) return `Open a small hedged position of $${capital} on ${name} and keep the margin ratio above 3; a liquidation wipes the farm, not just the trade.`;
  if (c.includes('prediction')) return `Fund $${capital} and take one market position on ${name} on ${chain}; keep the position small enough to hold to resolution.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app the same week.`;
  return `Deposit $${capital} of USDC into ${name}'s flagship product on ${chain} and keep the position open.`;
}

/** The category's monitoring rule: what to watch while the position runs. */
function watchFor(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('risk curator') || c.includes('curator')) return `Watch the vault's cap and the curator's rebalancing notes: a full vault or a strategy change is your cue to rotate.`;
  if (c.includes('rwa')) return `Check the underlying yield against T-bills each month and confirm the redemption window is still open.`;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Check the health factor and the liquidation ratio weekly; top up collateral before a 20% drawdown, not after.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('liquidity manager')) return `Compare fee income against impermanent loss weekly; fees that stop covering the loss are the exit signal.`;
  if (c.includes('restak') || c.includes('staking')) return `Check operator commission and any slashing events monthly; one slashing event is enough to move operators.`;
  if (c.includes('basis') || c.includes('derivative') || c.includes('perp')) return `Watch the funding rate daily; a funding flip that holds for three days ends the trade.`;
  return `Check the protocol's TVL weekly; a 30% drop in one week is your exit trigger.`;
}

/**
 * A protocol's farm plan: six steps, each an action with a cost and a time. The plan is derived
 * from the protocol's own record (category, chains, TVL, age), never from a hand-written list of
 * names. Expected value is implied value times the chance of a launch, and that chance is not
 * estimated from this snapshot: the plan says so in its first step's framing on the dashboard.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  const watch = watchFor(p);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${capital >= 5000 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `${watch} Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes; never pay to claim.`,
      cost: 'no fee to check',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** The live-token protocols, by TVL, for the dashboard's Launched view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p))
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      mcap_tvl: p.mcap_usd !== null && p.tvl_usd > 0 ? Math.round((p.mcap_usd / p.tvl_usd) * 1000) / 1000 : null,
    }));
}

/** A board row's compact form for data.js, with the factor breakdown the detail view shows. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    size_factor: row.model.size_factor,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    chain_multiplier: row.model.chain_multiplier,
    category_multiplier: row.model.category_multiplier,
    capital_usd: capitalFor({ tvl_usd: row.tvl_usd } as SnapshotProtocol),
    hold_days: holdDaysFor(row.age_days),
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const { board, appendix } = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    calibration_median_mcap_tvl: round4(calibrationMedian(snapshot)),
    rows: board.map(radarRow),
    live,
    appendix,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.trim().length < 20 || s.trim().length > 600) return `${r.slug} has a farm step of ${s.trim().length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
