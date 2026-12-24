import { describe, expect, it } from 'vitest';
import app from '../src/index.js';

const TOKEN = 'test-transpiler-token';
const env = { TRANSPILER_TOKEN: TOKEN };
const workflow = {
  name: 'check',
  nodes: [{ id: '1', name: 'Webhook', type: 'n8n-nodes-base.webhook', typeVersion: 1, position: [0, 0], parameters: { path: 'check' } }],
  connections: {},
};

const transpile = (headers: Record<string, string>, e: object = env) =>
  app.request('/transpile', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ workflow }) }, e);

describe('access', () => {
  it('leaves /health open', async () => {
    expect((await app.request('/health', {}, env)).status).toBe(200);
  });

  it.each([
    ['no token', {}],
    ['only a tenant header', { 'X-Gateway-Tenant-Id': 'someone' }],
    ['a wrong token', { Authorization: 'Bearer wrong', 'X-Gateway-Tenant-Id': 'someone' }],
  ])('refuses /transpile with %s', async (_name, headers) => {
    const res = await transpile(headers as Record<string, string>);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Unauthorized' });
  });

  it('refuses everyone when no token is configured', async () => {
    expect((await transpile({ Authorization: `Bearer ${TOKEN}` }, {})).status).toBe(500);
  });

  it('transpiles with the token', async () => {
    const res = await transpile({ Authorization: `Bearer ${TOKEN}`, 'X-Gateway-Tenant-Id': 'someone' });
    expect(res.status).toBe(200);
    expect((await res.json() as { files: unknown[] }).files.length).toBeGreaterThan(0);
  });
});
