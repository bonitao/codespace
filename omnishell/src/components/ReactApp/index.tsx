import React, { useState, useEffect } from 'react';
import { sync } from '../../lib/sync';

export default function ReactApp() {
  if (!sync) return <div>Loading Database...</div>;

  // Custom hook since useCollection/useLiveQuery setup is complex without full query adapter
  const [todos, setTodos] = useState(() => sync.todos.toArray);

  useEffect(() => {
    // Subscribe to changes
    if (sync.todos.subscribeChanges) {
        return sync.todos.subscribeChanges(() => {
            setTodos(sync.todos.toArray);
        });
    }
  }, []);

  return (
    <div className="card w-96 bg-base-100 shadow-xl m-4">
      <div className="card-body">
        <h2 className="card-title text-primary">React Island</h2>
        <p>Managed by React + Zustand (TanStack DB)</p>
        <ul className="menu bg-base-200 w-full rounded-box">
          {todos?.map((todo) => (
            <li key={todo.id}>
              <a>
                <input type="checkbox" checked={todo.completed} className="checkbox checkbox-xs" readOnly />
                {todo.text}
              </a>
            </li>
          ))}
        </ul>
        <div className="card-actions justify-end">
            <button className="btn btn-primary btn-sm" onClick={() => {
                if (sync.todos.push) {
                    sync.todos.push({
                        id: Math.random().toString(),
                        text: `New Task ${Math.floor(Math.random() * 100)}`,
                        completed: false
                    })
                }
            }}>Add Task</button>
        </div>
      </div>
    </div>
  );
}
