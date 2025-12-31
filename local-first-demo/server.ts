import { Hono } from 'hono'
import { cors } from 'hono/cors'
import pkg from 'pg'
import { ELECTRIC_PROTOCOL_QUERY_PARAMS } from "@electric-sql/client"

const { Pool } = pkg

const pool = new Pool({
  connectionString: 'postgresql://postgres:password@localhost:54321/electric?sslmode=disable',
})

const app = new Hono()

app.use('/*', cors())

const electricBaseUrl = 'http://localhost:3000/v1/shape'

// Proxy for Electric Shapes
app.get('/api/todos', async (c) => {
  const url = new URL(c.req.url)
  const originUrl = new URL(electricBaseUrl)

  // Passthrough parameters from electric client
  url.searchParams.forEach((value, key) => {
    if (ELECTRIC_PROTOCOL_QUERY_PARAMS.includes(key)) {
      originUrl.searchParams.set(key, value)
    }
  })

  originUrl.searchParams.set("table", "todos")

  try {
    const response = await fetch(originUrl.toString())
    const headers = new Headers(response.headers)
    headers.delete("content-encoding")
    headers.delete("content-length")

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    })
  } catch (e) {
    console.error('Error fetching shape:', e)
    return c.json({ error: 'Failed to fetch shape' }, 500)
  }
})

// CRUD for Postgres

// Create
app.post('/api/todos', async (c) => {
  const body = await c.req.json()
  const { id, text, completed } = body

  if (!id || !text) {
    return c.json({ error: 'Missing id or text' }, 400)
  }

  try {
    // Generate txid inside transaction
    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      const txidRes = await client.query("SELECT pg_current_xact_id()::xid::text as txid")
      const txid = parseInt(txidRes.rows[0].txid, 10)

      const query = 'INSERT INTO todos (id, text, completed) VALUES ($1, $2, $3) RETURNING *'
      const values = [id, text, completed || false]
      const res = await client.query(query, values)

      await client.query('COMMIT')

      return c.json({ todo: res.rows[0], txid })
    } catch (e) {
      await client.query('ROLLBACK')
      throw e
    } finally {
      client.release()
    }
  } catch (err: any) {
    console.error(err)
    return c.json({ error: err.message }, 500)
  }
})

// Update
app.put('/api/todos/:id', async (c) => {
  const id = c.req.param('id')
  const body = await c.req.json()

  const { text, completed } = body

  // Build dynamic update
  const fields = []
  const values = []
  let idx = 1

  if (text !== undefined) {
    fields.push(`text = $${idx++}`)
    values.push(text)
  }
  if (completed !== undefined) {
    fields.push(`completed = $${idx++}`)
    values.push(completed)
  }

  if (fields.length === 0) return c.json({ error: 'No fields to update' }, 400)

  values.push(id)

  try {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      const txidRes = await client.query("SELECT pg_current_xact_id()::xid::text as txid")
      const txid = parseInt(txidRes.rows[0].txid, 10)

      const query = `UPDATE todos SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`
      const res = await client.query(query, values)

      await client.query('COMMIT')
      return c.json({ todo: res.rows[0], txid })
    } catch (e) {
      await client.query('ROLLBACK')
      throw e
    } finally {
      client.release()
    }
  } catch (err: any) {
     return c.json({ error: err.message }, 500)
  }
})

// Delete
app.delete('/api/todos/:id', async (c) => {
  const id = c.req.param('id')

  try {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      const txidRes = await client.query("SELECT pg_current_xact_id()::xid::text as txid")
      const txid = parseInt(txidRes.rows[0].txid, 10)

      const query = 'DELETE FROM todos WHERE id = $1 RETURNING *'
      const res = await client.query(query, [id])

      await client.query('COMMIT')
      return c.json({ todo: res.rows[0], txid })
    } catch (e) {
      await client.query('ROLLBACK')
      throw e
    } finally {
      client.release()
    }
  } catch (err: any) {
    return c.json({ error: err.message }, 500)
  }
})

export default {
    port: 3001,
    fetch: app.fetch
}
