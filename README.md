<div align="center">

# 🌐 OmniProxy

**A unified, self-hosted OpenAI-compatible proxy that routes requests across multiple AI providers — all from a single endpoint.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![Hono](https://img.shields.io/badge/Hono-Framework-orange.svg)](https://hono.dev)
[![Playwright](https://img.shields.io/badge/Playwright-Automation-green.svg)](https://playwright.dev)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

[English](#english) · [Português](#português)

</div>

---

## English

### What is OmniProxy?

OmniProxy is an open-source, **local reverse proxy** that speaks the [OpenAI Chat Completions API](https://platform.openai.com/docs/api-reference/chat) and transparently routes your requests to free AI models from different providers:

| Model prefix | Provider     | Examples                              |
|--------------|--------------|---------------------------------------|
| `qwen-*`     | Alibaba Qwen | `qwen-max`, `qwen-max-thinking`       |
| `deepseek-*` | DeepSeek     | `deepseek-chat`, `deepseek-reasoner`  |
| *(default)*  | Moonshot Kimi| `k2d6`, `k2d6-thinking`              |

You keep using **any OpenAI-compatible client** (Chatbox, Open WebUI, SillyTavern, VS Code Copilot, Cline, Continue…) and simply point it at `http://localhost:3000/v1`.

> **No API keys required.** OmniProxy drives a browser session via [Playwright](https://playwright.dev), reusing your own logged-in account on each provider's website.

---

### ✨ Features

- **Unified endpoint** — one URL, many models
- **Streaming** — full Server-Sent Events (SSE) support
- **Tool/Function calling** — structured `tool_calls` output
- **Reasoning tokens** — exposes `reasoning_content` from thinking models (Qwen, DeepSeek R1, Kimi k2d6-thinking)
- **Persistent browser sessions** — login once, use for days
- **Global mutex for stateful sessions** — no "chat in progress" race conditions
- **OpenAI-compatible `/v1/models`** — clients can auto-discover available models
- **Optional API key protection** — set `API_KEY` in `.env` to secure your local instance

---

### 🚀 Quick Start

#### Prerequisites

- [Node.js](https://nodejs.org/) ≥ 18
- [npm](https://npmjs.com/)

#### 1 — Clone and install

```bash
git clone https://github.com/Paulinholeo/omni-proxy.git
cd omni-proxy
npm install
npx playwright install chromium
```

#### 2 — Configure (optional)

```bash
cp .env.example .env
# Edit .env and set PORT, API_KEY, BROWSER if needed
```

#### 3 — Login to each provider

Each command opens a **real browser window**. Log in normally, then press `Ctrl+C`.

```bash
# Kimi (Moonshot)
npm run login:kimi

# Qwen (Alibaba)
npm run login:qwen

# DeepSeek
npm run login:deepseek
```

> Sessions are stored in the `omni_profile/` directory and persist between restarts.

#### 4 — Start the proxy

```bash
npm start
```

```
🚀 OmniProxy started!
- Local:   http://localhost:3000
- Network: http://192.168.x.x:3000
```

#### 5 — Configure your client

| Setting   | Value                          |
|-----------|--------------------------------|
| Base URL  | `http://localhost:3000/v1`     |
| API Key   | *(any value, or your API_KEY)* |
| Model     | `qwen-max`, `deepseek-chat`, `k2d6`, … |

---

### 🗂️ Project Structure

```
omni-proxy/
├── src/
│   ├── index.ts              # Entry point & model router (orchestrator)
│   ├── login.ts              # Unified login CLI
│   ├── services/
│   │   └── playwright.ts     # Shared browser service (Kimi + Qwen + DeepSeek headers)
│   ├── providers/
│   │   ├── kimi/
│   │   │   ├── chat.ts       # Kimi chat handler (gRPC-Web / Connect Protocol)
│   │   │   └── service.ts    # Kimi stream & session management
│   │   ├── qwen/
│   │   │   ├── chat.ts       # Qwen chat handler (SSE, Mutex-serialized)
│   │   │   └── service.ts    # Qwen stream & session management
│   │   └── deepseek/
│   │       ├── chat.ts       # DeepSeek chat handler (PoW headers, retry)
│   │       ├── service.ts    # DeepSeek stream & session management
│   │       └── telemetry.ts  # Adaptive prompt-size telemetry
│   ├── tools/
│   │   ├── parser.ts         # Streaming <tool_call> parser
│   │   ├── registry.ts       # Tool registry
│   │   └── types.ts
│   └── utils/
│       ├── types.ts          # Shared OpenAI types
│       ├── json.ts           # Robust JSON parser
│       └── compression.ts    # Message history compression
├── .env.example
├── .gitignore
├── package.json
└── tsconfig.json
```

---

### 🛣️ Roadmap

We welcome contributions! Here are the planned features for future releases:

#### 🔐 Session Management
- [ ] Per-provider session health checks (auto-detect expired cookies)
- [ ] Multiple parallel browser contexts (one per provider, independent sessions)
- [ ] Session dashboard — view active sessions, expiry dates, and re-login prompts
- [ ] Automatic re-login with saved credentials (encrypted)

#### 🖥️ Web UI / Dashboard
- [ ] Built-in browser dashboard at `/dashboard`
- [ ] Live model status indicators (connected / expired / unavailable)
- [ ] Request logs viewer with filter by provider and model
- [ ] Token usage statistics and session history
- [ ] Dark mode, responsive design

#### 🤖 Model & Routing
- [ ] Add **Mimo AI** provider
- [ ] Add **Claude (Web)** provider
- [ ] Add **Gemini (Web)** provider
- [ ] Round-robin / load-balancing across providers
- [ ] Fallback routing: if primary provider fails, retry on next available
- [ ] Per-request provider override via custom header (`X-OmniProxy-Provider`)

#### ⚙️ Configuration & DevX
- [ ] Hot-reload provider configs without restart
- [ ] Plugin system — add new providers as external packages
- [ ] Docker image & `docker-compose.yml`
- [ ] Health check endpoint with provider-level detail (`/health/detailed`)
- [ ] OpenTelemetry tracing integration

#### 🧪 Testing
- [ ] Expand unit test coverage for all providers
- [ ] Integration test suite with mock browser contexts
- [ ] CI/CD pipeline (GitHub Actions)

---

### 🤝 Contributing

Contributions are what make open source amazing. **All PRs are welcome!**

1. **Fork** the repository
2. **Create** your feature branch: `git checkout -b feature/my-awesome-feature`
3. **Commit** your changes: `git commit -m 'feat: add some feature'`
4. **Push** to the branch: `git push origin feature/my-awesome-feature`
5. **Open a Pull Request** — describe what you built and why

#### Good first issues
- Add a new provider under `src/providers/`
- Improve the streaming parser robustness
- Add request/response logging middleware
- Write unit tests for an existing provider
- Improve TypeScript types

#### Code style
- TypeScript strict mode
- No dependencies beyond what is already in `package.json` (discuss first for new deps)
- Keep each provider isolated — changes in one provider should not affect others

---

### 📄 License

This project is released under the **MIT License**. See [LICENSE](LICENSE) for the full text.

```
MIT License

Copyright (c) 2026 Pedro Farias & contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.
```

---

### ⚠️ Disclaimer

This project is provided strictly for **educational and research purposes**.

The authors do not encourage or endorse:
- Violation of any provider's Terms of Service
- Unauthorized large-scale automation
- Use for malicious activities

You are solely responsible for how you use this software. **Use at your own risk.**

---

## Português

### O que é o OmniProxy?

OmniProxy é um **proxy reverso local** de código aberto que implementa a [API de Chat Completions da OpenAI](https://platform.openai.com/docs/api-reference/chat) e roteia suas requisições para modelos de IA gratuitos de diferentes provedores:

| Prefixo do modelo | Provedor      | Exemplos                              |
|-------------------|---------------|---------------------------------------|
| `qwen-*`          | Alibaba Qwen  | `qwen-max`, `qwen-max-thinking`       |
| `deepseek-*`      | DeepSeek      | `deepseek-chat`, `deepseek-reasoner`  |
| *(padrão)*        | Moonshot Kimi | `k2d6`, `k2d6-thinking`              |

Use **qualquer cliente compatível com OpenAI** (Chatbox, Open WebUI, SillyTavern, VS Code Copilot, Cline, Continue…) e aponte para `http://localhost:3000/v1`.

> **Sem chaves de API.** O OmniProxy controla uma sessão de navegador via [Playwright](https://playwright.dev), reutilizando sua conta já logada em cada site dos provedores.

### 🚀 Início Rápido

```bash
git clone https://github.com/SEU_USUARIO/omni-proxy.git
cd omni-proxy
npm install
npx playwright install chromium

# Faça login em cada provedor (abre o navegador, você loga manualmente)
npm run login:kimi
npm run login:qwen
npm run login:deepseek

# Inicie o proxy
npm start
```

Configure o seu cliente de chat com:
- **URL Base:** `http://localhost:3000/v1`
- **Modelo:** `qwen-max`, `deepseek-chat`, `k2d6` ou qualquer outro listado em `/v1/models`

### 🤝 Contribuindo

Contribuições são muito bem-vindas! Veja a seção em inglês acima para as instruções detalhadas de contribuição.

### 📄 Licença

MIT License — veja [LICENSE](LICENSE) para o texto completo. Você pode usar, modificar e distribuir este software livremente, inclusive para fins comerciais.

---

<div align="center">
  <strong>Built with ❤️ by the open-source community</strong><br/>
  <a href="https://github.com/Paulinholeo/omni-proxy/issues">Report a Bug</a> ·
  <a href="https://github.com/Paulinholeo/omni-proxy/issues">Request a Feature</a> ·
  <a href="https://github.com/Paulinholeo/omni-proxy/discussions">Join Discussions</a>
</div>
