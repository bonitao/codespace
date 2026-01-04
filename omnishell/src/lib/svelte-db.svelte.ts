import { sync } from './sync';

export function createTodoStore() {
    let todos = $state(sync?.todos.toArray || []);

    // Subscribe to changes
    if (sync) {
        // subscribeChanges is the method for TanStack DB v0.x / beta
        // We use a safe check if it exists
        if (sync.todos.subscribeChanges) {
             sync.todos.subscribeChanges(() => {
                todos = sync.todos.toArray;
            });
        } else {
             console.warn('subscribeChanges not found on todos collection');
        }
    }

    return {
        get todos() { return todos },
        add: (text: string) => {
            // Check if push exists, otherwise try insert/upsert or just array mutation if it's a proxy
            if (sync?.todos.push) {
                sync.todos.push({
                    id: Math.random().toString(),
                    text,
                    completed: false
                });
            } else {
                console.warn('push method missing on collection');
            }
        }
    };
}
