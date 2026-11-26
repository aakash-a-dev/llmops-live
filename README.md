# LLMOps Live

An interactive portal for teaching LLMOps in a live session. The presenter drives the screens from `/present`; attendees join from their own browsers and take part. Every model call is traced, costed and shown back to the room at the end.

## The session

| # | Page | What attendees do | What it teaches |
|---|---|---|---|
| 00 | Join the session | Enter a name and the room code | |
| 01 | v1 · Prototype | Ask the support bot anything | A one-line prompt with no company knowledge guesses confidently |
| 02 | v2 · Grounded | Run the same question again | Retrieval (RAG) plus a "cite or say you don't know" rule fixes trust without a bigger model |
| 03 | v3 · Production | Run it once more | A bigger model, a fixed reply format and a second model that fact-checks every claim: most reliable, most expensive |
| 04 | Be the judge | Score three answers from 1 to 5 | Humans and LLM judges both miss confident errors; a rubric fixes it |
| 05 | Break the bot | Try to extract a hidden code across three levels | Prompts are not security; guardrails outside the model are |
| 06 | This session, monitored | Look at the metrics and trace log | Monitoring: tokens, cost, latency and what the guards stopped |

Each version page shows the same question as branches (v1, v2, v3), replays that version's code line by line with `# NEW` on the lines that changed, and has a **For business** view that explains the change in plain words. The knowledge base the bot answers from is shown on screen and downloadable from `/api/docs`.

## Run it

```bash
npm install
cp .env.example .env        # add a Bedrock API key, or set LLM_PROVIDER=mock
npm run dev -- -p 4100
```

The terminal prints the room code and the presenter link (`/present?key=...`). Set `ROOM_CODE` and `HOST_KEY` in `.env` to keep them fixed.

### Model providers (`LLM_PROVIDER`)

- `mock`: no model calls, free, for rehearsing
- `mantle-openai`: gpt-oss-20b and gpt-oss-120b through Amazon Bedrock Mantle (`AWS_BEARER_TOKEN_BEDROCK`)
- `mantle-claude`: Claude through Amazon Bedrock Mantle (needs model access on the AWS account)

Safety limits: `SESSION_BUDGET_USD` stops all model calls once reached, `RATE_LIMIT_PER_MINUTE` limits each attendee, and Break the bot caps attempts per level.

### Remote attendees

Run a Cloudflare quick tunnel next to the dev server and share the URL it prints:

```bash
npx cloudflared tunnel --url http://localhost:4100
```

`next.config.ts` already allows `*.trycloudflare.com` as a dev origin. State lives in memory, so restarting the server clears the room; **Reset results** in the presenter sidebar does the same without dropping attendees.

### Presenter keys

`←` `→` move between pages, `R` reveals or hides the answers on Be the judge and Break the bot.

## Stack

Next.js 16, React 19, Tailwind CSS 4, [@heigin/ui](https://www.npmjs.com/package/@heigin/ui) components, and two components from Kokonut UI (MIT, vendored in `src/components/kokonutui`).

## License

MIT
