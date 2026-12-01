import {
  splitPairId,
  type LimitUsage,
  type PnlPoint,
  type QuoteLevel,
  type QuotingSimulation,
  type QuotingSimulationRequest,
  type QuotingState,
  type QuotingStrategyInfo,
} from "@tidemind/schemas";
import { canonicalJson } from "@tidemind/ai";
import { hashString, round, seededRandom } from "../random";
import { usdPrice, type MarketSnapshot } from "../snapshot";
import { listPairHealth } from "./pairs";

export const QUOTING_STRATEGIES: QuotingStrategyInfo[] = [
  {
    id: "symmetric-spread",
    name: "Symmetric spread",
    description: "Quotes the same distance either side of mid. Simple and predictable, but lets inventory drift with flow.",
  },
  {
    id: "inventory-skew",
    name: "Inventory skew",
    description: "Shifts both quotes away from the side you are long, so fills pull inventory back toward neutral.",
  },
  {
    id: "volatility-band",
    name: "Volatility band",
    description: "Widens the spread when recent price movement is high and tightens it when the market is calm.",
  },
];

const STEPS = 96;
const STEP_MINUTES = 15;

export function getQuotingState(snapshot: MarketSnapshot): QuotingState {
  const pairs = listPairHealth(snapshot)
    .sort((a, b) => a.healthScore - b.healthScore)
    .map((pair) => pair.pairId);
  const defaultPair = pairs.find((pair) => pair === "usdc~ngnc") ?? pairs[0] ?? "xlm~usdc";
  return {
    mode: "simulation",
    strategies: QUOTING_STRATEGIES,
    pairs,
    defaults: {
      strategy: {
        strategyId: "inventory-skew",
        pairId: defaultPair,
        baseSpreadBps: 60,
        levels: 3,
        levelSpacingBps: 15,
        orderSizeUsd: 250,
        skewFactor: 0.5,
      },
      limits: {
        maxInventoryUsd: 5_000,
        maxSkewPct: 60,
        maxDailyLossUsd: 150,
        maxOrderUsd: 500,
        minSpreadBps: 20,
        maxSpreadBps: 250,
        killSwitch: false,
      },
    },
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Simulates one day of quoting on fixture prices. Every risk limit is
 * enforced here, before any quote is produced, and nothing leaves the
 * simulator. The quoting agent will only ever propose inputs to this.
 */
export function simulateQuoting(snapshot: MarketSnapshot, request: QuotingSimulationRequest): QuotingSimulation {
  const { strategy, limits } = request;
  const { base, quote } = splitPairId(strategy.pairId);
  const startMid = usdPrice(snapshot, base) / usdPrice(snapshot, quote);
  const quoteUsd = usdPrice(snapshot, quote);
  const seed = hashString(canonicalJson(request));
  const random = seededRandom(seed);

  const spreadBps = clamp(strategy.baseSpreadBps, limits.minSpreadBps, limits.maxSpreadBps);
  const orderUsd = Math.min(strategy.orderSizeUsd, limits.maxOrderUsd);

  let mid = startMid;
  let inventoryBase = 0;
  let inventoryQuote = 0;
  let pnl = 0;
  let fills = 0;
  let halted = limits.killSwitch;
  let vol = 0.002;
  const series: PnlPoint[] = [];
  const startTime = snapshot.now.getTime() - STEPS * STEP_MINUTES * 60_000;

  const inventoryUsd = () => inventoryBase * mid * quoteUsd;
  const effectiveSpread = () =>
    clamp(strategy.strategyId === "volatility-band" ? spreadBps * (1 + vol * 150) : spreadBps, limits.minSpreadBps, limits.maxSpreadBps);

  for (let step = 0; step < STEPS; step += 1) {
    const move = (random() - 0.5) * 2 * vol;
    vol = clamp(vol * (1 + (random() - 0.5) * 0.3), 0.0005, 0.01);
    const before = inventoryUsd();
    mid *= 1 + move;
    pnl += inventoryUsd() - before;

    if (!halted) {
      const spread = effectiveSpread();
      const skew = inventoryUsd() / limits.maxInventoryUsd;
      const tilt = strategy.strategyId === "inventory-skew" ? skew * strategy.skewFactor : 0;
      const fillChance = clamp(0.35 * (40 / spread), 0.02, 0.6);
      const orderBase = orderUsd / quoteUsd / mid;

      const canBuy = inventoryUsd() + orderUsd <= limits.maxInventoryUsd && skew * 100 < limits.maxSkewPct;
      const canSell = inventoryUsd() - orderUsd >= -limits.maxInventoryUsd && -skew * 100 < limits.maxSkewPct;

      if (canBuy && random() < fillChance * (1 - tilt)) {
        inventoryBase += orderBase;
        inventoryQuote -= orderBase * mid * (1 - spread / 20_000);
        pnl += (orderUsd * spread) / 20_000;
        fills += 1;
      }
      if (canSell && random() < fillChance * (1 + tilt)) {
        inventoryBase -= orderBase;
        inventoryQuote += orderBase * mid * (1 + spread / 20_000);
        pnl += (orderUsd * spread) / 20_000;
        fills += 1;
      }
      if (pnl <= -limits.maxDailyLossUsd) halted = true;
    }

    series.push({
      t: new Date(startTime + (step + 1) * STEP_MINUTES * 60_000).toISOString(),
      pnlUsd: round(pnl, 2),
      inventoryUsd: round(inventoryUsd(), 2),
    });
  }

  const finalSpread = effectiveSpread();
  const skewPct = (inventoryUsd() / limits.maxInventoryUsd) * 100;
  const tilt = strategy.strategyId === "inventory-skew" ? (skewPct / 100) * strategy.skewFactor : 0;
  const quotes: QuoteLevel[] = halted
    ? []
    : Array.from({ length: strategy.levels }, (_, i) => i).flatMap((i) => {
        const distance = finalSpread / 2 + i * strategy.levelSpacingBps;
        const shift = tilt * finalSpread;
        return [
          { side: "bid" as const, level: i + 1, price: mid * (1 - (distance + shift) / 10_000), sizeUsd: round(orderUsd, 2), spreadBps: round(distance * 2, 1) },
          { side: "ask" as const, level: i + 1, price: mid * (1 + (distance - shift) / 10_000), sizeUsd: round(orderUsd, 2), spreadBps: round(distance * 2, 1) },
        ];
      });

  const limitUsage: LimitUsage[] = [
    { key: "maxInventoryUsd", used: round(Math.abs(inventoryUsd()), 2), max: limits.maxInventoryUsd, breached: Math.abs(inventoryUsd()) > limits.maxInventoryUsd },
    { key: "maxSkewPct", used: round(Math.abs(skewPct), 1), max: limits.maxSkewPct, breached: Math.abs(skewPct) > limits.maxSkewPct },
    { key: "maxDailyLossUsd", used: round(Math.max(0, -pnl), 2), max: limits.maxDailyLossUsd, breached: -pnl >= limits.maxDailyLossUsd },
    { key: "maxOrderUsd", used: round(strategy.orderSizeUsd, 2), max: limits.maxOrderUsd, breached: strategy.orderSizeUsd > limits.maxOrderUsd },
    {
      key: "spreadBand",
      used: strategy.baseSpreadBps,
      max: limits.maxSpreadBps,
      breached: strategy.baseSpreadBps < limits.minSpreadBps || strategy.baseSpreadBps > limits.maxSpreadBps,
    },
  ];

  return {
    mode: "simulation",
    runId: `qs-${seed.toString(36)}`,
    position: {
      pairId: strategy.pairId,
      midPrice: mid,
      inventoryBase: round(inventoryBase, 7),
      inventoryQuote: round(inventoryQuote, 7),
      inventoryUsd: round(inventoryUsd(), 2),
      skewPct: round(skewPct, 1),
      pnlUsd: round(pnl, 2),
      fills24h: fills,
      quotes,
      limitUsage,
      halted,
    },
    pnlSeries: series,
  };
}
