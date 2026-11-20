<script lang="ts">
  import Field from '$lib/components/Field.svelte';
  import Group from '$lib/components/Group.svelte';
  import Spinner from '$lib/components/Spinner.svelte';
  import { connection, store } from '$lib/data';

  let mode = $state<'login' | 'register'>('login');
  let name = $state('');
  let email = $state('');
  let password = $state('');
  let error = $state<string | null>(null);
  let busy = $state(false);

  const valid = $derived(
    email.includes('@') && password.length > 0 && (mode === 'login' || name.trim().length > 0),
  );

  async function submit(e: Event) {
    e.preventDefault();
    if (!valid || busy) return;
    busy = true;
    error =
      mode === 'login' ? await store.signIn(email, password) : await store.signUp(name, email, password);
    busy = false;
  }
</script>

<main
  class="h-full overflow-y-auto"
  style:padding-top="calc(var(--kp-top-inset) + 48px)"
  style:padding-bottom="max(24px, var(--kp-safe-bottom))"
>
  <div class="mb-8 text-center">
    <img src="/favicon.svg" alt="" class="mx-auto mb-4 size-[72px] rounded-[18px] shadow-float" />
    <h1 class="text-[32px] font-bold tracking-[-0.02em]">Kupimi</h1>
    <p class="mt-1 text-[15px] text-label-secondary">Zajednička lista za kupovinu</p>
  </div>

  <div
    class="mx-gutter mb-6 grid grid-cols-2 rounded-[9px] bg-fill p-0.5 text-[15px] font-medium"
    role="tablist"
  >
    {#each [['login', 'Prijava'], ['register', 'Registracija']] as const as [value, label] (value)}
      <button
        type="button"
        role="tab"
        aria-selected={mode === value}
        class="rounded-[7px] py-1.5 transition-colors"
        class:segment-active={mode === value}
        onclick={() => {
          mode = value;
          error = null;
        }}
      >
        {label}
      </button>
    {/each}
  </div>

  <form onsubmit={submit}>
    <Group
      footer={error ?? (mode === 'register' ? 'Lozinka mora imati bar 8 znakova.' : undefined)}
      danger={!!error}
    >
      {#if mode === 'register'}
        <Field bind:value={name} placeholder="Ime" autocomplete="name" aria-label="Ime" />
      {/if}
      <Field
        bind:value={email}
        type="email"
        placeholder="Email"
        autocomplete="email"
        autocapitalize="off"
        inputmode="email"
        aria-label="Email"
      />
      <Field
        bind:value={password}
        type="password"
        placeholder="Lozinka"
        autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
        aria-label="Lozinka"
      />
    </Group>

    <div class="mx-gutter">
      <button
        type="submit"
        class="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-tint text-[17px] font-semibold text-tint-contrast active:opacity-80 disabled:opacity-40"
        disabled={!valid || busy || !connection.online}
      >
        {#if busy}<Spinner />{/if}
        {mode === 'login' ? 'Prijavi se' : 'Napravi nalog'}
      </button>
    </div>
  </form>

  <p class="mx-gutter mt-8 rounded-card bg-surface px-4 py-3 text-[13px] text-label-secondary">
    Demo (faza 1): <b>demo@kupimi.rs</b> / <b>demo1234</b>. Nalog koji čeka odobrenje:
    <b>novi@kupimi.rs</b> / <b>demo1234</b>.
  </p>
</main>

<style>
  .segment-active {
    background: var(--kp-surface-raised);
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
  }
</style>
