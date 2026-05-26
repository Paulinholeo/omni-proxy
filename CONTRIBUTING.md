# Contributing to OmniProxy

Thank you for your interest in contributing! 🎉

## Getting Started

1. Fork the repo and clone it locally
2. Install dependencies: `npm install && npx playwright install chromium`
3. Create a `.env` based on `.env.example`
4. Run `npm run login:kimi` (or qwen/deepseek) to set up a browser session
5. Start the server: `npm start`

## Adding a New Provider

1. Create a new folder under `src/providers/<provider-name>/`
2. Add `chat.ts` — export an async `chatCompletions(c: Context)` handler
3. Add `service.ts` — implement the stream creation function
4. Register the routing prefix in `src/index.ts`
5. Add a `login:<provider>` script to `package.json`
6. Add the browser profile dir to `.gitignore`

## Code Style

- TypeScript strict mode
- No new external dependencies without discussion (open an issue first)
- Keep providers isolated — your changes in one provider should never affect others

## Commit Convention

Use [Conventional Commits](https://www.conventionalcommits.org/):
- `feat:` — new feature
- `fix:` — bug fix
- `refactor:` — code restructure (no behavior change)
- `docs:` — documentation only
- `test:` — test additions/changes
- `chore:` — maintenance tasks

## Reporting Bugs

Open a [GitHub Issue](../../issues) with:
- What you did
- What you expected
- What actually happened
- Your OS and Node.js version

## Feature Requests

Open a [GitHub Discussion](../../discussions) or issue tagged `enhancement`.

---

We follow a **Code of Conduct**: be respectful, inclusive, and constructive.
