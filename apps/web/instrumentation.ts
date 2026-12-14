export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getServerEnv, swapsMisconfiguration } = await import("./server/env");
    let env;
    try {
      env = getServerEnv();
    } catch (error) {
      // Keep the server up: API routes answer NOT_CONFIGURED and name the
      // settings to fix, instead of every request failing with a bare 500.
      console.error(`[tidemind] ${error instanceof Error ? error.message : "invalid server environment"}`);
      return;
    }
    const providers = env.GROQ_API_KEY ? "groq" : env.OLLAMA_BASE_URL ? "ollama" : "mock";
    console.info(`[tidemind] env ok, data source: ${env.TIDEMIND_DATA_SOURCE}, primary AI provider: ${providers}`);
    const swapsProblem = swapsMisconfiguration(env);
    if (swapsProblem) console.warn(`[tidemind] swaps are off: ${swapsProblem}`);
    if (env.TIDEMIND_DATA_SOURCE === "live") {
      const { warmLiveMarket } = await import("./server/market");
      warmLiveMarket();
    }
  }
}
