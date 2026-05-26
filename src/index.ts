import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { bearerAuth } from 'hono/bearer-auth';
import * as dotenv from 'dotenv';
import { initPlaywright, BrowserType } from './services/playwright.ts';
import { networkInterfaces } from 'os';

// Import providers
import { chatCompletions as kimiChat } from './providers/kimi/chat.ts';
import { fetchKimiModels } from './providers/kimi/service.ts';
import { chatCompletions as qwenChat } from './providers/qwen/chat.ts';
import { chatCompletions as deepseekChat } from './providers/deepseek/chat.ts';

dotenv.config();

export const app = new Hono();

app.use('*', cors());

function getNetworkAddress() {
  const interfaces = networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]!) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return null;
}

app.use('/v1/*', async (c, next) => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    return await next();
  }
  return bearerAuth({ token: apiKey })(c, next);
});

app.get('/health', (c) => c.json({ status: 'ok' }));

app.get('/', (c) => c.text('OmniProxy is running. Point your OpenAI-compatible client to /v1/chat/completions.'));

// Orchestrator Router for Completions
app.post('/v1/chat/completions', async (c) => {
  try {
    // Read body text first
    const bodyStr = await c.req.text();
    const body = JSON.parse(bodyStr);
    const model = (body.model || '').toLowerCase();

    // Re-inject for downstream
    c.req.raw = new Request(c.req.url, {
      method: c.req.method,
      headers: c.req.raw.headers,
      body: bodyStr
    });

    if (model.startsWith('qwen')) {
      return qwenChat(c);
    } else if (model.startsWith('deepseek')) {
      return deepseekChat(c);
    } else {
      // Default to Kimi
      return kimiChat(c);
    }
  } catch (err: any) {
    return c.json({ error: { message: err.message } }, 400);
  }
});

app.get('/v1/models', async (c) => {
  try {
    let kimiModels: any[] = [];
    try { kimiModels = await fetchKimiModels(); } catch (e) {}
    
    const allModels = [
      ...kimiModels,
      { id: 'qwen-max', object: 'model', created: Date.now(), owned_by: 'qwen' },
      { id: 'qwen-max-thinking', object: 'model', created: Date.now(), owned_by: 'qwen' },
      { id: 'deepseek-chat', object: 'model', created: Date.now(), owned_by: 'deepseek' },
      { id: 'deepseek-reasoner', object: 'model', created: Date.now(), owned_by: 'deepseek' },
    ];

    return c.json({
      object: 'list',
      data: allModels
    });
  } catch (err: any) {
    return c.json({ error: { message: err.message } }, 500);
  }
});

import { fileURLToPath } from 'url';

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let browserType: BrowserType = 'chromium';
  const browserArg = process.argv.find(arg => arg.startsWith('--browser='));
  if (browserArg) {
    browserType = browserArg.split('=')[1] as BrowserType;
  } else if (process.env.BROWSER) {
    browserType = process.env.BROWSER as BrowserType;
  }

  initPlaywright(true, browserType).then(() => {
    console.log(`Playwright initialized (${browserType}).`);
    const port = process.env.PORT ? parseInt(process.env.PORT) : 3000;
    const networkIP = getNetworkAddress();
    
    console.log('\n🚀 OmniProxy started!');
    console.log(`- Local:   http://localhost:${port}`);
    if (networkIP) {
      console.log(`- Network: http://${networkIP}:${port}`);
    }

    serve({ fetch: app.fetch, port });
  }).catch((err: any) => {
    console.error('Failed to initialize playwright:', err);
    process.exit(1);
  });
}
