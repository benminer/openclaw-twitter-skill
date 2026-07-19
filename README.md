# x-skill

A Twitter (X) CLI skill for OpenClaw.

## Installation

```bash
cd /Users/ben/.openclaw/workspace/skills/x-skill/
bun install
bun run build
chmod +x x-skill  # optional, bun binary is executable
```

## Setup

### Option 1: Bearer Token (Read-Only, Recommended for Starting)

Set the `X_AUTH_TOKEN` environment variable with your Twitter Bearer token:

```bash
export X_AUTH_TOKEN="your_bearer_token_here"
```

This enables read-only access: `search`, `timeline`, `trends`, and `user` commands work. The `post` command will return an error.

### Option 2: OAuth 1.0a (Full Access)

```bash
./x-skill setup
```

This creates `~/.openclaw/workspace/data/twitter/twitter-credentials.json`. Edit it with your full Twitter API credentials from [developer.twitter.com](https://developer.twitter.com/) (API Key, API Secret, Access Token, Access Token Secret).

Full access enables posting tweets via the `post` command.

### Option 3: TweetClaw OpenClaw Plugin

If you want OpenClaw-native tools instead of invoking this CLI through `exec`, or you need Xquik-backed endpoints such as monitors, draws, extractions, DMs, and account usage checks, install [TweetClaw](https://github.com/Xquik-dev/tweetclaw) separately:

```bash
openclaw plugins install clawhub:@xquik/tweetclaw
```

Expose its optional tools without replacing your normal OpenClaw tool profile:

```json
{
  "tools": {
    "alsoAllow": ["explore", "tweetclaw"]
  }
}
```

Keep Xquik credentials in OpenClaw plugin config, not prompts, logs, or checked-in files. Ask for explicit review before posting, replying, following, sending DMs, creating monitors, or running paid extraction jobs.

Xquik is an independent third-party service. Not affiliated with X Corp. "Twitter" and "X" are trademarks of X Corp.

## Commands

```
./x-skill search \"query\" [--max-results 10] [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--user username] [--full]
./x-skill post \"text\" [--reply-to id] [--quote id] [--media url1 url2]
./x-skill timeline username [--count 10] [--type tweets|likes|media] [--full]
./x-skill trends [woeid=1]
./x-skill user username [--full] [--fields public_metrics,description]
./x-skill setup
```

**Output:** JSON `{success: true/false, data: {...}, error: \"...\"}`

**Global options:** `--config path --verbose --json`

## Cost Optimization

By default, commands use **lean mode** (minimal fields) to reduce API costs:
- Returns only tweet text and ID
- No author info, timestamps, or metrics
- Much cheaper per request

Use `--full` flag when you need complete data:
```
./x-skill search "AI" --full           # Includes author, metrics, timestamps
./x-skill timeline elonmusk --full     # Full user data + tweet details
./x-skill user openai --full           # User metrics + description
```

**Defaults optimized for cost:**
- `search`: 10 results (was 10)
- `timeline`: 10 tweets (was 20)
- Lean mode by default (can add `--full` when needed)

## Notes

- Free tier v2 API access required.
- OAuth 1.0a user auth for full features (post, timeline).
- Media: HTTP URLs (images/videos), auto-upload, max 4.
- Rate limits: auto-retry with backoff.
- Tweet expansion: includes author, media details.
