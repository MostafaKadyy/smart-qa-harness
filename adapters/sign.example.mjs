// Only for an API that signs its requests. Copy to adapters/sign.mjs, change it to your rule,
// and set "signer": "adapters/sign.mjs" under "api" in qe.config.json. Keys stay in secrets/.
// `form` is true for a multipart body (--form): the gate cannot give you its bytes, so `body` is empty then.
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export async function sign({ method, url, body, form, root }) {
  if (form) throw new Error('this signer does not know how your API signs a multipart form');
  let signingKey;
  // The parser's own message quotes the file, so it is not passed on.
  try { ({ signingKey } = JSON.parse(readFileSync(join(root, 'secrets', 'signing.json'), 'utf8'))); } catch { throw new Error('secrets/signing.json is missing or not valid JSON'); }
  const timestamp = String(Math.floor(Date.now() / 1000));
  const text = [method, url.pathname + url.search, timestamp, body].join('\n');
  return { 'x-timestamp': timestamp, 'x-signature': createHmac('sha256', signingKey).update(text).digest('hex') };
}
