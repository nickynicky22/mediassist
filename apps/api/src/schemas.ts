import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .min(3)
  .max(190)
  .email()
  .transform((value) => value.toLowerCase());

export const passwordSchema = z.string().min(12).max(128);
export const usernameSchema = z.string().trim().min(2).max(60);
export const invitationCodeSchema = z.string().trim().min(8).max(64);
export const conversationIdSchema = z.string().regex(/^\d{1,20}$/, "Identifiant invalide.");

export const registerSchema = z.object({
  invitation_code: invitationCodeSchema,
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const refreshSchema = z.object({
  refresh_token: z.string().min(20).max(512),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(512),
  new_password: passwordSchema,
});

export const mfaCodeSchema = z.object({
  code: z.string().trim().min(6).max(20),
});

export const mfaVerifySchema = z.object({
  challenge_token: z.string().min(20).max(2048),
  code: z.string().trim().min(6).max(20),
});

export const consentSchema = z.object({
  document_type: z.enum(["medical_disclaimer", "privacy_policy", "terms"]),
  document_version: z.string().trim().min(1).max(20),
});

export const chatSchema = z.object({
  conversation_id: conversationIdSchema.nullish(),
  client_message_id: z.string().trim().min(1).max(64),
  message: z.string().trim().min(2).max(2000),
});

export const historyQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().max(512).optional(),
});

export const conversationParamsSchema = z.object({
  id: conversationIdSchema,
});

export const conversationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  before: z.string().max(512).optional(),
});

export const feedbackSchema = z.object({
  message_id: conversationIdSchema,
  rating: z.enum(["helpful", "not_helpful"]),
  comment: z.string().trim().max(1000).optional(),
});

export const profileUpdateSchema = z
  .object({
    username: usernameSchema.optional(),
    current_password: z.string().min(1).max(128).optional(),
    new_password: passwordSchema.optional(),
  })
  .refine((value) => value.username !== undefined || value.new_password !== undefined, {
    message: "Aucune modification fournie.",
  });

export const deleteAccountSchema = z.object({
  password: z.string().min(1).max(128),
  confirmation: z.literal("SUPPRIMER"),
});

export const adminListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const adminUsageQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date attendue au format YYYY-MM-DD.")
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(100),
});

export const adminInvitationSchema = z.object({
  email: emailSchema.optional(),
  expires_in_days: z.coerce.number().int().min(1).max(30).default(7),
});

export const adminUserStatusSchema = z.object({
  status: z.enum(["active", "suspended"]),
});

export const adminMfaResetSchema = z.object({
  // Re-authentification de l'administrateur : un jeton volé ne suffit pas.
  password: z.string().min(1).max(128),
  confirmation: z.literal("REINITIALISER"),
});

export const adminAiConfigSchema = z
  .object({
    ai_enabled: z.boolean().optional(),
    ai_mode: z.enum(["simulated", "real"]).optional(),
    ai_model: z.string().trim().max(64).nullable().optional(),
    ai_temperature: z.number().min(0).max(1).optional(),
    daily_question_quota: z.coerce.number().int().min(1).max(200).optional(),
  })
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: "Aucune configuration fournie.",
  });
