<script lang="ts">
  import Spinner from '$lib/components/Spinner.svelte';
  import { demoActions, store } from '$lib/data';

  let checking = $state(false);

  async function check() {
    checking = true;
    await store.refresh();
    checking = false;
  }
</script>

<main
  class="flex h-full flex-col items-center justify-center px-8 text-center"
  style:padding-top="var(--kp-top-inset)"
  style:padding-bottom="var(--kp-safe-bottom)"
>
  <div class="mb-4 text-[64px] leading-none">⏳</div>
  <h1 class="text-[28px] font-bold tracking-tight">Nalog čeka odobrenje</h1>
  <p class="mt-3 text-[17px] text-label-secondary">
    Zdravo{store.profile ? `, ${store.profile.displayName}` : ''}! Vaš nalog je napravljen. Moći ćete da
    koristite aplikaciju čim ga administrator odobri.
  </p>
  <button
    type="button"
    class="mt-8 flex h-[50px] w-full max-w-xs items-center justify-center gap-2 rounded-card bg-tint text-[17px] font-semibold text-tint-contrast active:opacity-80"
    onclick={check}
  >
    {#if checking}<Spinner />{/if}Proveri ponovo
  </button>
  <button
    type="button"
    class="mt-4 h-tap px-4 text-[17px] text-tint active:opacity-40"
    onclick={() => store.signOut()}
  >
    Odjavi se
  </button>
  <button
    type="button"
    class="mt-10 rounded-full bg-fill px-4 py-2 text-[13px] text-label-secondary"
    onclick={demoActions.approveMe}
  >
    Demo: odobri nalog
  </button>
</main>
