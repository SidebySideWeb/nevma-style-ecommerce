import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Load repo-root .env into process.env without overwriting existing keys. */
export function loadStudioEnv() {
  for (const f of [resolve(process.cwd(), '../../.env'), resolve(process.cwd(), '.env')]) {
    if (!existsSync(f)) continue;
    for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (!m || process.env[m[1]!]) continue;
      process.env[m[1]!] = m[2]!.replace(/^["']|["']$/g, '');
    }
  }
}
