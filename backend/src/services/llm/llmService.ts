import OpenAI from 'openai';
import type { Stream } from 'openai/streaming';
import type { ChatCompletionChunk, ChatCompletionMessageParam } from 'openai/resources';

interface ChatInput {
  messages: ChatCompletionMessageParam[];
  systemPrompt?: string;
  maxTokens?: number;
  temperature?: number;
}

interface PositionChatInput {
  fen?: string | null;
  question: string;
  history?: { role: 'user' | 'assistant'; content: string }[];
}

interface SupercoachInput {
  question: string;
  history?: { role: 'user' | 'assistant'; content: string }[];
  stats: {
    elo: number;
    eloDeltaWeek: number;
    puzzleAccuracy: number;
    puzzlesSolved: number;
    streakCurrent: number;
  };
  weekPerformance: {
    total: number;
    wins: number;
    losses: number;
    draws: number;
    avgAccuracy: number;
  };
  lastGames: {
    botId: string;
    status: string;
    playerColor: string;
    movesCount: number;
    accuracy: number | null;
    opening: string;
  }[];
}

export class LLMService {
  private client: OpenAI;
  private model: string;

  constructor() {
    this.client = new OpenAI({
      apiKey: process.env.NVIDIA_API_KEY!,
      baseURL: process.env.NVIDIA_BASE_URL ?? 'https://integrate.api.nvidia.com/v1',
    });
    this.model = process.env.NVIDIA_MODEL ?? 'nvidia/llama-3.1-nemotron-ultra-253b-v1';
  }

  // ── Core streaming generator ──────────────────────────────────────────────

  private async *stream({ messages, systemPrompt, maxTokens = 1024, temperature = 0.6 }: ChatInput) {
    const allMessages: ChatCompletionMessageParam[] = systemPrompt
      ? [{ role: 'system', content: systemPrompt }, ...messages]
      : messages;

    const stream = await this.client.chat.completions.create({
      model: this.model,
      messages: allMessages,
      temperature,
      top_p: 0.95,
      max_tokens: maxTokens,
      stream: true,
    } as any) as unknown as Stream<ChatCompletionChunk>;

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) yield content;
    }
  }

  // ── Collect full response ─────────────────────────────────────────────────

  private async collect(input: ChatInput): Promise<string> {
    let result = '';
    for await (const chunk of this.stream(input)) result += chunk;
    return result.trim();
  }

  // ── Public: unified chat (position or general) ────────────────────────────

  async chat({ fen, question, history = [] }: PositionChatInput): Promise<string> {
    const systemPrompt = fen
      ? `You are DeepChess, an expert chess coach and analyst. The current board position in FEN notation is:\n${fen}\n\nAnalyze this position and answer the user's question concisely and educationally. Use chess notation where helpful.`
      : `You are DeepChess, an expert chess coach. Answer the user's chess questions concisely and educationally.`;

    return this.collect({
      systemPrompt,
      messages: [
        ...history.map((h) => ({ role: h.role, content: h.content } as ChatCompletionMessageParam)),
        { role: 'user', content: question },
      ],
      maxTokens: 1024,
      temperature: 0.6,
    });
  }

  async *streamChat({ fen, question, history = [] }: PositionChatInput) {
    const systemPrompt = fen
      ? `You are DeepChess, an expert chess coach. Current position FEN: ${fen}. Be concise and educational.`
      : `You are DeepChess, an expert chess coach. Answer chess questions concisely and educationally.`;

    yield* this.stream({
      systemPrompt,
      messages: [
        ...history.map((h) => ({ role: h.role, content: h.content } as ChatCompletionMessageParam)),
        { role: 'user', content: question },
      ],
      maxTokens: 1024,
      temperature: 0.6,
    });
  }

  // ── Public: supercoach chat (data-aware) ──────────────────────────────────

  async supercoachChat({ question, history = [], stats, weekPerformance, lastGames }: SupercoachInput): Promise<string> {
    const systemPrompt = this.buildSupercoachSystem(stats, weekPerformance, lastGames);
    return this.collect({
      systemPrompt,
      messages: [
        ...history.map((h) => ({ role: h.role, content: h.content } as ChatCompletionMessageParam)),
        { role: 'user', content: question },
      ],
      maxTokens: 1024,
      temperature: 0.65,
    });
  }

  async *streamSupercoachChat({ question, history = [], stats, weekPerformance, lastGames }: SupercoachInput) {
    const systemPrompt = this.buildSupercoachSystem(stats, weekPerformance, lastGames);
    yield* this.stream({
      systemPrompt,
      messages: [
        ...history.map((h) => ({ role: h.role, content: h.content } as ChatCompletionMessageParam)),
        { role: 'user', content: question },
      ],
      maxTokens: 1024,
      temperature: 0.65,
    });
  }

  // ── Public: supercoach insights (for Today/Report pages) ─────────────────

  async generateTodayInsight(stats: SupercoachInput['stats'], weekPerformance: SupercoachInput['weekPerformance'], lastGames: SupercoachInput['lastGames']): Promise<string> {
    const systemPrompt = this.buildSupercoachSystem(stats, weekPerformance, lastGames);
    return this.collect({
      systemPrompt,
      messages: [{ role: 'user', content: 'Give me a single sharp coaching insight about my recent performance. 2-3 sentences max. Be direct and specific.' }],
      maxTokens: 200,
      temperature: 0.7,
    });
  }

  async generateReport(stats: SupercoachInput['stats'], weekPerformance: SupercoachInput['weekPerformance'], lastGames: SupercoachInput['lastGames']): Promise<{
    blunders: string; discipline: string; tactics: string; conversion: string; preparation: string; priority: string;
  }> {
    const systemPrompt = this.buildSupercoachSystem(stats, weekPerformance, lastGames);

    const [blunders, discipline, tactics, conversion, preparation, priority] = await Promise.all([
      this.collect({ systemPrompt, messages: [{ role: 'user', content: 'Analyze my blunder patterns in 1-2 sentences.' }], maxTokens: 150, temperature: 0.5 }),
      this.collect({ systemPrompt, messages: [{ role: 'user', content: 'Analyze my training discipline (puzzles, streaks) in 1-2 sentences.' }], maxTokens: 150, temperature: 0.5 }),
      this.collect({ systemPrompt, messages: [{ role: 'user', content: 'Analyze my tactical performance in 1-2 sentences.' }], maxTokens: 150, temperature: 0.5 }),
      this.collect({ systemPrompt, messages: [{ role: 'user', content: 'Analyze my conversion rate (winning positions) in 1-2 sentences.' }], maxTokens: 150, temperature: 0.5 }),
      this.collect({ systemPrompt, messages: [{ role: 'user', content: 'Analyze my opening preparation in 1-2 sentences.' }], maxTokens: 150, temperature: 0.5 }),
      this.collect({ systemPrompt, messages: [{ role: 'user', content: 'What is the single most important thing I should work on this week? One sentence.' }], maxTokens: 100, temperature: 0.5 }),
    ]);

    return { blunders, discipline, tactics, conversion, preparation, priority };
  }

  // ── Public: move explanation ──────────────────────────────────────────────

  async explainMove(fen: string, move: string, evalDelta: number): Promise<string> {
    return this.collect({
      messages: [{ role: 'user', content: `FEN: ${fen}\nMove: ${move}\nEval delta: ${evalDelta > 0 ? '+' : ''}${evalDelta} cp\n\nExplain this move in 2-3 sentences.` }],
      maxTokens: 256,
      temperature: 0.4,
    });
  }

  async generateGameSummary(blunders: number, mistakes: number, inaccuracies: number, opening: string): Promise<string> {
    return this.collect({
      messages: [{ role: 'user', content: `Opening: ${opening}\nBlunders: ${blunders}, Mistakes: ${mistakes}, Inaccuracies: ${inaccuracies}\n\nWrite a 3-4 sentence coaching summary.` }],
      maxTokens: 300,
      temperature: 0.5,
    });
  }

  // ── Legacy compat ─────────────────────────────────────────────────────────

  async chatAboutPosition({ fen, question, history }: { fen: string; question: string; history?: any[] }): Promise<string> {
    return this.chat({ fen, question, history });
  }

  async *streamChatAboutPosition({ fen, question, history }: { fen: string; question: string; history?: any[] }) {
    yield* this.streamChat({ fen, question, history });
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  private buildSupercoachSystem(
    stats: SupercoachInput['stats'],
    week: SupercoachInput['weekPerformance'],
    games: SupercoachInput['lastGames']
  ): string {
    const gamesSummary = games.slice(0, 5).map((g, i) => {
      const won = (g.status === 'checkmate' && g.playerColor === 'white') || (g.status === 'resigned' && g.playerColor === 'black');
      const result = g.status === 'draw' ? 'Draw' : won ? 'Win' : 'Loss';
      return `  ${i + 1}. ${result} vs ${g.botId} (${g.movesCount} moves, ${g.accuracy != null ? Math.round(g.accuracy) + '% acc' : 'no acc'}, opening: ${g.opening})`;
    }).join('\n');

    return `You are DeepChess Supercoach, a world-class chess coach with access to the player's real performance data.

PLAYER STATS:
- Current Elo: ${stats.elo} (${stats.eloDeltaWeek >= 0 ? '+' : ''}${stats.eloDeltaWeek} this week)
- Puzzle accuracy: ${Math.round(stats.puzzleAccuracy)}% (${stats.puzzlesSolved} solved)
- Day streak: ${stats.streakCurrent} days

THIS WEEK (${week.total} games):
- Record: ${week.wins}W / ${week.losses}L / ${week.draws}D
- Average accuracy: ${week.avgAccuracy}%

LAST 5 GAMES:
${gamesSummary || '  No games yet.'}

Your role: analyze this data and give sharp, specific, actionable coaching advice. Be direct. Reference the actual numbers. Don't be generic. If the player asks a question, answer it using their real data.`;
  }
}
