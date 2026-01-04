import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';

const app = new Hono();

app.use('/*', cors());

app.get('/', (c) => {
  return c.text('OmniShell Backend Running');
});

// Proxy or API endpoints can be added here
app.get('/api/status', (c) => {
  return c.json({ status: 'ok', time: new Date().toISOString() });
});

const port = 8080;
console.log(`Server is running on port ${port}`);

serve({
  fetch: app.fetch,
  port
});
