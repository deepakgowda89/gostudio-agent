export type MessageRole = 'user' | 'assistant';

export interface MediaFile {
  url: string;
  mimeType: string;
  role?: string;
}

export interface Artifact {
  id: string;
  files?: MediaFile[];
}

// Matches the fal Agent SDK's pending_inputs structure
export interface QuestionOption {
  id: string;
  label: string;
}

export interface PendingInput {
  id: string; // input_request_id
  question: string;
  type: 'clarification' | 'approval';
  // For clarification questions
  questions?: {
    question_id: string;
    text: string;
    multiple: boolean;
    allow_text: boolean;
    options: QuestionOption[];
  }[];
  // For approval
  target?: {
    item_id: string;
    revision: string;
  };
  accepted_answers?: string[];
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  artifacts?: Artifact[];
  pending_inputs?: PendingInput[];
  status?: 'loading' | 'streaming' | 'done' | 'error';
  responseId?: string;
  createdAt: number;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  falConversationId?: string;
  createdAt: number;
  updatedAt: number;
}

// API request/response shapes
export interface ChatRequest {
  prompt: string;
  conversationId: string;
  falConversationId?: string;
}

export interface ChatStreamEvent {
  type: 'progress' | 'done' | 'error';
  text?: string;
  artifacts?: Artifact[];
  pending_inputs?: PendingInput[];
  responseId?: string;
  falConversationId?: string;
  error?: string;
}

// Answer request shape
export interface AnswerRequest {
  responseId: string;
  inputRequestId: string;
  answerKind: 'clarification' | 'approval';
  // For clarification
  answers?: { question_id: string; selected_option_ids?: string[]; text?: string }[];
  // For approval
  decision?: 'approve' | 'reject';
  falConversationId?: string;
}
