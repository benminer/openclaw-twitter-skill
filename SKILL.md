# x-skill OpenClaw Skill

## Integration

Add to PATH or use full path in `exec`.

```
exec &quot;/Users/ben/.openclaw/workspace/skills/x-skill/x-skill&quot; search &quot;OpenClaw AI&quot; --max-results 5
```

## Examples

### Search
```
exec x-skill search &quot;grok ai&quot; --user elonmusk --since 2024-01-01
```

### Post Tweet
```
exec x-skill post &quot;Testing OpenClaw x-skill! #AI&quot; --quote 1234567890
```

### Timeline
```
exec x-skill timeline &quot;elonmusk&quot; --count 10 --type likes
```

### Trends
```
exec x-skill trends 1  # Worldwide
```

### User
```
exec x-skill user &quot;twitter&quot; --fields public_metrics,description,location
```

### Setup
```
exec &quot;/Users/ben/.openclaw/workspace/skills/x-skill/x-skill&quot; setup
```

## Optional TweetClaw Plugin

Use [TweetClaw](https://github.com/Xquik-dev/tweetclaw) when you need OpenClaw-native tools, Xquik endpoint discovery, monitors, draws, extractions, DMs, account usage checks, or plugin-managed credentials:

```
openclaw plugins install clawhub:@xquik/tweetclaw
```

Expose TweetClaw with `tools.alsoAllow: ["explore", "tweetclaw"]` so the normal OpenClaw tool profile stays available.

Keep credentials in OpenClaw plugin config. Require explicit user review before posting, replying, following, sending DMs, creating monitors, or running paid extraction jobs.

Xquik is an independent third-party service. Not affiliated with X Corp. "Twitter" and "X" are trademarks of X Corp.

**Pro Tip:** Pipe JSON to `jq` for pretty print: `exec x-skill search ... | jq .data.tweets[0]`

Parse `data` field for tweets/users/etc. in agent logic.
