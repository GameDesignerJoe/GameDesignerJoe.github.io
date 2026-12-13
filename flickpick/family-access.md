# Family access (no API key needed)

Family members type a shared passcode once (Settings → Smart Features). The
server then uses its own AI key for their smart searches and picks.

## One-time setup in Vercel

Project → Settings → Environment Variables, then redeploy:

| Variable | Required | What it is |
| --- | --- | --- |
| `FAMILY_PASSCODE` | yes | The passcode you hand out. 6+ characters, not case-sensitive. Comma-separate several to give different people different ones. |
| `FAMILY_AI_KEY` | yes | The API key family calls use. Grok (`xai-…`), Groq (`gsk_…`), Claude (`sk-ant-…`) and Gemini (`AIza…`) keys are recognised automatically. For anything else, set `FAMILY_AI_PROVIDER`. |
| `FAMILY_DAILY_LIMIT` | no | Max smart calls per day, everyone combined. Default 400. |
| `FAMILY_AI_BASE_URL` | no | Any OpenAI-compatible endpoint. Default `https://api.groq.com/openai/v1`. |
| `FAMILY_AI_MODEL` | no | Default `llama-3.3-70b-versatile`. |
| `FAMILY_AI_PROVIDER` | no | `custom` (default), or `anthropic` / `openai` / `google` / `xai` / `groq` / `fal` to use that provider's key instead. |
| `FAMILY_TZ` | no | Timezone the daily limit resets in. Default `America/Los_Angeles`. |

## How it behaves

- Wrong passcode: the app says so in Settings.
- Daily limit reached, or the AI service is rate-limiting: smart features pause
  for 30 minutes at a time and the app runs in its no-AI mode (title search with
  typo correction, similar shows, basic rows). Nothing breaks.
- A person's own API key, if they add one, is always used instead.
- To revoke access, change `FAMILY_PASSCODE` and redeploy.

The passcode and key are never logged and never sent to the browser. Code:
`lib/recommend-core.js`.
