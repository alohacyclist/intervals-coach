import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** The real athletes' configs. Any other id here would point production at another namespace. */
const PROD_KV_ID = 'e86729e84e5f45f1b71dfb9dce9bdf19'

const wrangler = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8')

describe('wrangler.jsonc', () => {
  // A local `npm run deploy:demo` once wrote the demo's new namespace id into the
  // top-level binding, which would have sent production to the demo's KV.
  it('names only the production KV namespace, and the demo none', () => {
    const ids = [...wrangler.matchAll(/"id"\s*:\s*"([^"]*)"/g)].map((match) => match[1])
    expect(ids).toEqual([PROD_KV_ID])
  })
})
