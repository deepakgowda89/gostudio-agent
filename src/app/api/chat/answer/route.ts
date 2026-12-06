import { NextRequest } from 'next/server';
import { createFalClient } from '@fal-ai/client';
import { AnswerRequest, ChatStreamEvent, Artifact, PendingInput } from '@/types';

export const runtime = 'nodejs';
export const maxDuration = 300;

function encode(event: ChatStreamEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

// Map raw pending_inputs from fal SDK into our PendingInput type
function mapPendingInputs(raw: unknown[]): PendingInput[] {
  return raw.map((p: unknown) => {
    const pi = p as Record<string, unknown>;
    return {
      id: (pi.id as string) ?? '',
      question: (pi.question as string) ?? '',
      type: (pi.type as 'clarification' | 'approval') ?? 'clarification',
      questions: pi.questions as PendingInput['questions'],
      target: pi.target as PendingInput['target'],
      accepted_answers: pi.accepted_answers as string[],
    };
  });
}

function mapArtifacts(raw: unknown[]): Artifact[] {
  return raw.map((a: unknown) => {
    const art = a as Record<string, unknown>;
    const files = (art.files as { url: string; content_type?: string; role?: string }[]) ?? [];
    return {
      id: (art.id as string) ?? '',
      files: files.map((f) => ({
        url: f.url,
        mimeType: f.content_type ?? '',
        role: f.role,
      })),
    };
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as AnswerRequest;
  const { responseId, inputRequestId, answerKind, answers, decision, falConversationId } = body;

  if (!responseId || !inputRequestId) {
    return new Response(
      JSON.stringify({ error: 'responseId and inputRequestId are required' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  if (!process.env.FAL_KEY) {
    return new Response(JSON.stringify({ error: 'FAL_KEY is not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const agent = createFalClient({ credentials: process.env.FAL_KEY }).agent;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: ChatStreamEvent) => {
        controller.enqueue(new TextEncoder().encode(encode(event)));
      };

      try {
        // Build the answer object according to the SDK spec
        const answerBody =
          answerKind === 'approval'
            ? {
                input_request_id: inputRequestId,
                answer: { kind: 'approval' as const, decision: decision ?? ('approve' as 'approve' | 'reject') },
              }
            : {
                input_request_id: inputRequestId,
                answer: {
                  kind: 'answers' as const,
                  answers: (answers ?? []).map((a) => ({
                    question_id: a.question_id,
                    selected_option_ids: a.selected_option_ids ?? [],
                    ...(a.text !== undefined ? { text: a.text } : {}),
                  })),
                },
              };

        await agent.responses.answer(responseId, answerBody);

        for await (const response of agent.responses.stream(responseId, {
          timeoutMs: 5 * 60 * 1000,
        })) {
          const r = response as unknown as Record<string, unknown>;
          const artifacts = mapArtifacts((r.artifacts as unknown[]) ?? []);
          const pending_inputs = mapPendingInputs((r.pending_inputs as unknown[]) ?? []);
          const fal = r.fal as Record<string, unknown> | undefined;

          const isDone =
            r.status === 'completed' ||
            r.status === 'failed' ||
            r.status === 'cancelled' ||
            ((r.pending_inputs as unknown[])?.length ?? 0) > 0;

          send({
            type: isDone ? 'done' : 'progress',
            text: (r.output_text as string) ?? '',
            artifacts,
            pending_inputs,
            responseId: r.id as string,
            falConversationId: (fal?.conversation_id as string) ?? falConversationId,
          });

          if (isDone) break;
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Unknown error occurred';
        send({ type: 'error', error: message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
