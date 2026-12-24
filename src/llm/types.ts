export type ToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } };
export type AssistantMessage = { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] };
export type ChatMessage =
  | { role: 'system' | 'user'; content: string }
  | AssistantMessage
  | { role: 'tool'; tool_call_id: string; content: string };
export type ToolDef = { type: 'function'; function: { name: string; description: string; parameters: object } };
export type ChatRequest = { messages: ChatMessage[]; tools?: ToolDef[] };
export type ChatResponse = { message: AssistantMessage; freeCallsLeft: number | null };
export type LlmClient = (req: ChatRequest, signal?: AbortSignal) => Promise<ChatResponse>;

export type LimitReason = 'visitor' | 'global' | 'upstream';
export class LimitError extends Error {
  name = 'LimitError';
  constructor(public reason: LimitReason) {
    super(reason);
  }
}
