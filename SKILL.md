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

**Pro Tip:** Pipe JSON to `jq` for pretty print: `exec x-skill search ... | jq .data.tweets[0]`

Parse `data` field for tweets/users/etc. in agent logic.