/**
 * The API with the demo data and no sign-in, for looking at the app locally:
 * `npm run demo:server`, with `npm run dev:web` next to it.
 * `fresh` starts without a config, so the onboarding shows.
 */
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { MissingConfigError } from '../src/coach/config-schema.ts'
import type { CoachConfig } from '../src/coach/types.ts'
import { demoData, fixtureSource } from '../server/demo/source.ts'
import { createApiRoutes, localToday } from '../server/routes.ts'

const PORT = 8787
let stored: CoachConfig | null = process.argv[2] === 'fresh' ? null : demoData(localToday()).config

const app = new Hono()
app.get('/api/me', (context) =>
  context.json({ mode: 'single', authenticated: true, onboarded: stored !== null, name: 'Demo' }),
)
app.route(
  '/',
  createApiRoutes(async () => ({
    // Read per request, so the data follows the day when the server runs past midnight.
    source: fixtureSource(demoData(localToday())),
    store: {
      load: async () => {
        if (stored === null) throw new MissingConfigError()
        return stored
      },
      save: async (config) => (stored = config),
    },
  })),
)

serve({ fetch: app.fetch, port: PORT }, ({ port }) => {
  console.log(`demo api → http://localhost:${port}`)
})
