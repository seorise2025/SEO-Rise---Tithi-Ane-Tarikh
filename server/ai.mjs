import Anthropic from '@anthropic-ai/sdk';
import { betaTool } from '@anthropic-ai/sdk/helpers/beta/json-schema';
import { createRequire } from 'node:module';
const { make, system, context } = createRequire(import.meta.url)('../tools.js');

export const MODEL = 'claude-opus-5-6';
// history: [{ role, content }] as plain text. onEvent gets { text } and { tool, input }.
export async function answer(client, { history, question, place, lang, now = Date.now(), signal, onEvent }) {
  const used = [], tools = make(place, (tool, input) => { used.push(tool); onEvent({ tool, input }); })
    .map(t => betaTool({ name: t.name, description: t.description, inputSchema: t.inputSchema, run: async i => JSON.stringify(await t.execute(i)) }));
  const runner = client.beta.messages.toolRunner({
    model: MODEL, max_tokens: 16000, max_iterations: 8, stream: true, thread: false, output_config: { effort: 'medium' },
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }], tools,
    messages: [...history, { role: 'user', content: `${context(place, lang, now)}\n\n${question}` }]
  }, { signal });
  const use = { input: 0, cached: 0, output: 0 }; let text = '', stop = null;
  for await (const stream of runner) {
    if (text) { text += '\n\n'; onEvent({ text: '\n\n' }); }
    for await (const e of stream) if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') { text += e.delta.text; onEvent({ text: e.delta.text }); }
    const m = await stream.finalMessage(); stop = m.stop_reason;
    use.input += m.usage.input_tokens + (m.usage.cache_creation_input_tokens || 0); use.cached += m.usage.cache_read_input_tokens || 0; use.output += m.usage.output_tokens;
  }
  return { text: text.trim(), stop, use, tools: used };
}
export const makeClient = () => process.env.ANTHROPIC_API_KEY ? new Anthropic() : null;
export { Anthropic };
