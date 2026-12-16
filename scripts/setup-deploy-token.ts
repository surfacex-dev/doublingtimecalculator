/**
 * setup-deploy-token.ts
 *
 * Write the Cloudflare API token into the GitHub repository secret that the
 * Deploy workflow reads — WITHOUT the Cloudflare dashboard's web form.
 *
 * [WHY]: A token pasted into a browser form picks up whitespace, gets
 *        truncated, or arrives already rolled. Cloudflare's current token
 *        format is prefix + 40 body + 8 checksum (53 characters) with a
 *        checksum in the tail: a single lost character invalidates it and
 *        the API answers "Invalid API Token" (code 1000) with no hint about
 *        what went wrong. This script therefore:
 *          1. reads the token from a file (never from a command line, where
 *             it would land in the shell history and the process list),
 *          2. checks the shape BEFORE writing anything,
 *          3. pipes it into `gh secret set` over stdin.
 *
 * [USAGE]: pnpm setup-deploy-token -- <path-to-token-file>
 *
 * The token file should contain ONLY the token — no trailing newline is
 * required, but a BOM or quotes must be removed first.
 */

import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';

const SECRET_NAME = 'CLOUDFLARE_API_TOKEN';
// cfut_ = user API token, cfat_ = account API token, cfk_ = global API key.
// Each is prefix + 40 body characters + 8 checksum characters.
const TOKEN_SHAPE = /^(cfut_|cfat_|cfk_)[A-Za-z0-9]{40}[0-9a-fA-F]{8}$/;

function fail(message: string): never {
  console.error(`\n❌ ${message}\n`);
  process.exit(1);
}

function main(): void {
  const args = process.argv.slice(2).filter((arg) => arg !== '--');
  const file = args[0];

  if (!file) {
    console.error('Usage: pnpm setup-deploy-token -- <path-to-token-file>');
    console.error('The file must contain only the Cloudflare API token.');
    process.exit(1);
  }

  const resolved = path.resolve(file);
  if (!fs.existsSync(resolved)) fail(`Token file not found: ${resolved}`);

  const raw = fs.readFileSync(resolved, 'utf8');
  const token = raw.replace(/^\uFEFF/, '').trim();

  if (!token) fail(`Token file is empty: ${resolved}`);

  console.log(`Token length: ${token.length}`);
  if (!TOKEN_SHAPE.test(token)) {
    console.log('Shape check: ✗ does not match cfut_/cfat_/cfk_ + 40 + 8');
    fail(
      'This is not a current Cloudflare API token. Expected 53 characters: ' +
        'a 5-character prefix (cfut_ / cfat_ / cfk_) + 40 body + 8 checksum. ' +
        'Copy the token from Cloudflare → My Profile → API Tokens (it is shown only once), ' +
        'and paste it into the file with no quotes, spaces or extra text.',
    );
  }
  console.log('Shape check: ✓ cfut_/cfat_/cfk_ + 40 + 8 checksum');

  const result = spawnSync('gh', ['secret', 'set', SECRET_NAME], {
    input: token,
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });

  if (result.error) fail(`Could not run gh: ${result.error.message}`);
  if (result.status !== 0) {
    fail(`gh secret set failed (exit ${result.status}):\n${result.stderr || ''}`);
  }

  console.log(`\n✅ ${SECRET_NAME} updated in the repository.`);
  console.log('Trigger the deploy:  gh workflow run deploy.yml --ref main');
}

main();
