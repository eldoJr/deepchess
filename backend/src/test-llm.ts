import 'dotenv/config';
import { LLMService } from './services/llm/llmService';

async function test() {
  console.log('Testing NVIDIA NIM connection...');
  const llm = new LLMService();

  process.stdout.write('Response: ');
  for await (const chunk of llm.streamChatAboutPosition({
    fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
    question: 'What is the best response to 1.e4 and why?',
  })) {
    process.stdout.write(chunk);
  }
  console.log('\n✓ NVIDIA NIM connected successfully');
}

test().catch((err) => { console.error('❌ LLM test failed:', err.message); process.exit(1); });
