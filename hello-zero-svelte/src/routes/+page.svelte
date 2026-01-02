<script lang="ts">
  import { getZero, useQuery } from '$lib/zero.svelte';
  import { v4 as uuidv4 } from 'uuid';
  import { browser } from '$app/environment';

  // Only initialize on browser
  const z = browser ? getZero() : undefined;

  // Use the query. This returns an object with a reactive `current` property.
  // We use `any` cast here to bypass strict typing issues with the current generic implementation
  // In a real app, you'd want to refine the types.
  // @ts-ignore
  const users = useQuery<{id: string, name: string}>(z?.query?.user);
  // @ts-ignore
  const messages = useQuery<{id: string, senderID: string, body: string}>(z?.query?.message?.orderBy('timestamp', 'desc'));

  let newMessage = $state('');

  function addUser() {
    if (!z) return;
    // @ts-ignore
    z.mutate.user.insert({
      id: uuidv4(),
      name: 'User ' + Math.floor(Math.random() * 1000),
      partner: false,
    });
  }

  function addMessage() {
    if (!z) return;
    if (!newMessage) return;
    // @ts-ignore
    z.mutate.message.insert({
      id: uuidv4(),
      senderID: 'anon',
      mediumID: 'chat',
      body: newMessage,
      timestamp: Date.now(),
    });
    newMessage = '';
  }

  function deleteUser(id: string) {
      if (!z) return;
      // @ts-ignore
      z.mutate.user.delete({ id });
  }
</script>

<main>
  <h1>Hello Zero + Svelte 5!</h1>

  <section>
    <h2>Users</h2>
    <button onclick={addUser}>Add User</button>
    <ul>
      {#each users.current as user (user.id)}
        <li>
            {user.name} <button onclick={() => deleteUser(user.id)}>x</button>
        </li>
      {/each}
    </ul>
  </section>

  <section>
    <h2>Messages</h2>
    <form onsubmit={(e) => { e.preventDefault(); addMessage(); }}>
      <input bind:value={newMessage} placeholder="Type a message..." />
      <button type="submit">Send</button>
    </form>
    <ul>
        {#each messages.current as msg (msg.id)}
            <li>
                <strong>{msg.senderID}:</strong> {msg.body}
            </li>
        {/each}
    </ul>
  </section>
</main>

<style>
  main {
    font-family: sans-serif;
    max-width: 800px;
    margin: 0 auto;
    padding: 2rem;
  }
  section {
    margin-bottom: 2rem;
    border: 1px solid #ccc;
    padding: 1rem;
    border-radius: 8px;
  }
  ul {
    list-style: none;
    padding: 0;
  }
  li {
    padding: 0.5rem 0;
    border-bottom: 1px solid #eee;
  }
</style>
