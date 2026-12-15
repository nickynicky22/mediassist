export type UserRole = "patient" | "admin";

export type DemoMode = "free" | "quick";

export interface User {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  status: "active" | "suspended";
  created_at: string | null;
  email_verified_at: string | null;
  mfa_enabled: boolean;
  demo: boolean;
  demo_mode: DemoMode | null;
}

export interface MfaChallenge {
  mfa_required: true;
  challenge_token: string;
  expires_in: number;
}

export interface MfaSetup {
  secret: string;
  otpauth_url: string;
}

export interface Session {
  access_token: string;
  expires_in: number;
  user: User;
}

export interface AdminUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  status: "active" | "suspended";
  created_at: string | null;
  last_login_at: string | null;
  locked_until: string | null;
}

export interface AdminMetrics {
  users_total: number;
  users_active: number;
  users_suspended: number;
  conversations_total: number;
  messages_total: number;
  questions_today: number;
  emergencies_7d: number;
  messages_blocked: number;
  sources_approved: number;
}

export interface AdminInvitation {
  code: string;
  email: string | null;
  expires_at: string;
  email_sent: boolean;
}

export interface AdminUsage {
  date: string;
  items: Array<{
    user_id: string;
    username: string;
    email: string;
    request_count: number;
  }>;
}

export interface AdminLog {
  id: string;
  actor_id: string | null;
  actor_username: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string | null;
}

export interface AdminAiConfig {
  ai_enabled: boolean;
  ai_mode: "simulated" | "real";
  ai_model: string | null;
  ai_temperature: number;
  daily_question_quota: number;
  prompt_version: string;
}

export type Urgency = "none" | "information" | "consultation" | "urgent" | "emergency";

export interface AnswerSection {
  title: string;
  content: string;
}

export interface Source {
  label: string;
  title: string;
  publisher: string;
  url: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  summary: string | null;
  sections: AnswerSection[];
  urgency: Urgency;
  created_at: string | null;
  sources?: Source[];
}

export interface ChatResponse {
  conversation_id: string;
  user_message: Message;
  assistant_message: Message;
  sources: Source[];
  urgency: Urgency;
  medical_disclaimer: { version: string; text: string };
  emergency_numbers: string[];
  ai_called: boolean;
  usage: { questions_remaining_today: number };
}

export interface ConversationSummary {
  id: string;
  title: string;
  updated_at: string | null;
  message_count: number;
}

export interface HistoryResponse {
  items: ConversationSummary[];
  next_cursor: string | null;
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
}

export interface Consent {
  document_type: "medical_disclaimer" | "privacy_policy" | "terms";
  title: string;
  current_version: string;
  accepted_version: string | null;
  accepted_at: string | null;
  text: string;
}

export interface FeedbackRating {
  rating: "helpful" | "not_helpful";
}
