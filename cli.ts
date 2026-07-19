#!/usr/bin/env bun
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import { TwitterApi } from 'twitter-api-v2';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { initializeCredentials } from './setup';

// Full mode fields (expensive)
const TWEET_FIELDS_FULL = 'created_at,author_id,public_metrics,lang';
const EXPANSIONS_FULL = 'author_id';
const USER_FIELDS_FULL = 'id,username,name,public_metrics';
const POST_TWEET_FIELDS = 'created_at,author_id,public_metrics,lang,attachments';
const POST_EXPANSIONS = 'author_id,attachments.media_keys';
const POST_USER_FIELDS = 'id,username,name,public_metrics';
const POST_MEDIA_FIELDS = 'type,url,preview_image_url,alt_text';

function loadConfig(argv: any): { client: TwitterApi; readOnly: boolean } {
  const defaultConfigPath = path.join(os.homedir(), '.openclaw/workspace/data/twitter/twitter-credentials.json');
  const configPath = argv.config || defaultConfigPath;
  
  // Check for Bearer token first (read-only mode)
  const bearerToken = process.env.X_AUTH_TOKEN || process.env.TWITTER_BEARER_TOKEN;
  if (bearerToken) {
    return {
      client: new TwitterApi(bearerToken),
      readOnly: true
    };
  }
  
  // Fall back to config file or OAuth 1.0a env vars
  let creds: Record<string, string> = {};
  if (fs.existsSync(configPath)) {
    creds = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    // Check for bearer token in config
    if (creds.bearerToken) {
      return {
        client: new TwitterApi(creds.bearerToken),
        readOnly: true
      };
    }
  } else {
    creds.apiKey = process.env.TWITTER_API_KEY || '';
    creds.apiSecret = process.env.TWITTER_API_SECRET || '';
    creds.accessToken = process.env.TWITTER_ACCESS_TOKEN || '';
    creds.accessSecret = process.env.TWITTER_ACCESS_SECRET || '';
  }
  
  // OAuth 1.0a mode (full access)
  const required = ['apiKey', 'apiSecret', 'accessToken', 'accessSecret'] as const;
  const hasAllCreds = required.every(key => creds[key]);
  
  if (!hasAllCreds) {
    throw new Error(`Missing Twitter credentials. Set X_AUTH_TOKEN env var for read-only access, or provide full OAuth credentials in ${configPath}`);
  }
  
  return {
    client: new TwitterApi({
      appKey: creds.apiKey,
      appSecret: creds.apiSecret,
      accessToken: creds.accessToken,
      accessSecret: creds.accessSecret
    }),
    readOnly: false
  };
}

async function withRetry<T>(fn: () => Promise<T>, argv: any, maxRetries = 3): Promise<T> {
  let lastError: any;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      if (!(error.code === 'TOO_MANY_REQUESTS')) {
        throw error;
      }
      const delay = (2 ** attempt) * 1000 + Math.floor(Math.random() * 1000);
      if (argv.verbose) {
        console.error(`Rate limited (attempt ${attempt + 1}/${maxRetries}), waiting ${delay}ms...`);
      }
      await Bun.sleep(delay);
    }
  }
  throw lastError;
}

function output(argv: any, success: boolean, data: any = null, errorMsg?: string) {
  const obj = {
    success,
    ...(success ? { data } : { error: errorMsg || 'Unknown error' })
  };
  console.log(JSON.stringify(obj, null, argv.json ? 2 : 0));
}

(async () => {
  const cli = yargs(hideBin(process.argv))
    .scriptName('x-skill')
    .version()
    .usage('$0 <command> [options]')
    .option('config', {
      type: 'string',
      describe: 'Credentials JSON path'
    })
    .option('verbose', {
      alias: 'v',
      type: 'boolean',
      describe: 'Verbose errors & rate limit info'
    })
    .option('json', {
      type: 'boolean',
      default: true,
      describe: 'JSON output (default)'
    })
    .strict()
    .demandCommand(1, 'No command specified. See --help.')
    .command('setup', 'Create a private credentials template', {}, (argv) => {
      try {
        const dataDir = path.join(os.homedir(), '.openclaw/workspace/data/twitter');
        const configPath = initializeCredentials(dataDir);
        output(argv, true, { message: 'Setup complete!', configPath });
      } catch (error: any) {
        output(argv, false, null, error.message);
      }
    })
    .command('search <query>', 'Search recent tweets (7 days)', (yargs) => {
      return yargs
        .positional('query', {
          describe: 'Search query',
          type: 'string'
        })
        .option('max-results', {
          alias: 'max',
          type: 'number',
          default: 10,
          describe: 'Max results (10-100)'
        })
        .option('since', {
          type: 'string',
          describe: 'Start date YYYY-MM-DD'
        })
        .option('until', {
          type: 'string',
          describe: 'End date YYYY-MM-DD'
        })
        .option('user', {
          type: 'string',
          describe: 'Filter by username'
        })
        .option('full', {
          type: 'boolean',
          default: false,
          describe: 'Full mode: include author, metrics, timestamps (more expensive)'
        });
    }, async (argv) => {
      try {
        const { client } = loadConfig(argv);
        let query = argv.query as string;
        
        // Add user filter to query string if specified
        if (argv.user) {
          query = `from:${argv.user} ${query}`;
        }
        
        const params: any = {
          max_results: Math.max(10, Math.min(100, argv['max-results'] as number))
        };
        
        // Only add expensive fields in full mode
        if (argv.full) {
          params['tweet.fields'] = TWEET_FIELDS_FULL;
          params['expansions'] = EXPANSIONS_FULL;
          params['user.fields'] = USER_FIELDS_FULL;
        }
        
        if (argv.since) {
          params.start_time = `${argv.since}T00:00:00.000Z`;
        }
        if (argv.until) {
          params.end_time = `${argv.until}T23:59:59.999Z`;
        }
        
        const res = await withRetry(() => client.v2.search(query, params), argv);
        const tweets = (res.data?.data || res.data || []) as Array<
          Record<string, any>
        >;
        
        // Only process expansions in full mode
        if (argv.full) {
          const includes = res.data?.includes || res.includes || {};
          const users = includes?.users || [];
          const userMap = new Map(users.map((u: any) => [u.id, u]));
          for (const tweet of tweets) {
            if (tweet.author_id) {
              tweet.author = userMap.get(tweet.author_id);
              delete tweet.author_id;
            }
          }
        }
        
        output(argv, true, { tweets });
      } catch (error: any) {
        if (argv.verbose) console.error(error);
        output(argv, false, null, error.message);
      }
    })
    .command('post <text>', 'Post a tweet', (yargs) => {
      return yargs
        .positional('text', {
          describe: 'Tweet text',
          type: 'string'
        })
        .option('reply-to', {
          type: 'string',
          describe: 'Reply to tweet ID'
        })
        .option('quote', {
          type: 'string',
          describe: 'Quote tweet ID'
        })
        .option('media', {
          type: 'array',
          describe: 'Media URLs (max 4)'
        });
    }, async (argv) => {
      try {
        const text = argv.text as string;
        if (text.length > 280) throw new Error('Tweet text must be <= 280 chars');
        const { client, readOnly } = loadConfig(argv);
        if (readOnly) {
          throw new Error('Posting requires OAuth 1.0a credentials (not Bearer token). Current mode is read-only.');
        }
        const tweet: any = { text };
        if (argv['reply-to']) {
          tweet.reply = { in_reply_to_tweet_id: argv['reply-to'] as string };
        }
        if (argv.quote) {
          tweet.quote_tweet_id = argv.quote as string;
        }
        let mediaIds: string[] = [];
        if (argv.media && (argv.media as string[]).length) {
          if ((argv.media as string[]).length > 4) throw new Error('Max 4 media');
          mediaIds = await Promise.all((argv.media as string[]).map(async (url: string) => {
            return await withRetry(async () => {
              const res = await fetch(url);
              if (!res.ok) throw new Error(`Fetch media failed: ${res.status}`);
              const buf = Buffer.from(await res.arrayBuffer());
              const mime = res.headers.get('content-type') || 'image/jpeg';
              if (!mime.startsWith('image/') && !mime.startsWith('video/')) {
                throw new Error(`Invalid media MIME: ${mime}`);
              }
              return client.v1.uploadMedia(buf, { mimeType: mime });
            }, argv);
          }));
          tweet.media = { media_ids: mediaIds };
        }
        const posted = await withRetry(() => client.v2.tweet(tweet), argv);
        // Get expanded tweet
        const full = await withRetry(() => client.v2.singleTweet(posted.data.id, {
          'tweet.fields': POST_TWEET_FIELDS,
          'expansions': POST_EXPANSIONS,
          'user.fields': POST_USER_FIELDS,
          'media.fields': POST_MEDIA_FIELDS
        }), argv);
        output(argv, true, full);
      } catch (error: any) {
        if (argv.verbose) console.error(error);
        output(argv, false, null, error.message);
      }
    })
    .command('timeline <username>', 'User timeline', (yargs) => {
      return yargs
        .positional('username', {
          describe: 'Username without @',
          type: 'string'
        })
        .option('count', {
          alias: 'c',
          type: 'number',
          default: 10,
          describe: 'Max tweets (5-100)'
        })
        .option('type', {
          choices: ['tweets', 'likes', 'media'] as const,
          default: 'tweets' as const,
          describe: 'tweets | likes | media'
        })
        .option('full', {
          type: 'boolean',
          default: false,
          describe: 'Full mode: include author, metrics, timestamps (more expensive)'
        });
    }, async (argv) => {
      try {
        const { client } = loadConfig(argv);
        const userRes = await withRetry(() => client.v2.userByUsername(argv.username as string), argv);
        const userId = userRes.data.id;
        const params: any = {
          max_results: Math.max(5, Math.min(100, argv.count as number))
        };
        
        // Only add expensive fields in full mode
        if (argv.full) {
          params['tweet.fields'] = TWEET_FIELDS_FULL;
          params['expansions'] = EXPANSIONS_FULL;
          params['user.fields'] = USER_FIELDS_FULL;
        }
        
        let res;
        if ((argv.type as string) === 'likes') {
          res = await withRetry(
            () => client.v2.userLikedTweets(userId, params),
            argv
          );
        } else {
          res = await withRetry(() => client.v2.userTimeline(userId, params), argv);
        }
        
        let tweets = (res.data?.data || res.data || []) as Array<
          Record<string, any>
        >;
        
        if ((argv.type as string) === 'media') {
          tweets = tweets.filter((t: any) => t.attachments?.media_keys?.length);
        }
        
        // Only process expansions in full mode
        if (argv.full) {
          const includes = res.data?.includes || res.includes || {};
          const users = includes?.users || [];
          const userMap = new Map(users.map((u: any) => [u.id, u]));
          for (const tweet of tweets) {
            if (tweet.author_id) {
              tweet.author = userMap.get(tweet.author_id);
              delete tweet.author_id;
            }
          }
        }
        
        output(argv, true, { user: userRes.data, tweets });
      } catch (error: any) {
        if (argv.verbose) console.error(error);
        output(argv, false, null, error.message);
      }
    })
    .command('trends [woeid]', 'Trending topics', {}, async (argv) => {
      try {
        const woeid = argv.woeid || 1;
        const { client } = loadConfig(argv);
        const trends = await withRetry(() => client.v1.trendsByPlace(woeid as number), argv);
        output(argv, true, trends);
      } catch (error: any) {
        if (argv.verbose) console.error(error);
        output(argv, false, null, error.message);
      }
    })
    .command('user <username>', 'Get user info', (yargs) => {
      return yargs
        .positional('username', {
          describe: 'Username without @',
          type: 'string'
        })
        .option('full', {
          type: 'boolean',
          default: false,
          describe: 'Full mode: include metrics, description (more expensive)'
        })
        .option('fields', {
          type: 'string',
          describe: 'Extra user.fields (comma sep, implies --full)'
        });
    }, async (argv) => {
      try {
        const { client } = loadConfig(argv);
        const params: any = {};
        
        // Only add fields in full mode or if custom fields specified
        if (argv.full || argv.fields) {
          let ufields = 'public_metrics,description';
          if (argv.fields) {
            ufields += `,${argv.fields}`;
          }
          params['user.fields'] = ufields;
        }
        
        const user = await withRetry(() => client.v2.userByUsername(argv.username as string, params), argv);
        output(argv, true, user);
      } catch (error: any) {
        if (argv.verbose) console.error(error);
        output(argv, false, null, error.message);
      }
    });
  try {
    await cli.parseAsync();
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
})();
