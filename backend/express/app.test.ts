import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp, ChatClient, sanitizeHistory, extractRecords, MAX_PREDICT_BATCH } from './app';
import { fraudScore, predictRecord } from './predict';

async function startApp(aiClient: ChatClient | null = null) {
  const server: Server = createApp({ aiClient }).listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;
  return { server, base: `http://127.0.0.1:${port}` };
}

function post(base: string, path: string, body: unknown) {
  return fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });
}

describe('Server: predict scoring', () => {
  test('high amount + night + foreign currency + risky client → fraud', () => {
    const r = predictRecord({ montant: 25000, score_risque_client: 0.8, devise: 'EUR', heure: '02:15:00' });
    assert.equal(r.prediction, 1);
    assert.equal(r.probability, 0.99);
    assert.equal(r.class_probabilities['0'] + r.class_probabilities['1'], 1);
  });

  test('ordinary daytime local transaction → legitimate', () => {
    const r = predictRecord({ montant: 120, score_risque_client: 0.1, devise: 'MAD', heure: '14:00:00' });
    assert.equal(r.prediction, 0);
    assert.ok(r.probability < 0.5);
  });

  test('missing / malformed fields never produce NaN and stay within [0.01, 0.99]', () => {
    for (const rec of [{}, { montant: 'abc' }, { score_risque_client: -50 }, { score_risque_client: 1e9 }]) {
      const p = fraudScore(rec);
      assert.ok(Number.isFinite(p));
      assert.ok(p >= 0.01 && p <= 0.99, `probability ${p} out of bounds`);
    }
  });
});

describe('Server: helpers', () => {
  test('extractRecords accepts array, records, data and record shapes', () => {
    assert.equal(extractRecords([{ a: 1 }, { a: 2 }]).length, 2);
    assert.equal(extractRecords({ records: [{ a: 1 }] }).length, 1);
    assert.equal(extractRecords({ data: { a: 1 } }).length, 1);
    assert.equal(extractRecords({ record: { a: 1 } }).length, 1);
    assert.equal(extractRecords({ data: [1, 2] }).length, 0);
    assert.equal(extractRecords(null).length, 0);
    assert.equal(extractRecords('x').length, 0);
  });

  test('sanitizeHistory drops malformed and leading model turns', () => {
    const h = sanitizeHistory([
      { role: 'model', parts: [{ text: 'Bienvenue' }] },
      { role: 'user', parts: [{ text: 'Q1' }] },
      { role: 'hacker', parts: [{ text: 'x' }] },
      { role: 'model', parts: [{ nope: 1 }] },
      { role: 'model', parts: [{ text: 'R1' }] }
    ]);
    assert.deepEqual(h, [
      { role: 'user', parts: [{ text: 'Q1' }] },
      { role: 'model', parts: [{ text: 'R1' }] }
    ]);
    assert.deepEqual(sanitizeHistory('nope'), []);
  });
});

describe('Server: HTTP API', () => {
  let server: Server;
  let base: string;

  before(async () => {
    ({ server, base } = await startApp());
  });
  after(() => server.close());

  test('GET /api/health reports healthy with security headers', async () => {
    const res = await fetch(`${base}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'healthy');
    assert.equal(body.gemini_configured, false);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'SAMEORIGIN');
  });

  test('POST /api/predict scores a batch and preserves order', async () => {
    const res = await post(base, '/api/predict', {
      records: [
        { montant: 30000, score_risque_client: 0.9, devise: 'USD', heure: '03:00:00' },
        { montant: 80, score_risque_client: 0.05, devise: 'MAD', heure: '12:00:00' }
      ]
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.total_records, 2);
    assert.deepEqual(body.predictions.map((p: { index: number }) => p.index), [0, 1]);
    assert.equal(body.predictions[0].prediction, 1);
    assert.equal(body.predictions[1].prediction, 0);
  });

  test('POST /api/predict accepts a single "data" object', async () => {
    const res = await post(base, '/api/predict', { data: { montant: 10 } });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).total_records, 1);
  });

  test('POST /api/predict rejects empty, non-object and oversized payloads', async () => {
    assert.equal((await post(base, '/api/predict', {})).status, 400);
    assert.equal((await post(base, '/api/predict', { records: [] })).status, 400);
    assert.equal((await post(base, '/api/predict', { records: [{ a: 1 }, 42] })).status, 400);
    const big = Array.from({ length: MAX_PREDICT_BATCH + 1 }, () => ({ montant: 1 }));
    assert.equal((await post(base, '/api/predict', big)).status, 413);
  });

  test('malformed JSON returns a JSON 400 error', async () => {
    const res = await post(base, '/api/predict', '{"records": [');
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error, 'Corps JSON invalide.');
  });

  test('unknown API route returns JSON 404', async () => {
    const res = await fetch(`${base}/api/does-not-exist`);
    assert.equal(res.status, 404);
    assert.ok((await res.json()).error);
  });

  test('POST /api/gemini/chat validates the message and degrades gracefully without a key', async () => {
    assert.equal((await post(base, '/api/gemini/chat', {})).status, 400);
    assert.equal((await post(base, '/api/gemini/chat', { message: '   ' })).status, 400);
    const res = await post(base, '/api/gemini/chat', { message: 'Bonjour' });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.offline, true);
    assert.match(body.text, /GEMINI_API_KEY/);
  });
});

describe('Server: Gemini proxy with injected client', () => {
  test('forwards context + sanitized history and returns the model text', async () => {
    let captured: any = null;
    const fake: ChatClient = {
      chats: {
        create(params) {
          captured = params;
          return { sendMessage: async ({ message }) => ({ text: `echo:${message.length}` }) };
        }
      }
    };
    const { server, base } = await startApp(fake);
    try {
      const res = await post(base, '/api/gemini/chat', {
        message: 'Pourquoi SMOTE ?',
        context: { datasetName: 'Mon Dataset', targetColumn: 'churn', qualityScore: 72 },
        history: [
          { role: 'model', parts: [{ text: 'Bienvenue' }] },
          { role: 'user', parts: [{ text: 'Salut' }] }
        ]
      });
      assert.equal(res.status, 200);
      assert.match((await res.json()).text, /^echo:\d+$/);
      assert.match(captured.config.systemInstruction, /Mon Dataset/);
      assert.match(captured.config.systemInstruction, /churn/);
      assert.match(captured.config.systemInstruction, /72\/100/);
      assert.deepEqual(captured.history, [{ role: 'user', parts: [{ text: 'Salut' }] }]);
    } finally {
      server.close();
    }
  });

  test('upstream failure maps to 502', async () => {
    const failing: ChatClient = {
      chats: { create: () => ({ sendMessage: async () => { throw new Error('quota'); } }) }
    };
    const { server, base } = await startApp(failing);
    const origError = console.error;
    console.error = () => {};
    try {
      const res = await post(base, '/api/gemini/chat', { message: 'x' });
      assert.equal(res.status, 502);
      assert.equal((await res.json()).details, 'quota');
    } finally {
      console.error = origError;
      server.close();
    }
  });
});
