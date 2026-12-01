import { describe, expect, it } from "vitest";
import { MemoryAiCache, cacheKey, canonicalJson } from "../src";

describe("canonicalJson", () => {
  it("ignores key order and undefined values", () => {
    expect(canonicalJson({ b: 1, a: [2, { d: 1, c: undefined }] })).toBe(canonicalJson({ a: [2, { d: 1 }], b: 1 }));
  });
});

describe("cacheKey", () => {
  it("changes with the prompt version", async () => {
    const input = { pair: "xlm~usdc" };
    expect(await cacheKey("route-explainer", "v1", input)).not.toBe(await cacheKey("route-explainer", "v2", input));
  });

  it("is stable for equal inputs", async () => {
    expect(await cacheKey("a", "v1", { x: 1, y: 2 })).toBe(await cacheKey("a", "v1", { y: 2, x: 1 }));
  });
});

describe("MemoryAiCache", () => {
  it("expires entries after their TTL", async () => {
    let now = 0;
    const cache = new MemoryAiCache({ now: () => now });
    await cache.set("k", "value", 10);
    expect(await cache.get("k")).toBe("value");
    now = 10_001;
    expect(await cache.get("k")).toBeNull();
  });

  it("evicts the least recently used entry when full", async () => {
    const cache = new MemoryAiCache({ maxEntries: 2 });
    await cache.set("a", 1, 60);
    await cache.set("b", 2, 60);
    await cache.get("a");
    await cache.set("c", 3, 60);
    expect(await cache.get("b")).toBeNull();
    expect(await cache.get("a")).toBe(1);
    expect(cache.size).toBe(2);
  });

  it("counts hits and misses and clears", async () => {
    const cache = new MemoryAiCache();
    await cache.set("a", 1, 60);
    await cache.get("a");
    await cache.get("missing");
    expect(await cache.stats()).toEqual({ entries: 1, hits: 1, misses: 1 });
    expect(await cache.clear()).toBe(1);
    expect((await cache.stats()).entries).toBe(0);
  });
});
