/**
 * Read (and if needed refresh) the Cloudflare OAuth credentials that
 * `wrangler login` stored on this machine.
 *
 * [WHY]:    The wrangler OAuth token is short-lived (about an hour). Every
 *           deploy script that used it therefore started failing with a
 *           cryptic "Invalid access token [code: 9109]" once it expired,
 *           even though the login itself was still valid — the refresh
 *           token was sitting right there, unused. This module hides that
 *           whole dance behind one function.
 * [INPUT]:  The wrangler config file (TOML) that `wrangler login` writes.
 * [OUTPUT]: A valid access token, refreshed in place when it had expired.
 * [BOUND]:  Only touches the local wrangler credential file. It never
 *           prints the token value — callers get it in memory.
 *
 * The client id below is wrangler's own public OAuth client id. It is not
 * a secret: it identifies the CLI application, not the user.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CLIENT_ID = '54d11594-84e4-41aa-b438-e81b8fa78ee7';
const TOKEN_URL = 'https://dash.cloudflare.com/oauth2/token';
/** wrangler stores the refresh token under this key. */
const REFRESH_KEY = 'refresh_token';
const ACCESS_KEY = 'oauth_token';
const EXPIRY_KEY = 'expiration_time';

/**
 * wrangler's config location differs per platform. This mirrors where it
 * actually writes on Windows, macOS and Linux.
 */
export function wranglerConfigPath(): string {
  const override = process.env.WRANGLER_CONFIG_PATH;
  if (override) return override;

  const home = os.homedir();
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA;
    if (appData) {
      return path.join(appData, 'xdg.config', '.wrangler', 'config', 'default.toml');
    }
  }
  return path.join(home, '.wrangler', 'config', 'default.toml');
}

/** Minimal reader for the flat `key = "value"` shape wrangler writes. */
function readTomlString(source: string, key: string): string | null {
  const match = source.match(new RegExp(`^\\s*${key}\\s*=\\s*"([^"]*)"`, 'm'));
  return match ? match[1] : null;
}

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

/**
 * Exchange the stored refresh token for a fresh access token and write it
 * back into the config file. Returns the new access token.
 */
async function refreshAccessToken(configPath: string, refreshToken: string): Promise<string> {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: CLIENT_ID,
    }).toString(),
  });

  const text = await response.text();
  let payload: TokenResponse;
  try {
    payload = JSON.parse(text) as TokenResponse;
  } catch {
    throw new Error(`Cloudflare OAuth returned non-JSON (HTTP ${response.status}): ${text.slice(0, 200)}`);
  }

  if (!response.ok || !payload.access_token) {
    throw new Error(
      `Cloudflare OAuth refresh failed (HTTP ${response.status}): ` +
        `${payload.error_description ?? payload.error ?? 'unknown error'}`,
    );
  }

  // Rewrite the file with the new credentials. The refresh token is
  // rotated too, so the old value must be replaced, not kept.
  let source = fs.readFileSync(configPath, 'utf8');
  const expiresIn = payload.expires_in ?? 3600;
  const expiry = new Date(Date.now() + expiresIn * 1000).toISOString();

  const replace = (key: string, value: string) => {
    const re = new RegExp(`^(\\s*${key}\\s*=\\s*)"[^"]*"`, 'm');
    source = re.test(source)
      ? source.replace(re, `$1"${value}"`)
      : `${source}\n${key} = "${value}"\n`;
  };

  replace(ACCESS_KEY, payload.access_token);
  replace(EXPIRY_KEY, expiry);
  if (payload.refresh_token) replace(REFRESH_KEY, payload.refresh_token);

  fs.writeFileSync(configPath, source, 'utf8');
  return payload.access_token;
}

/**
 * Return a usable Cloudflare access token for this machine.
 *
 * @param options.refresh  Force a refresh even when the stored token still
 *                         looks valid (useful right after a 9109).
 */
export async function getCloudflareOAuthToken(
  options: { refresh?: boolean } = {},
): Promise<string> {
  const configPath = wranglerConfigPath();

  if (!fs.existsSync(configPath)) {
    throw new Error(
      `No wrangler credentials at ${configPath}. Run "npx wrangler login" first.`,
    );
  }

  const source = fs.readFileSync(configPath, 'utf8');
  const accessToken = readTomlString(source, ACCESS_KEY);
  const refreshToken = readTomlString(source, REFRESH_KEY);
  const expiry = readTomlString(source, EXPIRY_KEY);

  const stillValid =
    accessToken && expiry && new Date(expiry).getTime() > Date.now() + 30_000;

  if (stillValid && !options.refresh) return accessToken;

  if (!refreshToken) {
    throw new Error(
      `The stored Cloudflare credential at ${configPath} has no refresh token — ` +
        'run "npx wrangler login" to sign in again.',
    );
  }

  return refreshAccessToken(configPath, refreshToken);
}
