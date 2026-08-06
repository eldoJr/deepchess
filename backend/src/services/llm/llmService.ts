import OpenAI from 'openai';

interface ChatPositionInput {
  fen: string;
  question: string;
  history?: { role: 'user' | 'assistant'; content: string }[];
}

export class LLMService {
  private client: OpenAI;
  private model: string;

  constructor() {
    this.client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    this.model = process.env.OPENAI_MODEL ?? 'gpt-4o';
  }

  async chatAboutPosition({ fen, question, history = [] }: ChatPositionInput): Promise<string> {
    const systemPrompt = `You are DeepChess, an expert chess coach and analyst. 
You analyze chess positions and explain moves in clear, instructive language.
When given a FEN position, you provide deep strategic and tactical insights.
Current position FEN: ${fen}`;

    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: 'system', content: systemPrompt },
      ...history,
      { role: 'user', content: question },
    ];

    const response = await this.client.chat.completions.create({
      model: this.model,
      messages,
      temperature: 0.7,
      max_tokens: 1024,
    });

    return response.choices[0].message.content ?? '';
  }

  async explainMove(fen: string, move: string, evaluation: number): Promise<string> {
    const prompt = `Position FEN: ${fen}
Move played: ${move}
Engine evaluation: ${evaluation > 0 ? `+${evaluation}` : evaluation} (centipawns)

Explain this move in 2-3 sentences: what is the idea, what threats does it create or prevent?`;

    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.5,
      max_tokens: 256,
    });

    return response.choices[0].message.content ?? '';
  }

  async generateGameSummary(blunders: number, mistakes: number, inaccuracies: number, opening: string): Promise<string> {
    const prompt = `Chess game summary:
- Opening: ${opening}
- Blunders: ${blunders}
- Mistakes: ${mistakes}  
- Inaccuracies: ${inaccuracies}

Write a brief coaching summary (3-4 sentences) with the most important improvement areas.`;

    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.6,
      max_tokens: 300,
    });

    return response.choices[0].message.content ?? '';
  }
}
