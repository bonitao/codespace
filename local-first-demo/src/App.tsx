import { useState } from 'react'
import { useLiveQuery } from '@tanstack/react-db'
import { todosCollection } from './db'
import { Button } from './components/ui/button'
import { Input } from './components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from './components/ui/card'
import { Checkbox } from './components/ui/checkbox'
import { Trash2 } from 'lucide-react'

function App() {
  return (
    <div className="container mx-auto p-4 max-w-md">
      <Card>
        <CardHeader>
          <CardTitle>Local-First Todos</CardTitle>
        </CardHeader>
        <CardContent>
          <TodoList />
        </CardContent>
      </Card>
    </div>
  )
}

function TodoList() {
  const todos = useLiveQuery(() => todosCollection, [])
  const [newTodo, setNewTodo] = useState('')

  const addTodo = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTodo.trim()) return

    todosCollection.insert({
      id: crypto.randomUUID(),
      text: newTodo,
      completed: false,
    })
    setNewTodo('')
  }

  return (
    <div className="space-y-4">
      <form onSubmit={addTodo} className="flex space-x-2">
        <Input
          type="text"
          placeholder="Add a new todo..."
          value={newTodo}
          onChange={(e) => setNewTodo(e.target.value)}
        />
        <Button type="submit">Add</Button>
      </form>

      <div className="space-y-2">
        {todos.data?.map((todo) => (
          <div
            key={todo.id}
            className="flex items-center justify-between p-2 border rounded hover:bg-gray-50"
          >
            <div className="flex items-center space-x-2">
              <Checkbox
                checked={todo.completed}
                onCheckedChange={(checked: boolean) => {
                  todosCollection.update(todo.id, (draft) => {
                    draft.completed = !!checked
                  })
                }}
              />
              <span className={todo.completed ? 'line-through text-gray-500' : ''}>
                {todo.text}
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                // @ts-ignore
                todosCollection.delete([todo.id])
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
        {todos.isLoading && <div className="text-center text-gray-500">Loading...</div>}
        {!todos.isLoading && todos.data?.length === 0 && (
          <div className="text-center text-gray-500">No todos yet.</div>
        )}
      </div>
    </div>
  )
}

export default App
