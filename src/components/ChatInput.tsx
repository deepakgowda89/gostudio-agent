'use client';

import { useRef, useEffect, KeyboardEvent } from 'react';

interface ChatInputProps {
  value: string;
  onChange: (val: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  placeholder?: string;
}

export default function ChatInput({
  value,
  onChange,
  onSubmit,
  disabled,
  placeholder = 'Describe what you want to create…',
}: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  }, [value]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!disabled && value.trim()) onSubmit();
    }
  };

  return (
    <div className="relative flex items-end gap-2 px-4 py-3 border border-[var(--border)]
      rounded-2xl bg-[var(--surface-2)] focus-within:border-[var(--accent)] transition-colors"
    >
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        rows={1}
        placeholder={placeholder}
        className="flex-1 resize-none bg-transparent text-sm text-[var(--text)]
          placeholder-[var(--text-muted)] outline-none leading-relaxed
          disabled:opacity-50"
        style={{ maxHeight: 160, overflowY: 'auto' }}
      />
      <button
        onClick={onSubmit}
        disabled={disabled || !value.trim()}
        title="Send (Enter)"
        className="shrink-0 w-8 h-8 rounded-xl flex items-center justify-center
          bg-[var(--accent)] hover:bg-[var(--accent-hover)]
          disabled:opacity-30 disabled:cursor-not-allowed
          transition-all"
      >
        {disabled ? (
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="white"
            strokeWidth="2"
            className="animate-spin"
          >
            <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" strokeLinecap="round" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="white">
            <path d="M22 2L11 13M22 2L15 22l-4-9-9-4 20-7z" stroke="white" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
    </div>
  );
}
