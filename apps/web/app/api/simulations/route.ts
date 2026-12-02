import { defineHandler } from "@/server/http/handler";
import { ApiFailure } from "@/server/http/errors";
import { currentSnapshot } from "@/server/market";
import { runBacktest } from "@/server/data/services/simulator";

export const POST = defineHandler("runBacktest", async ({ body, network, signal }) => {
  const snapshot = await currentSnapshot(network, signal);
  if (!snapshot.adapters.has(body.baselineVenueId)) {
    throw new ApiFailure("NOT_FOUND", `Unknown baseline venue: ${body.baselineVenueId}`);
  }
  const result = runBacktest(snapshot, body);
  if (!result) throw new ApiFailure("NOT_FOUND", "No route exists for this pair with the selected venues");
  return { source: snapshot.context.source, data: result };
});
