import fs from 'fs';
import path from 'path';

const CREDENTIAL_TEMPLATE = {
  comment: 'Option 1: Bearer token (read-only)',
  bearerToken: 'YOUR_BEARER_TOKEN_HERE',
  comment2: 'Option 2: OAuth 1.0a (full access, remove bearerToken above)',
  apiKey: 'YOUR_API_KEY_HERE',
  apiSecret: 'YOUR_API_SECRET_HERE',
  accessToken: 'YOUR_ACCESS_TOKEN_HERE',
  accessSecret: 'YOUR_ACCESS_SECRET_HERE'
};

export function initializeCredentials(dataDir: string): string {
  fs.mkdirSync(dataDir, { recursive: true });
  const configPath = path.join(dataDir, 'twitter-credentials.json');

  try {
    fs.writeFileSync(
      configPath,
      `${JSON.stringify(CREDENTIAL_TEMPLATE, null, 2)}\n`,
      {
        encoding: 'utf8',
        flag: 'wx',
        mode: 0o600
      }
    );
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'EEXIST') {
      throw new Error(
        `Credentials already exist at ${configPath}. Refusing to overwrite them.`
      );
    }
    throw error;
  }

  return configPath;
}
