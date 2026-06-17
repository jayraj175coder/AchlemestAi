/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string;
  role: 'user' | 'admin';
  createdAt: string;
}

export interface Chat {
  id: string;
  title: string;
  userId: string;
  model: string;
  isShared: boolean;
  rating?: 'like' | 'dislike';
  summary?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  chatId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  responseTimeMs?: number;
  isRegenerated?: boolean;
  createdAt: string;
}

export interface Memory {
  id: string;
  userId: string;
  content: string; // The extracted fact about the user
  sourceMessageId?: string;
  category: 'preference' | 'project' | 'general' | 'technical';
  isAIGenerated: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  action: string; // e.g., 'AUTH_SUCCESS', 'SESSION_CREATE', 'STREAM_SSE_START', 'RATE_LIMIT_WARN', 'MEM_EXTRACTED'
  userId: string;
  details: string;
  ip: string;
  status: 'info' | 'success' | 'warn' | 'error';
  createdAt: string;
}

export interface TokenUsage {
  id: string;
  date: string; // YYYY-MM-DD
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  model: string;
}

// REST DTOs and API responses
export interface AuthState {
  user: User | null;
  sessionToken: string | null;
}

export interface ChatSessionResponse {
  chat: Chat;
  messages: Message[];
}

export interface AnalyticsSummary {
  totalChats: number;
  totalMessages: number;
  totalTokens: number;
  avgResponseTimeMs: number;
  tokensByDay: { date: string; prompt: number; completion: number }[];
  modelDistribution: { name: string; count: number }[];
  responseTimes: { label: string; ms: number }[];
  auditLogsCount: number;
}
