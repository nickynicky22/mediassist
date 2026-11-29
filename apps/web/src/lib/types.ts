export type UserRole = "patient" | "admin";

export interface User {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  status: "active" | "suspended";
  created_at: string | null;
}

export interface Session {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: User;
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
