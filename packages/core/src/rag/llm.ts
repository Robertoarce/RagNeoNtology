export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface CompletionResult {
  text: string;
  model: string;
  usage?: { promptTokens: number; completionTokens: number };
}

export interface LlmProvider {
  readonly name: string;
  readonly model: string;
  complete(messages: ChatMessage[], options?: { temperature?: number; maxTokens?: number }): Promise<CompletionResult>;
}

/** Any OpenAI-compatible chat completions endpoint (OpenAI, Azure, Groq, Ollama, vLLM). */
export class OpenAiCompatibleProvider implements LlmProvider {
  readonly name = 'openai-compatible';

  constructor(
    private readonly options: { baseUrl: string; apiKey: string; model: string },
  ) {}

  get model(): string {
    return this.options.model;
  }

  async complete(messages: ChatMessage[], options: { temperature?: number; maxTokens?: number } = {}): Promise<CompletionResult> {
    const response = await fetch(`${this.options.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${this.options.apiKey}`,
      },
      body: JSON.stringify({
        model: this.options.model,
        messages,
        temperature: options.temperature ?? 0.15,
        max_tokens: options.maxTokens ?? 700,
      }),
    });
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`LLM request failed (${response.status}): ${body.slice(0, 300)}`);
    }
    const payload = (await response.json()) as {
      choices: Array<{ message: { content: string } }>;
      usage?: { prompt_tokens: number; completion_tokens: number };
    };
    const text = payload.choices?.[0]?.message?.content?.trim() ?? '';
    return {
      text,
      model: this.options.model,
      usage: payload.usage
        ? { promptTokens: payload.usage.prompt_tokens, completionTokens: payload.usage.completion_tokens }
        : undefined,
    };
  }
}

export interface LlmInfo {
  configured: boolean;
  provider: string;
  model: string;
  reason?: string;
}

/** Resolves an LLM from the environment, or reports precisely why there is none. */
export function createLlm(env: NodeJS.ProcessEnv = process.env): { llm: LlmProvider | null; info: LlmInfo } {
  const apiKey = env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return {
      llm: null,
      info: {
        configured: false,
        provider: 'extractive',
        model: 'none',
        reason:
          'No OPENAI_API_KEY set. Answers are composed extractively from graph facts and document sentences, with the same citations.',
      },
    };
  }
  const model = env.LLM_MODEL?.trim() || 'gpt-4o-mini';
  const baseUrl = env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1';
  return {
    llm: new OpenAiCompatibleProvider({ baseUrl, apiKey, model }),
    info: { configured: true, provider: 'openai-compatible', model },
  };
}
