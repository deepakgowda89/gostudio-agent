'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import Sidebar from '@/components/Sidebar';
import ChatMessage from '@/components/ChatMessage';
import ChatInput from '@/components/ChatInput';
import {
  Conversation,
  ChatMessage as ChatMessageType,
  ChatStreamEvent,
  AnswerRequest,
} from '@/types';
import {
  loadConversations,
  saveConversations,
  createConversation,
  updateConversation,
  addMessage,
  patchLastAssistantMessage,
  deleteConversation,
} from '@/lib/conversations';

// AnswerPayload is what ChatMessage emits; map it to AnswerRequest for the API
interface AnswerPayload {
  responseId: string;
  inputRequestId: string;
  answerKind: 'clarification' | 'approval';
  answers?: { question_id: string; selected_option_ids?: string[]; text?: string }[];
  decision?: 'approve' | 'reject';
}

export default function HomePage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Load from localStorage on mount
  useEffect(() => {
    const stored = loadConversations();
    if (stored.length > 0) {
      setConversations(stored);
      setActiveId(stored[0].id);
    } else {
      const fresh = createConversation();
      setConversations([fresh]);
      setActiveId(fresh.id);
    }
  }, []);

  // Persist to localStorage whenever conversations change
  useEffect(() => {
    if (conversations.length > 0) {
      saveConversations(conversations);
    }
  }, [conversations]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversations, activeId]);

  const activeConv = conversations.find((c) => c.id === activeId) ?? null;

  const handleNew = useCallback(() => {
    const conv = createConversation();
    setConversations((prev) => [conv, ...prev]);
    setActiveId(conv.id);
    setSidebarOpen(false);
  }, []);

  const handleSelect = useCallback((id: string) => {
    setActiveId(id);
    setSidebarOpen(false);
  }, []);

  const handleDelete = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const updated = deleteConversation(prev, id);
        if (id === activeId) {
          if (updated.length > 0) {
            setActiveId(updated[0].id);
          } else {
            const fresh = createConversation();
            setActiveId(fresh.id);
            return [fresh];
          }
        }
        return updated;
      });
    },
    [activeId]
  );

  const streamResponse = useCallback(
    async (
      url: string,
      body: Record<string, unknown>,
      conversationId: string
    ) => {
      abortRef.current = new AbortController();
      setIsStreaming(true);

      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: abortRef.current.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error(`HTTP ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split('\n\n');
          buffer = chunks.pop() ?? '';

          for (const chunk of chunks) {
            const line = chunk.trim();
            if (!line.startsWith('data: ')) continue;
            try {
              const event: ChatStreamEvent = JSON.parse(line.slice(6));
              handleStreamEvent(event, conversationId);
            } catch {
              // Malformed JSON — skip
            }
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
        setConversations((prev) =>
          patchLastAssistantMessage(prev, conversationId, {
            status: 'error',
            text: 'Something went wrong. Please try again.',
          })
        );
      } finally {
        setIsStreaming(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const handleStreamEvent = useCallback(
    (event: ChatStreamEvent, conversationId: string) => {
      if (event.type === 'error') {
        setConversations((prev) =>
          patchLastAssistantMessage(prev, conversationId, {
            status: 'error',
            text: event.error ?? 'An error occurred.',
          })
        );
        return;
      }

      const patch: Partial<ChatMessageType> = {
        text: event.text ?? '',
        artifacts: event.artifacts,
        pending_inputs: event.pending_inputs,
        responseId: event.responseId,
        status: event.type === 'done' ? 'done' : 'streaming',
      };

      setConversations((prev) => {
        let updated = patchLastAssistantMessage(prev, conversationId, patch);
        if (event.falConversationId) {
          updated = updateConversation(updated, conversationId, {
            falConversationId: event.falConversationId,
          });
        }
        return updated;
      });
    },
    []
  );

  const handleSend = useCallback(async () => {
    if (!input.trim() || isStreaming || !activeId) return;

    const prompt = input.trim();
    setInput('');

    const conv = conversations.find((c) => c.id === activeId);
    const falConversationId = conv?.falConversationId;

    const userMsg: ChatMessageType = {
      id: uuidv4(),
      role: 'user',
      text: prompt,
      status: 'done',
      createdAt: Date.now(),
    };

    const assistantMsg: ChatMessageType = {
      id: uuidv4(),
      role: 'assistant',
      text: '',
      status: 'loading',
      createdAt: Date.now(),
    };

    setConversations((prev) => {
      let updated = addMessage(prev, activeId, userMsg);
      updated = addMessage(updated, activeId, assistantMsg);
      return updated;
    });

    await streamResponse(
      '/api/chat/stream',
      { prompt, conversationId: activeId, falConversationId },
      activeId
    );
  }, [input, isStreaming, activeId, conversations, streamResponse]);

  const handleAnswer = useCallback(
    async (payload: AnswerPayload) => {
      if (!activeId) return;

      const conv = conversations.find((c) => c.id === activeId);
      const falConversationId = conv?.falConversationId;

      const assistantMsg: ChatMessageType = {
        id: uuidv4(),
        role: 'assistant',
        text: '',
        status: 'loading',
        createdAt: Date.now(),
      };

      setConversations((prev) => addMessage(prev, activeId, assistantMsg));

      const reqBody: AnswerRequest = {
        responseId: payload.responseId,
        inputRequestId: payload.inputRequestId,
        answerKind: payload.answerKind,
        answers: payload.answers,
        decision: payload.decision,
        falConversationId,
      };

      await streamResponse(
        '/api/chat/answer',
        reqBody as unknown as Record<string, unknown>,
        activeId
      );
    },
    [activeId, conversations, streamResponse]
  );

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    if (activeId) {
      setConversations((prev) =>
        patchLastAssistantMessage(prev, activeId, { status: 'done' })
      );
    }
    setIsStreaming(false);
  }, [activeId]);

  const messages = activeConv?.messages ?? [];

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--bg)]">
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        onSelect={handleSelect}
        onNew={handleNew}
        onDelete={handleDelete}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex flex-col flex-1 min-w-0 h-full">
        {/* Top bar */}
        <header className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border)] shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="md:hidden p-1.5 rounded-md hover:bg-[var(--surface-2)] text-[var(--text-muted)]"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
            </svg>
          </button>

          <div className="flex-1 min-w-0">
            <h1 className="text-sm font-medium truncate text-[var(--text)]">
              {activeConv?.title ?? 'GoStudio Agent'}
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              AI creative agent · images & video
            </p>
          </div>

          {isStreaming && (
            <button
              onClick={handleStop}
              className="text-xs px-2.5 py-1 rounded-lg border border-[var(--border)]
                text-[var(--text-muted)] hover:text-red-400 hover:border-red-400/40 transition-colors"
            >
              Stop
            </button>
          )}
        </header>

        {/* Messages */}
        <main className="flex-1 overflow-y-auto px-4 py-6">
          <div className="max-w-2xl mx-auto">
            {messages.length === 0 ? (
              <EmptyState onPrompt={(p) => setInput(p)} />
            ) : (
              messages.map((msg) => (
                <ChatMessage
                  key={msg.id}
                  message={msg}
                  onAnswer={handleAnswer}
                />
              ))
            )}
            <div ref={messagesEndRef} />
          </div>
        </main>

        {/* Input */}
        <footer className="shrink-0 px-4 py-4 border-t border-[var(--border)]">
          <div className="max-w-2xl mx-auto">
            <ChatInput
              value={input}
              onChange={setInput}
              onSubmit={handleSend}
              disabled={isStreaming}
            />
            <p className="text-center text-xs text-[var(--text-muted)] mt-2">
              Powered by fal Agent SDK · images and video may take 30–60 s
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}

function EmptyState({ onPrompt }: { onPrompt: (p: string) => void }) {
  const examples = [
    'Generate a cinematic product photo of a glass bottle with blue liquid',
    'Create a short looping video of ocean waves at sunset',
    'Make a portrait of an astronaut on Mars with dramatic lighting',
    'Generate a logo for a coffee brand called "Drift"',
  ];

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center gap-6">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-2xl font-bold text-white shadow-lg">
        G
      </div>
      <div>
        <h2 className="text-xl font-semibold text-[var(--text)] mb-1">
          What would you like to create?
        </h2>
        <p className="text-sm text-[var(--text-muted)] max-w-sm">
          Describe a scene, style, or concept and the agent will generate images or video for you.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg">
        {examples.map((ex) => (
          <button
            key={ex}
            onClick={() => onPrompt(ex)}
            className="text-left px-3 py-2.5 rounded-xl text-xs text-[var(--text-muted)]
              bg-[var(--surface-2)] border border-[var(--border)]
              hover:border-[var(--accent)]/40 hover:text-[var(--text)]
              transition-all leading-snug"
          >
            {ex}
          </button>
        ))}
      </div>
    </div>
  );
}
