import { z } from "zod";
import { DataSourceSchema, IsoDateTimeSchema, NetworkSchema } from "./common";

export const NetworkQuerySchema = z.object({
  network: NetworkSchema.default("testnet"),
});
export type NetworkQuery = z.infer<typeof NetworkQuerySchema>;

export const NetworkInfoSchema = z.object({
  network: NetworkSchema,
  passphrase: z.string().min(1),
  horizonUrl: z.url().nullable(),
  rpcUrl: z.url().nullable(),
  dataSource: DataSourceSchema,
  checkedAt: IsoDateTimeSchema,
});
export type NetworkInfo = z.infer<typeof NetworkInfoSchema>;

export const HealthSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  version: z.string().min(1),
  dataSource: DataSourceSchema,
  ai: z.object({
    providers: z.array(z.string()),
    cache: z.enum(["memory", "postgres"]),
  }),
});
export type Health = z.infer<typeof HealthSchema>;
