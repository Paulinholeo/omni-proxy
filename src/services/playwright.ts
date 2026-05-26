import { chromium, firefox, webkit, BrowserContext, Page } from 'playwright';
import path from 'path';
import crypto from 'crypto';

export type BrowserType = 'chromium' | 'firefox' | 'webkit' | 'chrome' | 'edge';

let context: BrowserContext | null = null;
export let activePage: Page | null = null;

export class Mutex {
  private queue: (() => void)[] = [];
  private locked = false;
  async acquire(): Promise<() => void> {
    if (!this.locked) {
      this.locked = true;
      return () => this.release();
    }
    return new Promise<() => void>(resolve => {
      this.queue.push(() => {
        resolve(() => this.release());
      });
    });
  }
  private release(): void {
    const next = this.queue.shift();
    if (next) {
      next();
    } else {
      this.locked = false;
    }
  }
}
const uiMutex = new Mutex();
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function initPlaywright(headless = true, browserType: BrowserType = 'chromium') {
  if (process.env.TEST_MOCK_PLAYWRIGHT) return;
  if (context) return;

  const profilePath = path.resolve('omni_profile');
  
  let browserEngine;
  let channel: string | undefined;

  switch (browserType) {
    case 'firefox': browserEngine = firefox; break;
    case 'webkit': browserEngine = webkit; break;
    case 'chrome': browserEngine = chromium; channel = 'chrome'; break;
    case 'edge': browserEngine = chromium; channel = 'msedge'; break;
    case 'chromium':
    default: browserEngine = chromium; break;
  }

  console.log(`[Playwright] Launching ${browserType}...`);

  context = await browserEngine.launchPersistentContext(profilePath, {
    headless,
    channel,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    ignoreDefaultArgs: ['--enable-automation'],
    args: [
      '--disable-blink-features=AutomationControlled',
      '--disable-infobars',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu'
    ]
  });

  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
  });

  activePage = await context.newPage();
}

export async function closePlaywright() {
  if (process.env.TEST_MOCK_PLAYWRIGHT) return;
  if (context) {
    await context.close();
    context = null;
    activePage = null;
  }
}

export async function getCookies(): Promise<string> {
  if (process.env.TEST_MOCK_PLAYWRIGHT) return 'token=mock';
  if (!activePage) return '';
  const cookies = await activePage.context().cookies();
  return cookies.map(c => `${c.name}=${c.value}`).join('; ');
}

export async function getBasicHeaders(): Promise<{ cookie: string, userAgent: string, bxV?: string, authorization?: string }> {
  if (process.env.TEST_MOCK_PLAYWRIGHT) return { cookie: 'token=mock', userAgent: 'mock', bxV: '2.5.36', authorization: 'Bearer MOCK' };
  if (!activePage) throw new Error('Playwright not initialized');
  const cookie = await getCookies();
  const userAgent = await activePage.evaluate(() => navigator.userAgent);
  return { cookie, userAgent, bxV: '2.5.36' };
}

// ================= KIMI =================
let cachedKimiHeaders: any = null;
let lastKimiHeadersTime = 0;
export async function getKimiHeaders(forceNew = false): Promise<{ headers: Record<string, string>, chatSessionId: string, parentMessageId: string | null }> {
  const release = await uiMutex.acquire();
  try {
    if (!forceNew && cachedKimiHeaders && (Date.now() - lastKimiHeadersTime < 600000)) {
      return cachedKimiHeaders;
    }
    if (!activePage) throw new Error('Playwright not initialized');
    
    const currentUrl = activePage.url();
    if (!currentUrl.includes('kimi.com') || forceNew) {
      await activePage.goto('https://www.kimi.com/', { waitUntil: 'domcontentloaded' });
    }
    
    await activePage.waitForSelector('textarea:visible, [contenteditable="true"]:visible', { timeout: 30000 }).catch(() => {
      throw new Error('Timeout waiting for chat input. Are you logged in?');
    });

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timeout waiting for Kimi headers')), 60000);
      const routeHandler = async (route: any, request: any) => {
        clearTimeout(timeout);
        const reqHeaders = request.headers();
        let uiSessionId = '';
        let uiParentMessageId: string | null = null;
        try {
          const payload = JSON.parse(request.postData()?.split('{').slice(1).join('{') || '{}');
          uiSessionId = payload.chat_id || '';
          uiParentMessageId = payload.message?.parent_id || null;
        } catch(e){}
        const extractedHeaders = {
          'cookie': reqHeaders['cookie'] || '',
          'authorization': reqHeaders['authorization'] || '',
          'x-msh-device-id': reqHeaders['x-msh-device-id'] || '',
          'x-msh-session-id': reqHeaders['x-msh-session-id'] || '',
          'user-agent': reqHeaders['user-agent'] || ''
        };
        if (!extractedHeaders.cookie || !extractedHeaders.authorization) {
          await route.continue();
          return;
        }
        cachedKimiHeaders = { headers: extractedHeaders, chatSessionId: uiSessionId, parentMessageId: uiParentMessageId };
        lastKimiHeadersTime = Date.now();
        await route.abort('aborted');
        await activePage!.unroute('**/apiv2/kimi.gateway.chat.v1.ChatService/Chat*', routeHandler);
        resolve(cachedKimiHeaders);
      };
      activePage!.route('**/apiv2/kimi.gateway.chat.v1.ChatService/Chat*', routeHandler).then(async () => {
        await activePage!.focus('textarea:visible, [contenteditable="true"]:visible');
        await activePage!.type('textarea:visible, [contenteditable="true"]:visible', 'a', { delay: 100 });
        await sleep(2000);
        await activePage!.keyboard.press('Enter');
      });
    });
  } finally {
    release();
  }
}

// ================= QWEN =================
let cachedQwenHeaders: any = null;
let lastQwenHeadersTime = 0;
export async function loginToQwen(email: string, password: string): Promise<boolean> {
  if (!activePage) throw new Error('Playwright not initialized');
  await activePage.goto('https://chat.qwen.ai/auth', { waitUntil: 'domcontentloaded' });
  const hashedPassword = crypto.createHash('sha256').update(password).digest('hex');
  const result = await activePage.evaluate(async ({ email, password }) => {
    try {
      const response = await fetch("https://chat.qwen.ai/api/v2/auths/signin", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "timezone": new Date().toString().split(' (')[0]
        },
        body: JSON.stringify({ email, password, login_type: "email" })
      });
      return { ok: response.ok };
    } catch (e: any) {
      return { ok: false, error: e.message };
    }
  }, { email, password: hashedPassword });
  if (result.ok) {
    await activePage.goto('https://chat.qwen.ai/', { waitUntil: 'domcontentloaded' });
    return !(activePage.url().includes('auth') || activePage.url().includes('login'));
  }
  return false;
}

export async function getQwenHeaders(forceNew = false): Promise<{ headers: Record<string, string>, chatSessionId: string, parentMessageId: string | null }> {
  const release = await uiMutex.acquire();
  try {
    if (!forceNew && cachedQwenHeaders && (Date.now() - lastQwenHeadersTime < 3000000)) {
      return cachedQwenHeaders;
    }
    if (!activePage) throw new Error('Playwright not initialized');
    
    if (!activePage.url().includes('chat.qwen.ai') || forceNew) {
      await activePage.goto('https://chat.qwen.ai/', { waitUntil: 'domcontentloaded' });
    }
    
    await activePage.waitForSelector('textarea:visible, [contenteditable="true"]:visible', { timeout: 30000 });

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timeout waiting for Qwen headers')), 60000);
      const routeHandler = async (route: any, request: any) => {
        clearTimeout(timeout);
        const reqHeaders = request.headers();
        let uiSessionId = '';
        let uiParentMessageId: string | null = null;
        try {
          const payload = JSON.parse(request.postData() || '{}');
          uiSessionId = payload.chat_id || '';
          uiParentMessageId = payload.parent_id || null;
        } catch(e){}
        const extractedHeaders = {
          'cookie': reqHeaders['cookie'] || '',
          'bx-ua': reqHeaders['bx-ua'] || '',
          'bx-umidtoken': reqHeaders['bx-umidtoken'] || '',
          'bx-v': reqHeaders['bx-v'] || '',
          'x-request-id': reqHeaders['x-request-id'] || '',
          'user-agent': reqHeaders['user-agent'] || ''
        };
        if (!extractedHeaders.cookie || !extractedHeaders['bx-ua']) {
          await route.continue();
          return;
        }
        cachedQwenHeaders = { headers: extractedHeaders, chatSessionId: uiSessionId, parentMessageId: uiParentMessageId };
        lastQwenHeadersTime = Date.now();
        await route.abort('aborted');
        await activePage!.unroute('**/api/v2/chat/completions*', routeHandler);
        resolve(cachedQwenHeaders);
      };
      activePage!.route('**/api/v2/chat/completions*', routeHandler).then(async () => {
        await activePage!.focus('textarea:visible, [contenteditable="true"]:visible');
        await activePage!.type('textarea:visible, [contenteditable="true"]:visible', 'a', { delay: 100 });
        await sleep(2000);
        await activePage!.keyboard.press('Enter');
      });
    });
  } finally {
    release();
  }
}

// ================= DEEPSEEK =================
let cachedDeepSeekHeaders: any = null;
let lastDeepSeekHeadersTime = 0;
export async function getDeepSeekHeaders(forceNew = false): Promise<{ headers: Record<string, string>, chatSessionId: string, parentMessageId: number | null }> {
  const release = await uiMutex.acquire();
  try {
    if (!forceNew && cachedDeepSeekHeaders && (Date.now() - lastDeepSeekHeadersTime < 3000000)) {
      return cachedDeepSeekHeaders;
    }
    if (!activePage) throw new Error('Playwright not initialized');
    
    if (!activePage.url().includes('chat.deepseek.com') || forceNew) {
      await activePage.goto('https://chat.deepseek.com/', { waitUntil: 'domcontentloaded' });
    }
    
    await activePage.waitForSelector('textarea, [role="textbox"], [contenteditable="true"]', { timeout: 30000 });

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timeout waiting for DeepSeek headers')), 30000);
      const routeHandler = async (route: any, request: any) => {
        clearTimeout(timeout);
        const reqHeaders = request.headers();
        let uiSessionId = '';
        let uiParentMessageId: number | null = null;
        try {
          const payload = JSON.parse(request.postData() || '{}');
          uiSessionId = payload.chat_session_id || '';
          uiParentMessageId = payload.parent_message_id || null;
        } catch(e){}
        const extractedHeaders = {
          'x-ds-pow-response': reqHeaders['x-ds-pow-response'] || '',
          'authorization': reqHeaders['authorization'] || '',
          'cookie': reqHeaders['cookie'] || ''
        };
        cachedDeepSeekHeaders = { headers: extractedHeaders, chatSessionId: uiSessionId, parentMessageId: uiParentMessageId };
        lastDeepSeekHeadersTime = Date.now();
        await route.abort('aborted');
        await activePage!.unroute('**/api/v0/chat/completion', routeHandler);
        resolve(cachedDeepSeekHeaders);
      };
      activePage!.route('**/api/v0/chat/completion', routeHandler).then(async () => {
        await activePage!.focus('textarea, [role="textbox"], [contenteditable="true"]');
        await activePage!.type('textarea, [role="textbox"], [contenteditable="true"]', 'a', { delay: 100 });
        await sleep(1000);
        await activePage!.keyboard.press('Enter');
      });
    });
  } finally {
    release();
  }
}
