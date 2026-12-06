'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ChatMessage as ChatMessageType, PendingInput } from '@/types';

interface AnswerPayload {
  responseId: string;
  inputRequestId: string;
  answerKind: 'clarification' | 'approval';
  answers?: { question_id: string; selected_option_ids?: string[]; text?: string }[];
  decision?: 'approve' | 'reject';
}

interface ChatMessageProps {
  message: ChatMessageType;
  onAnswer?: (payload: AnswerPayload) => void;
}

export default function ChatMessage({ message, onAnswer }: ChatMessageProps) {
  const isUser = message.role === 'user';
  const isLoading = message.status === 'loading';
  const isStreaming = message.status === 'streaming';

  return (
    <div className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      {!isUser && (
        <div className="shrink-0 w-7 h-7 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-xs font-bold text-white mt-0.5">
          G
        </div>
      )}

      <div className={`max-w-[80%] flex flex-col gap-2 ${isUser ? 'items-end' : 'items-start'}`}>
        {/* Text bubble */}
        {(message.text || isLoading) && (
          <div
            className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
              isUser
                ? 'bg-[var(--accent)] text-white rounded-tr-sm'
                : 'bg-[var(--surface-2)] text-[var(--text)] rounded-tl-sm'
            }`}
          >
            {isLoading ? (
              <ThinkingDots />
            ) : (
              <span className={isStreaming ? 'streaming-cursor' : ''}>
                {message.text}
              </span>
            )}
          </div>
        )}

        {/* Media artifacts */}
        {message.artifacts && message.artifacts.length > 0 && (
          <div className="flex flex-col gap-2 w-full">
            {message.artifacts.map((artifact) =>
              (artifact.files ?? []).map((file, fi) => (
                <MediaCard
                  key={`${artifact.id}-${fi}`}
                  url={file.url}
                  mimeType={file.mimeType}
                />
              ))
            )}
          </div>
        )}

        {/* Error state */}
        {message.status === 'error' && (
          <div className="px-4 py-2.5 rounded-2xl rounded-tl-sm text-sm
            bg-red-500/10 border border-red-500/20 text-red-400">
            {message.text || 'Something went wrong. Please try again.'}
          </div>
        )}

        {/* Pending questions / approvals */}
        {message.pending_inputs &&
          message.pending_inputs.length > 0 &&
          message.responseId && (
            <div className="flex flex-col gap-2 w-full">
              {message.pending_inputs.map((pi) => (
                <PendingInputCard
                  key={pi.id}
                  input={pi}
                  responseId={message.responseId!}
                  onAnswer={onAnswer}
                />
              ))}
            </div>
          )}
      </div>

      {isUser && (
        <div className="shrink-0 w-7 h-7 rounded-full bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-center text-xs text-[var(--text-muted)] mt-0.5">
          U
        </div>
      )}
    </div>
  );
}

function ThinkingDots() {
  return (
    <div className="flex gap-1 items-center h-4">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-1.5 h-1.5 rounded-full bg-[var(--text-muted)]"
          style={{ animation: `pulse-dot 1.2s ease-in-out ${i * 0.2}s infinite` }}
        />
      ))}
    </div>
  );
}

function MediaCard({ url, mimeType }: { url: string; mimeType: string }) {
  const isVideo =
    mimeType.startsWith('video/') || /\.(mp4|webm|mov|avi)(\?|$)/i.test(url);
  const isImage =
    mimeType.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|avif)(\?|$)/i.test(url);

  if (isVideo) {
    return (
      <div className="rounded-xl overflow-hidden border border-[var(--border)] bg-black">
        <video
          src={url}
          controls
          className="w-full max-h-80 object-contain"
          preload="metadata"
        />
        <div className="flex items-center justify-between px-3 py-1.5 bg-[var(--surface-2)]">
          <span className="text-xs text-[var(--text-muted)]">Generated video</span>
          <a
            href={url}
            download
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-[var(--accent)] hover:underline"
          >
            Download
          </a>
        </div>
      </div>
    );
  }

  if (isImage) {
    return (
      <div className="rounded-xl overflow-hidden border border-[var(--border)]">
        <div className="relative w-full" style={{ aspectRatio: '1 / 1', maxWidth: 480 }}>
          <Image
            src={url}
            alt="Generated image"
            fill
            className="object-contain"
            unoptimized
          />
        </div>
        <div className="flex items-center justify-between px-3 py-1.5 bg-[var(--surface-2)]">
          <span className="text-xs text-[var(--text-muted)]">Generated image</span>
          <a
            href={url}
            download
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-[var(--accent)] hover:underline"
          >
            Open full size
          </a>
        </div>
      </div>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--surface-2)]
        border border-[var(--border)] text-sm text-[var(--accent)] hover:underline"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
      </svg>
      View generated file
    </a>
  );
}

function PendingInputCard({
  input,
  responseId,
  onAnswer,
}: {
  input: PendingInput;
  responseId: string;
  onAnswer?: (payload: AnswerPayload) => void;
}) {
  const [textValue, setTextValue] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const submitApproval = (decision: 'approve' | 'reject') => {
    setSubmitted(true);
    onAnswer?.({
      responseId,
      inputRequestId: input.id,
      answerKind: 'approval',
      decision,
    });
  };

  const submitText = () => {
    if (!textValue.trim()) return;
    setSubmitted(true);
    // For simple free-text answers with no question_id, use a generic structure
    onAnswer?.({
      responseId,
      inputRequestId: input.id,
      answerKind: 'clarification',
      answers: [{ question_id: 'q1', text: textValue }],
    });
  };

  if (submitted) {
    return (
      <div className="px-3 py-2 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text-muted)]">
        Answer submitted ✓
      </div>
    );
  }

  const isApproval = input.type === 'approval';

  return (
    <div className="rounded-xl border border-[var(--accent)]/30 bg-[var(--surface-2)] p-3 flex flex-col gap-2">
      <p className="text-sm text-[var(--text)]">{input.question}</p>

      {isApproval ? (
        <div className="flex gap-2">
          <button
            onClick={() => submitApproval('approve')}
            className="flex-1 py-1.5 rounded-lg text-sm bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] transition-colors"
          >
            Approve
          </button>
          <button
            onClick={() => submitApproval('reject')}
            className="flex-1 py-1.5 rounded-lg text-sm bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
          >
            Decline
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => { e.preventDefault(); submitText(); }}
          className="flex gap-2"
        >
          <input
            value={textValue}
            onChange={(e) => setTextValue(e.target.value)}
            placeholder="Your answer…"
            className="flex-1 px-3 py-1.5 rounded-lg text-sm bg-[var(--bg)] border border-[var(--border)]
              text-[var(--text)] placeholder-[var(--text-muted)] outline-none
              focus:border-[var(--accent)] transition-colors"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg text-sm bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] transition-colors"
          >
            Send
          </button>
        </form>
      )}
    </div>
  );
}
