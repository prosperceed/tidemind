import { z } from "zod";
import { AiFallbackReasonSchema, AiOriginSchema } from "./ai";
import { DataSourceSchema, IsoDateTimeSchema } from "./common";
import { VenueIdSchema, VenueKindSchema, VenueStatusSchema } from "./venues";

export const AdminRoleSchema = z.enum(["viewer", "operator", "owner"]);
export type AdminRole = z.infer<typeof AdminRoleSchema>;

/** Higher number, more power. Every check compares against these ranks. */
export const ADMIN_ROLE_RANK: Record<AdminRole, number> = { viewer: 1, operator: 2, owner: 3 };

export const AdminUserStatusSchema = z.enum(["active", "disabled"]);
export type AdminUserStatus = z.infer<typeof AdminUserStatusSchema>;

export const AdminEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: "Enter a valid email address" }).max(254));

/** At least 12 characters with letters and digits. Long passphrases are welcome. */
export const AdminPasswordSchema = z
  .string()
  .min(12, "Use at least 12 characters")
  .max(256, "Use at most 256 characters")
  .refine((value) => /[A-Za-z]/.test(value) && /\d/.test(value), "Include at least one letter and one digit");

export const AdminUserSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  name: z.string(),
  role: AdminRoleSchema,
  status: AdminUserStatusSchema,
  mustChangePassword: z.boolean(),
  lastLoginAt: IsoDateTimeSchema.nullable(),
  createdAt: IsoDateTimeSchema,
});
export type AdminUser = z.infer<typeof AdminUserSchema>;

export const AdminLoginRequestSchema = z.object({
  email: AdminEmailSchema,
  password: z.string().min(1, "Enter your password").max(256),
});
export type AdminLoginRequest = z.infer<typeof AdminLoginRequestSchema>;

export const AdminMeSchema = z.object({
  user: AdminUserSchema,
  sessionExpiresAt: IsoDateTimeSchema,
  storage: z.enum(["postgres", "memory"]),
});
export type AdminMe = z.infer<typeof AdminMeSchema>;

export const AdminChangePasswordRequestSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password").max(256),
    newPassword: AdminPasswordSchema,
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: "Choose a password you have not used here",
    path: ["newPassword"],
  });
export type AdminChangePasswordRequest = z.infer<typeof AdminChangePasswordRequestSchema>;

export const AdminOkSchema = z.object({ ok: z.literal(true) });

export const AuditActionSchema = z.enum([
  "auth.login",
  "auth.login_failed",
  "auth.logout",
  "account.password_changed",
  "venue.override_set",
  "venue.override_cleared",
  "ai.settings_updated",
  "ai.cache_cleared",
  "user.created",
  "user.role_changed",
  "user.disabled",
  "user.enabled",
  "user.password_reset",
]);
export type AuditAction = z.infer<typeof AuditActionSchema>;

export const AuditEntrySchema = z.object({
  id: z.string(),
  action: AuditActionSchema,
  actorEmail: z.string().nullable(),
  targetType: z.string().nullable(),
  targetId: z.string().nullable(),
  metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
  createdAt: IsoDateTimeSchema,
});
export type AuditEntry = z.infer<typeof AuditEntrySchema>;

export const AuditQuerySchema = z.object({
  action: AuditActionSchema.optional(),
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type AuditQuery = z.infer<typeof AuditQuerySchema>;

export const AuditPageSchema = z.object({
  items: z.array(AuditEntrySchema),
  nextBefore: z.number().int().nullable(),
});
export type AuditPage = z.infer<typeof AuditPageSchema>;

export const VenueOverrideSchema = z.object({
  status: VenueStatusSchema,
  reason: z.string(),
  updatedBy: z.string(),
  updatedAt: IsoDateTimeSchema,
});
export type VenueOverride = z.infer<typeof VenueOverrideSchema>;

export const AdminVenueSchema = z.object({
  id: VenueIdSchema,
  name: z.string(),
  kind: VenueKindSchema,
  adapterId: z.string(),
  adapterStatus: VenueStatusSchema,
  effectiveStatus: VenueStatusSchema,
  poolCount: z.number().int().nonnegative(),
  override: VenueOverrideSchema.nullable(),
});
export type AdminVenue = z.infer<typeof AdminVenueSchema>;

export const AdminVenueListSchema = z.object({ items: z.array(AdminVenueSchema) });

export const VenueOverrideRequestSchema = z
  .object({
    venueId: VenueIdSchema,
    status: VenueStatusSchema.nullable(),
    reason: z.string().trim().max(280).default(""),
  })
  .refine((value) => value.status === null || value.reason.length >= 3, {
    message: "Say why, so other admins understand the change",
    path: ["reason"],
  });
export type VenueOverrideRequest = z.infer<typeof VenueOverrideRequestSchema>;

export const AiRuntimeSettingsSchema = z.object({
  modelCallsEnabled: z.boolean(),
  rateLimitPerMinute: z.number().int().min(1).max(600),
});
export type AiRuntimeSettings = z.infer<typeof AiRuntimeSettingsSchema>;

export const AiRequestLogSchema = z.object({
  id: z.string(),
  agent: z.string(),
  origin: AiOriginSchema,
  provider: z.string(),
  model: z.string().nullable(),
  fallbackReason: AiFallbackReasonSchema.nullable(),
  latencyMs: z.number().int().nonnegative(),
  createdAt: IsoDateTimeSchema,
});
export type AiRequestLog = z.infer<typeof AiRequestLogSchema>;

export const AdminAiStateSchema = z.object({
  settings: AiRuntimeSettingsSchema,
  providers: z.array(
    z.object({
      id: z.string(),
      configured: z.boolean(),
      models: z.object({ fast: z.string().nullable(), reasoning: z.string().nullable() }),
    }),
  ),
  activeChain: z.array(z.string()),
  cache: z.object({
    kind: z.enum(["memory", "postgres"]),
    entries: z.number().int().nonnegative(),
    hits: z.number().int().nonnegative(),
    misses: z.number().int().nonnegative(),
  }),
  recentRequests: z.array(AiRequestLogSchema),
});
export type AdminAiState = z.infer<typeof AdminAiStateSchema>;

export const AdminCacheClearedSchema = z.object({ cleared: z.number().int().nonnegative() });

export const AdminOverviewSchema = z.object({
  version: z.string(),
  dataSource: DataSourceSchema,
  storage: z.enum(["postgres", "memory"]),
  database: z.object({ reachable: z.boolean(), latencyMs: z.number().nonnegative().nullable() }),
  venues: z.object({
    active: z.number().int().nonnegative(),
    degraded: z.number().int().nonnegative(),
    offline: z.number().int().nonnegative(),
    overridden: z.number().int().nonnegative(),
  }),
  ai: z.object({
    modelCallsEnabled: z.boolean(),
    chain: z.array(z.string()),
    cacheEntries: z.number().int().nonnegative(),
    requests24h: z.object({
      model: z.number().int().nonnegative(),
      cache: z.number().int().nonnegative(),
      fallback: z.number().int().nonnegative(),
    }),
  }),
  admins: z.object({
    active: z.number().int().nonnegative(),
    disabled: z.number().int().nonnegative(),
  }),
  recentActivity: z.array(AuditEntrySchema),
});
export type AdminOverview = z.infer<typeof AdminOverviewSchema>;

export const AdminUserListSchema = z.object({ items: z.array(AdminUserSchema) });

export const AdminCreateUserRequestSchema = z.object({
  email: AdminEmailSchema,
  name: z.string().trim().min(1, "Enter a name").max(80),
  role: AdminRoleSchema,
});
export type AdminCreateUserRequest = z.infer<typeof AdminCreateUserRequestSchema>;

export const AdminUpdateUserRequestSchema = z
  .object({
    id: z.uuid(),
    role: AdminRoleSchema.optional(),
    status: AdminUserStatusSchema.optional(),
  })
  .refine((value) => value.role !== undefined || value.status !== undefined, {
    message: "Change the role, the status, or both",
  });
export type AdminUpdateUserRequest = z.infer<typeof AdminUpdateUserRequestSchema>;

export const AdminUserIdRequestSchema = z.object({ id: z.uuid() });

/** Returned once, when an account is created or its password reset. Never stored in clear. */
export const AdminTemporaryPasswordSchema = z.object({
  user: AdminUserSchema,
  temporaryPassword: z.string().min(16),
});
export type AdminTemporaryPassword = z.infer<typeof AdminTemporaryPasswordSchema>;
