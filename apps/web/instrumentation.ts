export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getServerEnv } = await import("./server/env");
    const env = getServerEnv();
    const providers = env.GROQ_API_KEY ? "groq" : env.OLLAMA_BASE_URL ? "ollama" : "mock";
    console.info(`[tidemind] env ok, data source: ${env.TIDEMIND_DATA_SOURCE}, primary AI provider: ${providers}`);
    if (env.TIDEMIND_DATA_SOURCE === "live") {
      const { warmLiveMarket } = await import("./server/market");
      warmLiveMarket();
    }
  }
}
