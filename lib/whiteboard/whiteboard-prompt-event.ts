'use client';

export const WHITEBOARD_PROMPT_EVENT = 'kalaiscope:whiteboard-prompt';

export interface WhiteboardPromptDetail {
  readonly prompt: string;
}

let lastDispatchedAt = 0;

/**
 * Trigger a live teacher whiteboard sketch from anywhere inside the classroom stage.
 */
export function dispatchWhiteboardPrompt(prompt: string): void {
  if (typeof window === 'undefined' || !prompt.trim()) return;
  const now = Date.now();
  if (now - lastDispatchedAt < 1000) return;
  lastDispatchedAt = now;
  window.dispatchEvent(
    new CustomEvent<WhiteboardPromptDetail>(WHITEBOARD_PROMPT_EVENT, {
      detail: { prompt },
    }),
  );
}

/**
 * Subscribe to whiteboard sketch requests dispatched from the empty board studio.
 */
export function subscribeWhiteboardPrompt(handler: (prompt: string) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (event: Event) => {
    const custom = event as CustomEvent<WhiteboardPromptDetail | undefined>;
    const prompt = custom.detail?.prompt?.trim();
    if (prompt) handler(prompt);
  };
  window.addEventListener(WHITEBOARD_PROMPT_EVENT, listener);
  return () => window.removeEventListener(WHITEBOARD_PROMPT_EVENT, listener);
}

export function buildWhiteboardSketchPrompt(
  kind: 'diagram' | 'derivation',
  topicTitle?: string,
): string {
  const topic = topicTitle?.trim() || 'this topic';
  return kind === 'diagram'
    ? `Please use the whiteboard to draw a clear labeled visual diagram explaining ${topic}.`
    : `Please use the whiteboard to walk through a step-by-step derivation and breakdown of ${topic}.`;
}
