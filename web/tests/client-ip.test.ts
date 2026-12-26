import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** env() is read once and kept, so every case loads the module again. */
async function ipWith(vars: Record<string, string>, headers: Record<string, string>): Promise<string> {
  for (const [k, v] of Object.entries(vars)) vi.stubEnv(k, v);
  const { clientIp } = await import('@/server/http/rateLimit');
  return clientIp(new Request('http://localhost/api/health', { headers }));
}

const forwarded = { 'x-forwarded-for': '1.1.1.1, 203.0.113.9, 10.0.0.5' };

describe('clientIp', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('CLIENT_IP_HEADER', '');
    vi.stubEnv('TRUST_PROXY', '');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('uses the header the host sets, not what the visitor can write into x-forwarded-for', async () => {
    const vars = { TRUST_PROXY: 'true', CLIENT_IP_HEADER: 'CF-Connecting-IP' };
    expect(await ipWith(vars, { ...forwarded, 'cf-connecting-ip': '203.0.113.9' })).toBe('203.0.113.9');
  });

  it('falls back to the last forwarded address when that header is missing', async () => {
    expect(await ipWith({ TRUST_PROXY: 'true', CLIENT_IP_HEADER: 'cf-connecting-ip' }, forwarded)).toBe('10.0.0.5');
  });

  it('ignores the header without a trusted proxy', async () => {
    expect(await ipWith({ CLIENT_IP_HEADER: 'cf-connecting-ip' }, { ...forwarded, 'cf-connecting-ip': '9.9.9.9' })).toBe('1.1.1.1');
  });
});
