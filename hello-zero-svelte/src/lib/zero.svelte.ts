// src/lib/zero.svelte.ts
import { Zero } from '@rocicorp/zero';
import { schema, type Schema } from '../schema';
import { browser } from '$app/environment';

let zero: Zero<Schema> | undefined;

export function getZero() {
    if (!browser) {
        return undefined as unknown as Zero<Schema>;
    }
	if (!zero) {
        console.log("Initializing Zero with schema:", schema);
		zero = new Zero({
			userID: 'anon',
			server: import.meta.env.VITE_PUBLIC_SERVER || 'http://localhost:4848',
			schema,
			kvStore: 'mem' // or 'idb' for persistence
		});
	}
	return zero;
}

export function useQuery<T>(query: any) {
    let result = $state<T[]>([]);

    $effect(() => {
        if (!query) {
            return;
        }

        const view = query.materialize();

        // Initial data assignment
        result = [...view.data];

        const cleanup = view.addListener((data: T[]) => {
            console.log("useQuery: data received", data);
            // Force reactivity by creating a new array reference if data is same reference but content changed (though Zero usually returns new ref)
            // But to be safe with Svelte 5 $state
            result = [...data];
        });

        return () => {
            cleanup();
        };
    });

    return {
        get current() { return result; }
    };
}
