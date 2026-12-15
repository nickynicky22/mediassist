export type UserRole = "patient" | "admin";

export type UserStatus = "active" | "suspended" | "deleted";

export type UrgencyLevel = "none" | "information" | "consultation" | "urgent" | "emergency";

export type DocumentType = "medical_disclaimer" | "privacy_policy" | "terms";

export type FeedbackRating = "helpful" | "not_helpful";

export type DemoMode = "free" | "quick";

export interface PublicUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  status: Exclude<UserStatus, "deleted">;
  created_at: string | null;
  email_verified_at: string | null;
  mfa_enabled: boolean;
  demo: boolean;
  demo_mode: DemoMode | null;
}

export interface AuthContext {
  userId: string;
  role: UserRole;
  demo: boolean;
  demoMode: DemoMode | null;
  demoSessionId: string | null;
}
