import { afterEach, describe, expect, test } from 'bun:test';
import fs from 'fs';
import os from 'os';
import path from 'path';

import { initializeCredentials } from './setup';

const temporaryDirectories: string[] = [];

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

function temporaryDataDirectory(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'x-skill-setup-'));
  temporaryDirectories.push(root);
  return path.join(root, 'nested', 'data');
}

describe('initializeCredentials', () => {
  test('creates a private template without depending on the working directory', () => {
    const dataDir = temporaryDataDirectory();

    const configPath = initializeCredentials(dataDir);
    const contents = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const permissions = fs.statSync(configPath).mode & 0o777;

    expect(configPath).toBe(path.join(dataDir, 'twitter-credentials.json'));
    expect(contents.bearerToken).toBe('YOUR_BEARER_TOKEN_HERE');
    expect(contents.apiKey).toBe('YOUR_API_KEY_HERE');
    expect(permissions).toBe(0o600);
  });

  test('refuses to overwrite existing credentials', () => {
    const dataDir = temporaryDataDirectory();
    fs.mkdirSync(dataDir, { recursive: true });
    const configPath = path.join(dataDir, 'twitter-credentials.json');
    fs.writeFileSync(configPath, '{"accessToken":"keep-me"}');

    expect(() => initializeCredentials(dataDir)).toThrow(
      `Credentials already exist at ${configPath}. Refusing to overwrite them.`
    );
    expect(fs.readFileSync(configPath, 'utf8')).toBe(
      '{"accessToken":"keep-me"}'
    );
  });
});
