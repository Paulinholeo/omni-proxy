import { initPlaywright, closePlaywright, activePage, BrowserType } from './services/playwright.ts';
import * as dotenv from 'dotenv';

dotenv.config();

async function main() {
  const provider = process.argv[2] || 'kimi';
  
  let browserType: BrowserType = 'chromium';
  const browserArg = process.argv.find(arg => arg.startsWith('--browser='));
  if (browserArg) {
    browserType = browserArg.split('=')[1] as BrowserType;
  } else if (process.env.BROWSER) {
    browserType = process.env.BROWSER as BrowserType;
  }

  let targetUrl = 'https://www.kimi.com/';
  if (provider === 'qwen') {
    targetUrl = 'https://chat.qwen.ai/auth';
  } else if (provider === 'deepseek') {
    targetUrl = 'https://chat.deepseek.com/';
  }

  console.log(`Opening ${browserType} to allow manual login on ${provider}...`);
  await initPlaywright(false, browserType); // false = not headless
  if (activePage) {
    await activePage.goto(targetUrl, { waitUntil: 'domcontentloaded' });
  } else {
    console.error('Failed to get active page');
    process.exit(1);
  }
  console.log(`Browser opened. Please login to ${targetUrl}`);
  console.log('Once you are fully logged in and can see the chat interface, close the browser window or press Ctrl+C here.');
  
  // Wait indefinitely until user closes the process
  process.on('SIGINT', async () => {
    console.log('Closing browser...');
    await closePlaywright();
    process.exit(0);
  });
}

main();