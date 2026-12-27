import { describe, expect, it, vi } from 'vitest';
import { postChat } from '../src/lib/ai.js';

const AI = { provider: 'openrouter' as const, apiKey: 'k', baseUrl: 'https://x/v1', model: 'some/model' };
const ok = () => Response.json({ choices: [{ message: { content: 'OK' } }] });

describe('thinking is switched off', () => {
  it('asks OpenRouter to skip reasoning', async () => {
    const fetcher = vi.fn(async (_url: unknown, _init?: RequestInit) => ok());
    await postChat(AI, { model: AI.model }, fetcher as unknown as typeof fetch);
    expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body)).reasoning).toEqual({ enabled: false });
  });

  it('steps down to low effort for models that require reasoning, and remembers it', async () => {
    const sent: unknown[] = [];
    const fetcher = (async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      sent.push(body.reasoning);
      return body.reasoning?.enabled === false
        ? new Response('Reasoning is mandatory for this endpoint', { status: 400 })
        : ok();
    }) as unknown as typeof fetch;
    await postChat({ ...AI, model: 'must/think' }, {}, fetcher);
    await postChat({ ...AI, model: 'must/think' }, {}, fetcher);
    expect(sent).toEqual([{ enabled: false }, { effort: 'low' }, { effort: 'low' }]);
  });

  it('sends nothing extra to other providers', async () => {
    const fetcher = vi.fn(async (_url: unknown, _init?: RequestInit) => ok());
    await postChat({ ...AI, provider: 'custom' }, {}, fetcher as unknown as typeof fetch);
    expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).not.toHaveProperty('reasoning');
  });
});
