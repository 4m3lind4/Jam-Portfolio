# Jam's chatbot worker

The phone chat on the site (`static/chat-bot.js`) sends the conversation here. The worker adds what the bot knows (`bot-context.json`, written by every site build) and asks Google's Gemini on the **free tier**. The API key is stored as a Cloudflare secret, so it never reaches the browser or the repo.

## Costs: why this stays at $0

- **Cloudflare Workers free plan:** no card needed. Over the limits, requests fail. You are never billed.
- **Gemini:** make the key in a Google AI Studio project **with no billing account linked**. When the free quota runs out, Gemini answers "quota exceeded" and the bot says it's busy. It can't charge you.
- Note: Google may use free-tier prompts to improve its models. Everything the bot knows is already public on the site, but visitors' questions go to Google too.

## Abuse limits (in `wrangler.toml` and `src/index.js`)

| Guard | Default |
| --- | --- |
| Allowed origins | the GitHub Pages site, localhost:3000 |
| Message length | 500 characters, last 10 messages |
| Per-visitor burst | 6 messages a minute |
| Per-visitor daily | 30 messages |
| Whole site daily | 300 messages |
| Answer length | 700 tokens |

## One-time setup

1. **Gemini key.** Go to https://aistudio.google.com/apikey, create a key in a new project, and don't add billing. Check the project's rate limits page for which models are free, and set `GEMINI_MODEL` in `wrangler.toml` to one of them.
2. **Cloudflare account.** Sign up for free at https://dash.cloudflare.com, then in this folder run `npx wrangler login`.
3. **Daily counters.** Run `npx wrangler kv namespace create COUNTS` and paste the id it prints into `wrangler.toml`.
4. **The key, as a secret.** Run `npx wrangler secret put GEMINI_API_KEY` and paste the key when asked. It's stored encrypted at Cloudflare. It's never in a file.
5. **Deploy.** Run `npx wrangler deploy`. It prints a URL like `https://jam-chat.<you>.workers.dev`.
6. **Point the site at it.** In `site.config.mjs`, set `chat.endpoint` to that URL plus `/chat`, then push. The next build turns the bot on.

If a key ever leaks, delete it in AI Studio, make a new one, and run step 4 again.

## Trying it locally

```bash
cd chat-worker && cp .dev.vars.example .dev.vars   # MOCK=1: test replies, no key needed
npx wrangler dev                                    # worker on http://localhost:8787
```

In another terminal, from the repo root:

```bash
CHAT_ENDPOINT=http://localhost:8787/chat npm run build:mock && npm run preview
```

To try real answers locally, put `GEMINI_API_KEY=...` in `.dev.vars`. That file is git-ignored.
