import OpenAI, { toFile } from 'openai';
import type { Stream } from 'openai/streaming';
import type { ChatCompletionChunk } from 'openai/resources';

interface ChatPositionInput {
  fen: string;
  question: string;
  history?: { role: 'user' | 'assistant'; content: string }[];
}

type NvidiaParams = {
  model: string;
  messages: OpenAI.Chat.ChatCompletionMessageParam[];
  temperature?: number;
  top_p?: number;
  max_tokens?: number;
  stream: true;
  reasoning_budget?: number;
  chat_template_kwargs?: Record<string, unknown>;
};

export class LLMService {
  private client: OpenAI;
  private model: string;

  constructor() {
    this.client = new OpenAI({
      apiKey: process.env.NVIDIA_API_KEY!,
      baseURL: process.env.NVIDIA_BASE_URL ?? 'https://integrate.api.nvidia.com/v1',
    });
    this.model = process.env.NVIDIA_MODEL ?? 'nvidia/nemotron-3-ultra-550b-a55b';
  }

  private async createStream(params: NvidiaParams): Promise<Stream<ChatCompletionChunk>> {
    return this.client.chat.completions.create(params as any) as unknown as Stream<ChatCompletionChunk>;
  }

  async chatAboutPosition({ fen, question, history = [] }: ChatPositionInput): Promise<string> {
    const stream = await this.createStream({
      model: this.model,
      messages: [
        { role: 'system', content: `You are DeepChess, an expert chess coach. Current position FEN: ${fen}. Be concise and educational.` },
        ...history,
        { role: 'user', content: question },
      ],
      temperature: 0.6,
      top_p: 0.95,
      max_tokens: 1024,
      stream: true,
      reasoning_budget: 1024,
      chat_template_kwargs: { enable_thinking: true },
    });

    let result = '';
    for await (const chunk of stream) {
      result += chunk.choices[0]?.delta?.content ?? '';
    }
    return result;
  }

  async explainMove(fen: string, move: string, evalDelta: number): Promise<string> {
    const stream = await this.createStream({
      model: this.model,
      messages: [{
        role: 'user',
        content: `FEN: ${fen}\nMove: ${move}\nEval delta: ${evalDelta > 0 ? '+' : ''}${evalDelta} cp\n\nExplain this move in 2-3 sentences.`,
      }],
      temperature: 0.4,
      max_tokens: 256,
      stream: true,
    });

    let result = '';
    for await (const chunk of stream) {
      result += chunk.choices[0]?.delta?.content ?? '';
    }
    return result;
  }

  async generateGameSummary(blunders: number, mistakes: number, inaccuracies: number, opening: string): Promise<string> {
    const stream = await this.createStream({
      model: this.model,
      messages: [{
        role: 'user',
        content: `Opening: ${opening}\nBlunders: ${blunders}, Mistakes: ${mistakes}, Inaccuracies: ${inaccuracies}\n\nWrite a 3-4 sentence coaching summary.`,
      }],
      temperature: 0.5,
      max_tokens: 300,
      stream: true,
    });

    let result = '';
    for await (const chunk of stream) {
      result += chunk.choices[0]?.delta?.content ?? '';
    }
    return result;
  }

  async *streamChatAboutPosition({ fen, question, history = [] }: ChatPositionInput) {
    const stream = await this.createStream({
      model: this.model,
      messages: [
        { role: 'system', content: `You are DeepChess, an expert chess coach. Current position FEN: ${fen}.` },
        ...history,
        { role: 'user', content: question },
      ],
      temperature: 0.6,
      top_p: 0.95,
      max_tokens: 1024,
      stream: true,
      reasoning_budget: 1024,
      chat_template_kwargs: { enable_thinking: true },
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) yield content;
    }
  }
}
