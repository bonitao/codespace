// Sync Singleton
import { createCollection, type Collection } from '@tanstack/db';
// @ts-ignore
import { electricCollectionOptions } from '@tanstack/electric-db-collection';
import { todoSchema, type Todo } from './schema';

class SyncSingleton {
    private static instance: SyncSingleton;
    public dbWorker: Worker;
    public todos: Collection<Todo, any, any>;

    private constructor() {
        this.dbWorker = new Worker(new URL('../workers/db.worker.ts', import.meta.url), { type: 'module' });
        this.dbWorker.onmessage = (e) => {
            if (e.data.type === 'READY') {
                console.log('Sync Engine Ready');
            }
        };
        this.dbWorker.postMessage({ type: 'INIT' });

        // Initialize TanStack DB Collection
        let options = {};
        try {
            // Check if it's a factory function (common in some builds/versions)
            if (typeof electricCollectionOptions === 'function') {
                console.log('Initializing Electric Options via Factory');
                options = electricCollectionOptions({
                    shapeOptions: {
                        url: 'http://localhost:3000/v1/shape/todos',
                        table: 'todos'
                    },
                    onInsert: async () => {},
                    onUpdate: async () => {},
                    onDelete: async () => {},
                });
            } else {
                 console.log('Initializing Electric Options directly');
                 options = electricCollectionOptions || {};
            }
        } catch (e) {
            console.warn('Failed to initialize electric options', e);
        }

        // Ensure sync config exists
        if (!options['sync']) {
            options['sync'] = {
                get: async () => [],
                put: async () => {},
            };
        }

        console.log('Collection Config:', options);

        this.todos = createCollection<Todo>({
            ...options,
            name: 'todos',
            primaryKey: 'id',
            initialData: [
                { id: '1', text: 'Buy Milk', completed: false },
                { id: '2', text: 'Walk Dog', completed: true },
            ],
        });

        console.log('Collection initialized. Size:', this.todos.size);
        console.log('Collection data:', this.todos.toArray);

        // Expose to window
        (window as any).__DATABASE__ = this;
    }

    static getInstance() {
        if (!SyncSingleton.instance) {
            SyncSingleton.instance = new SyncSingleton();
        }
        return SyncSingleton.instance;
    }
}

// Initialize on import if in browser
if (typeof window !== 'undefined') {
    SyncSingleton.getInstance();
}

export const sync = typeof window !== 'undefined' ? SyncSingleton.getInstance() : null;
