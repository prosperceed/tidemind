import "server-only";
import { Account, Asset as StellarAsset, Keypair, Memo, Networks, Operation, Transaction, TransactionBuilder } from "@stellar/stellar-base";
import {
  EXECUTABLE_VENUES,
  MAX_SWAP_FEE_BPS,
  type Asset,
  type AssetId,
  type Network,
  type RouteCandidate,
  type SwapCheck,
  type SwapConfig,
  type SwapPreparation,
  type SwapPrepareRequest,
  type SwapResult,
  type SwapSubmitRequest,
} from "@tidemind/schemas";
import { getServerEnv, swapsMisconfiguration } from "../env";
import { ApiFailure } from "../http/errors";
import { currentSnapshot } from "../market";
import { quoteRoutes } from "../data/router/fixture-router";
import { HorizonError, type AccountDetails, type HorizonClient } from "../data/live/horizon-client";
import { fromStroops, lessBps, mulDivDown, toStroops } from "./amounts";
import { rememberPreparation, takePreparation } from "./preparations";

/** Bounds for the per-operation network fee, in stroops. */
const MIN_OP_FEE = 100;
const MAX_OP_FEE = 100_000;
/** Base reserve on Stellar, in stroops (0.5 XLM). */
const BASE_RESERVE = 5_000_000n;

type Balance = AccountDetails["balances"][number];

export function swapConfig(network: Network): SwapConfig {
  const env = getServerEnv();
  const misconfigured = swapsMisconfiguration(env) !== null;
  const enabled = env.SWAPS_ENABLED && !misconfigured && network === "mainnet";
  return {
    enabled,
    reason: !env.SWAPS_ENABLED ? "disabled" : misconfigured ? "misconfigured" : network !== "mainnet" ? "network" : null,
    network,
    feeBps: env.SWAP_FEE_BPS,
    maxFeeBps: MAX_SWAP_FEE_BPS,
    venues: [...EXECUTABLE_VENUES],
  };
}

function toStellarAsset(asset: Asset): StellarAsset {
  if (asset.kind === "native" || !asset.issuer) return StellarAsset.native();
  return new StellarAsset(asset.code, asset.issuer);
}

function findBalance(account: AccountDetails, asset: Asset): Balance | undefined {
  if (asset.kind === "native" || !asset.issuer) return account.balances.find((balance) => balance.asset_type === "native");
  return account.balances.find((balance) => balance.asset_code === asset.code && balance.asset_issuer === asset.issuer);
}

/** What `account` can spend of `asset` now: balance less selling liabilities and, for XLM, the reserve. */
function spendable(account: AccountDetails, asset: Asset): bigint {
  const balance = findBalance(account, asset);
  if (!balance) return 0n;
  let available = toStroops(balance.balance) - toStroops(balance.selling_liabilities ?? "0");
  if (asset.kind === "native") {
    const entries = 2n + BigInt(account.subentry_count) + BigInt(account.num_sponsoring) - BigInt(account.num_sponsored);
    available -= entries * BASE_RESERVE;
  }
  return available > 0n ? available : 0n;
}

/** Room left under the trustline limit, or null when there is no trustline. XLM has no limit. */
function receivable(account: AccountDetails, asset: Asset): bigint | null {
  if (asset.kind === "native") return null;
  const balance = findBalance(account, asset);
  if (!balance) return -1n;
  return toStroops(balance.limit ?? "0") - toStroops(balance.balance) - toStroops(balance.buying_liabilities ?? "0");
}

function canHold(account: AccountDetails | null, asset: Asset): boolean {
  if (!account) return false;
  return asset.kind === "native" || findBalance(account, asset) !== undefined;
}

function horizonOf(context: { horizon: HorizonClient | null }): HorizonClient {
  if (!context.horizon) throw new ApiFailure("NOT_CONFIGURED", "Swaps need live mainnet data. Set TIDEMIND_DATA_SOURCE=live.");
  return context.horizon;
}

function requireSwaps(network: Network) {
  const config = swapConfig(network);
  if (config.reason === "disabled") throw new ApiFailure("NOT_CONFIGURED", "Swaps are turned off on this server. Set SWAPS_ENABLED=true to allow them.");
  if (config.reason === "misconfigured") {
    throw new ApiFailure("NOT_CONFIGURED", `Swaps are not set up correctly on this server: ${swapsMisconfiguration(getServerEnv())}.`);
  }
  if (config.reason === "network") throw new ApiFailure("BAD_REQUEST", "Swaps run on mainnet only: testnet has no real market to trade against.");
}

function routePath(route: RouteCandidate, legIndex: number): AssetId[] {
  const hops = route.legs[legIndex]?.hops ?? [];
  return hops.slice(0, -1).map((hop) => hop.assetOut);
}

function upstream(error: unknown): never {
  if (error instanceof HorizonError) throw new ApiFailure("UPSTREAM_UNAVAILABLE", "Stellar is not reachable right now. Try again shortly.");
  throw error;
}

/**
 * Builds the unsigned transaction for one quoted route: one Classic path
 * payment per leg (the network executes them atomically, all or nothing),
 * each with a minimum received, plus a payment of the Tidemind fee when
 * one applies. The server never signs; the wallet does.
 */
export async function prepareSwap(input: { address: string; network: Network; body: SwapPrepareRequest; signal?: AbortSignal; now?: Date }): Promise<SwapPreparation> {
  const { address, network, body, signal } = input;
  const now = input.now ?? new Date();
  requireSwaps(network);
  const env = getServerEnv();

  const snapshot = await currentSnapshot(network, signal);
  const horizon = horizonOf(snapshot.context);
  const quote = quoteRoutes(snapshot, body.quote);
  const route = quote.routes.find((candidate) => candidate.id === body.routeId);
  if (!route) throw new ApiFailure("CONFLICT", "That route is no longer available at current prices. Quote again.");

  const assetById = new Map(snapshot.context.assets.map((asset) => [asset.id, asset]));
  const asset = (id: AssetId): Asset => {
    const found = assetById.get(id);
    if (!found) throw new ApiFailure("NOT_FOUND", `Unknown asset: ${id}`);
    return found;
  };
  const from = asset(quote.request.from);
  const to = asset(quote.request.to);
  const slippageBps = quote.request.slippageBps;

  const [account, treasury, feeStats] = await Promise.all([
    horizon.account(address, signal),
    env.SWAP_FEE_BPS > 0 && env.SWAP_FEE_TREASURY && env.SWAP_FEE_TREASURY !== address ? horizon.account(env.SWAP_FEE_TREASURY, signal) : Promise.resolve(null),
    horizon.feeStats(signal),
  ]).catch(upstream);

  // Fee in the input asset, rounded down. Waived when the treasury could not receive it.
  const amountIn = toStroops(quote.request.amount);
  let feeStroops = 0n;
  let waived: SwapPreparation["fee"]["waived"] = null;
  if (env.SWAP_FEE_BPS === 0 || !env.SWAP_FEE_TREASURY || env.SWAP_FEE_TREASURY === address) {
    waived = "no-fee";
  } else if (!canHold(treasury, from)) {
    waived = "treasury-cannot-hold";
  } else {
    feeStroops = mulDivDown(amountIn, BigInt(env.SWAP_FEE_BPS), 10_000n);
    if (feeStroops === 0n) waived = "too-small";
  }
  const netIn = amountIn - feeStroops;

  // Split the net input across legs in the quoted proportions; the last leg takes the remainder.
  const quotedIn = route.legs.map((leg) => toStroops(leg.amountIn));
  const quotedTotal = quotedIn.reduce((sum, value) => sum + value, 0n);
  let assigned = 0n;
  const legs = route.legs.map((leg, index) => {
    const isLast = index === route.legs.length - 1;
    const send = isLast ? netIn - assigned : mulDivDown(netIn, quotedIn[index] ?? 0n, quotedTotal);
    assigned += send;
    // Output scaled down with the input. Price impact shrinks with size, so this is conservative.
    const expected = mulDivDown(toStroops(leg.amountOut), send, quotedIn[index] || 1n);
    return {
      sendAmount: send,
      path: routePath(route, index),
      venues: [...new Set(leg.hops.map((hop) => hop.venueId))],
      expectedOut: expected,
      minOut: lessBps(expected, slippageBps),
    };
  });
  const expectedOut = legs.reduce((sum, leg) => sum + leg.expectedOut, 0n);
  const minOut = legs.reduce((sum, leg) => sum + leg.minOut, 0n);

  const opCount = legs.length + (feeStroops > 0n ? 1 : 0);
  const opFee = Math.min(MAX_OP_FEE, Math.max(MIN_OP_FEE, feeStats.baseFee, feeStats.p70));
  const networkFee = BigInt(opFee * opCount);

  const checks: SwapCheck[] = [];
  const executable = route.venues.every((venue) => (EXECUTABLE_VENUES as readonly string[]).includes(venue));
  checks.push(
    executable
      ? { id: "venues", status: "pass", message: "Every hop is on the SDEX or a Classic pool, which a Stellar path payment can execute." }
      : { id: "venues", status: "fail", message: "This route uses a Soroban venue. Only SDEX and Classic pool routes can be executed today." },
  );
  checks.push(
    legs.every((leg) => leg.sendAmount > 0n && leg.minOut > 0n)
      ? { id: "route", status: "pass", message: `Quoted again just now; each leg fails rather than return less than its minimum (${slippageBps / 100}% slippage).` }
      : { id: "route", status: "fail", message: "The amount is too small to split across this route. Try a larger amount." },
  );
  if (!account) {
    checks.push({ id: "account", status: "fail", message: "This account does not exist on mainnet yet. Fund it with XLM first." });
  } else {
    checks.push({ id: "account", status: "pass", message: "Account found on mainnet." });
    const needed = amountIn + (from.kind === "native" ? networkFee : 0n);
    const available = spendable(account, from);
    checks.push(
      available >= needed
        ? { id: "balance", status: "pass", message: `Enough ${from.code} to pay ${fromStroops(amountIn)} plus fees.` }
        : { id: "balance", status: "fail", message: `You can spend ${fromStroops(available)} ${from.code}, and this swap needs ${fromStroops(needed)}${from.kind === "native" ? " including the network fee and the reserve your account must keep" : ""}.` },
    );
    if (from.kind !== "native" && spendable(account, asset("xlm")) < networkFee) {
      checks.push({ id: "balance", status: "fail", message: "Not enough XLM to pay the network fee." });
    }
    const room = receivable(account, to);
    if (room !== null && room < 0n) {
      checks.push({ id: "trustline", status: "fail", message: `Your account has no trustline for ${to.code}. Add one in your wallet, then try again.` });
    } else if (room !== null && room < expectedOut) {
      checks.push({ id: "trustline", status: "fail", message: `Your ${to.code} trustline limit leaves room for ${fromStroops(room)}, less than this swap returns.` });
    } else {
      checks.push({ id: "trustline", status: "pass", message: to.kind === "native" ? "XLM needs no trustline." : `Your account can receive ${to.code}.` });
    }
  }
  if (route.warnings.length > 0) {
    checks.push({ id: "warnings", status: "warn", message: `Route warnings: ${route.warnings.join(", ")}. Check the price impact before signing.` });
  }
  const canSubmit = checks.every((check) => check.status !== "fail");

  const expiresAt = new Date(now.getTime() + body.deadlineSeconds * 1000);
  const passphrase = Networks.PUBLIC;
  let xdr: string | null = null;
  let preparationId = "0".repeat(64);
  if (canSubmit && account) {
    const builder = new TransactionBuilder(new Account(address, account.sequence), { fee: String(opFee), networkPassphrase: passphrase })
      .setTimebounds(0, Math.floor(expiresAt.getTime() / 1000))
      .addMemo(Memo.text("tidemind swap"));
    for (const leg of legs) {
      builder.addOperation(
        Operation.pathPaymentStrictSend({
          sendAsset: toStellarAsset(from),
          sendAmount: fromStroops(leg.sendAmount),
          destination: address,
          destAsset: toStellarAsset(to),
          destMin: fromStroops(leg.minOut),
          path: leg.path.map((id) => toStellarAsset(asset(id))),
        }),
      );
    }
    if (feeStroops > 0n && env.SWAP_FEE_TREASURY) {
      builder.addOperation(Operation.payment({ destination: env.SWAP_FEE_TREASURY, asset: toStellarAsset(from), amount: fromStroops(feeStroops) }));
    }
    const transaction = builder.build();
    xdr = transaction.toXDR();
    preparationId = transaction.hash().toString("hex");
    await rememberPreparation(preparationId, address, expiresAt.getTime(), now.getTime());
  }

  return {
    preparationId,
    xdr,
    networkPassphrase: passphrase,
    network,
    source: address,
    from: from.id,
    to: to.id,
    amountIn: fromStroops(amountIn),
    fee: { bps: env.SWAP_FEE_BPS, amount: fromStroops(feeStroops), asset: from.id, treasury: env.SWAP_FEE_TREASURY ?? null, waived },
    legs: legs.map((leg) => ({
      sendAmount: fromStroops(leg.sendAmount),
      path: leg.path,
      venues: leg.venues,
      expectedOut: fromStroops(leg.expectedOut),
      minOut: fromStroops(leg.minOut),
    })),
    expectedOut: fromStroops(expectedOut),
    minOut: fromStroops(minOut),
    slippageBps,
    priceImpactBps: route.priceImpactBps,
    networkFeeXlm: fromStroops(networkFee),
    expiresAt: expiresAt.toISOString(),
    checks,
    canSubmit,
  };
}

const RESULT_MESSAGES: Record<string, string> = {
  op_under_dest_min: "The price moved past your slippage limit, so nothing was swapped. Quote again.",
  op_too_few_offers: "There is not enough liquidity on this path any more. Nothing was swapped. Quote again.",
  op_underfunded: "Your balance was too low when the swap ran. Nothing was swapped.",
  op_no_trust: "A trustline is missing for one of the assets. Nothing was swapped.",
  op_line_full: "Your trustline limit is too low to receive this amount. Nothing was swapped.",
  op_no_destination: "The fee account does not exist. Nothing was swapped.",
  tx_too_late: "The transaction expired before it reached the network. Nothing was swapped. Prepare it again.",
  tx_bad_seq: "Your account was used by another transaction in the meantime. Prepare the swap again.",
  tx_insufficient_balance: "Not enough XLM to pay the network fee. Nothing was swapped.",
  tx_bad_auth: "The wallet signature was not accepted by the network.",
};

/** Relays a transaction this server prepared, once the user's wallet has signed it. */
export async function submitSwap(input: { address: string; network: Network; body: SwapSubmitRequest; signal?: AbortSignal; now?: Date }): Promise<SwapResult> {
  const { address, network, body, signal } = input;
  requireSwaps(network);

  let transaction: Transaction;
  try {
    const parsed = TransactionBuilder.fromXDR(body.signedXdr, Networks.PUBLIC);
    if (!(parsed instanceof Transaction)) throw new Error("fee bump");
    transaction = parsed;
  } catch {
    throw new ApiFailure("VALIDATION_FAILED", "That is not a signed Stellar transaction");
  }

  const hash = transaction.hash();
  if (hash.toString("hex") !== body.preparationId || transaction.source !== address) {
    throw new ApiFailure("FORBIDDEN", "This transaction is not the one prepared for your wallet");
  }
  const signer = Keypair.fromPublicKey(address);
  if (!transaction.signatures.some((signature) => signer.verify(hash, signature.signature()))) {
    throw new ApiFailure("VALIDATION_FAILED", "The transaction is not signed by your wallet");
  }
  if (!(await takePreparation(body.preparationId, address, (input.now ?? new Date()).getTime()))) {
    throw new ApiFailure("CONFLICT", "This swap expired or was already submitted. Prepare it again.");
  }

  const snapshot = await currentSnapshot(network, signal);
  const horizon = horizonOf(snapshot.context);
  const outcome = await horizon.submitTransaction(body.signedXdr, signal).catch((error: unknown) => {
    if (error instanceof HorizonError) {
      throw new ApiFailure(
        "UPSTREAM_UNAVAILABLE",
        `Stellar did not confirm the swap in time. It may still go through: check transaction ${hash.toString("hex")} in your wallet before trying again.`,
      );
    }
    throw error;
  });
  if (!outcome.ok) {
    const code = outcome.operations.find((op) => op !== "op_success") ?? outcome.transaction ?? "unknown";
    throw new ApiFailure("TRANSACTION_FAILED", RESULT_MESSAGES[code] ?? `The network rejected the swap (${code}). Nothing was swapped.`, {
      details: [
        { path: "transaction", message: outcome.transaction ?? "unknown" },
        ...outcome.operations.map((op, index) => ({ path: `operations.${index}`, message: op })),
      ],
    });
  }
  return { hash: outcome.hash, ledger: outcome.ledger, transactionUrl: `${horizon.baseUrl}/transactions/${outcome.hash}` };
}
