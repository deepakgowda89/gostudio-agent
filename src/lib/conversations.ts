import { Conversation, ChatMessage } from '@/types';
import { v4 as uuidv4 } from 'uuid';

const STORAGE_KEY = 'gostudio_conversations';

export function loadConversations(): Conversation[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Conversation[];
  } catch {
    return [];
  }
}

export function saveConversations(convs: Conversation[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(convs));
}

export function createConversation(): Conversation {
  return {
    id: uuidv4(),
    title: 'New conversation',
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export function updateConversation(
  convs: Conversation[],
  id: string,
  patch: Partial<Conversation>
): Conversation[] {
  return convs.map((c) =>
    c.id === id ? { ...c, ...patch, updatedAt: Date.now() } : c
  );
}

export function addMessage(
  convs: Conversation[],
  conversationId: string,
  message: ChatMessage
): Conversation[] {
  return convs.map((c) => {
    if (c.id !== conversationId) return c;
    // Auto-title from first user message
    const title =
      c.messages.length === 0 && message.role === 'user'
        ? message.text.slice(0, 50) + (message.text.length > 50 ? '…' : '')
        : c.title;
    return {
      ...c,
      title,
      messages: [...c.messages, message],
      updatedAt: Date.now(),
    };
  });
}

export function patchLastAssistantMessage(
  convs: Conversation[],
  conversationId: string,
  patch: Partial<ChatMessage>
): Conversation[] {
  return convs.map((c) => {
    if (c.id !== conversationId) return c;
    const msgs = [...c.messages];
    const lastIdx = msgs.length - 1;
    if (lastIdx >= 0 && msgs[lastIdx].role === 'assistant') {
      msgs[lastIdx] = { ...msgs[lastIdx], ...patch };
    }
    return { ...c, messages: msgs, updatedAt: Date.now() };
  });
}

export function deleteConversation(
  convs: Conversation[],
  id: string
): Conversation[] {
  return convs.filter((c) => c.id !== id);
}
