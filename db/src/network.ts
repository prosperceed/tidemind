import net from "node:net";

const ATTEMPT_TIMEOUT_MS = 2_000;

/**
 * Node's fetch races IPv6 and IPv4 ("Happy Eyeballs") but gives each attempt
 * only 250 ms by default. On networks without IPv6 and with slow links, every
 * attempt is cut off before the IPv4 connect completes and the Neon driver
 * reports "fetch failed". A longer per-attempt timeout keeps dual-stack
 * behavior and lets slow IPv4 connections finish.
 */
export function allowSlowConnections(): void {
  if (net.getDefaultAutoSelectFamilyAttemptTimeout() < ATTEMPT_TIMEOUT_MS) {
    net.setDefaultAutoSelectFamilyAttemptTimeout(ATTEMPT_TIMEOUT_MS);
  }
}
