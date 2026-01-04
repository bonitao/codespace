<script lang="ts">
    import { createTodoStore } from '../../lib/svelte-db.svelte';

    const store = createTodoStore();
</script>

<div class="card w-96 bg-base-100 shadow-xl m-4">
    <div class="card-body">
      <h2 class="card-title text-secondary">Svelte Island</h2>
      <p>Managed by Svelte 5 Runes</p>
      <ul class="menu bg-base-200 w-full rounded-box">
        {#each store.todos as todo (todo.id)}
          <li>
            <a>
              <input type="checkbox" checked={todo.completed} class="checkbox checkbox-xs" disabled />
              {todo.text}
            </a>
          </li>
        {/each}
      </ul>
      <div class="card-actions justify-end">
          <button class="btn btn-secondary btn-sm" onclick={() => store.add(`Svelte Task ${Math.floor(Math.random() * 100)}`)}>Add Task</button>
      </div>
    </div>
  </div>
