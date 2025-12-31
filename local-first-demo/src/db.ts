import { createCollection } from '@tanstack/react-db'
import { electricCollectionOptions } from '@tanstack/electric-db-collection'
import { z } from 'zod'

const todoSchema = z.object({
  id: z.string(),
  text: z.string(),
  completed: z.boolean(),
})

export type Todo = z.infer<typeof todoSchema>

const api = {
  todos: {
    create: async (data: Todo) => {
      const res = await fetch('http://localhost:3001/api/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!res.ok) throw new Error('Failed to create todo')
      return res.json()
    },
    update: async ({ where, data }: { where: { id: string }, data: Partial<Todo> }) => {
      const res = await fetch(`http://localhost:3001/api/todos/${where.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!res.ok) throw new Error('Failed to update todo')
      return res.json()
    },
    delete: async ({ where }: { where: { id: string } }) => {
        const res = await fetch(`http://localhost:3001/api/todos/${where.id}`, {
            method: 'DELETE',
        })
        if (!res.ok) throw new Error('Failed to delete todo')
        return res.json()
    }
  }
}

export const todosCollection = createCollection(
  electricCollectionOptions({
    id: 'todos',
    schema: todoSchema,
    getKey: (item) => item.id,
    shapeOptions: {
      url: 'http://localhost:3001/api/todos',
      params: { table: 'todos' },
    },

    onInsert: async ({ transaction }) => {
      const newItem = transaction.mutations[0].modified
      const response = await api.todos.create(newItem)
      return { txid: response.txid }
    },

    onUpdate: async ({ transaction }) => {
      const { original, changes } = transaction.mutations[0]
      const response = await api.todos.update({
        where: { id: original.id },
        data: changes
      })
      return { txid: response.txid }
    },
    onDelete: async ({ transaction }) => {
        const { original } = transaction.mutations[0]
        const response = await api.todos.delete({
            where: { id: original.id }
        })
        return { txid: response.txid }
    }
  })
)
