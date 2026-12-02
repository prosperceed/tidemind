import * as insightWriterV1 from "./insight-writer/v1";
import * as routeExplainerV1 from "./route-explainer/v1";

/**
 * Active prompt per agent. To ship a new version, add a sibling file
 * (for example route-explainer/v2.ts), point the registry at it, and run
 * the evals. The version string is part of every cache key, so old cached
 * outputs are never served for a new prompt.
 */
export const prompts = {
  routeExplainer: routeExplainerV1,
  insightWriter: insightWriterV1,
} as const;
