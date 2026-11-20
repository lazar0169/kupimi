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
  <img src="/favicon.svg" alt="" class="mb-6 size-[72px] rounded-[18px] shadow-float" />
  <h1 class="text-[26px] font-bold tracking-[-0.02em]">Nalog čeka odobrenje</h1>
  <p class="mt-3 max-w-sm text-[16px] leading-relaxed text-label-secondary">
    Zdravo{store.profile ? `, ${store.profile.displayName}` : ''}! Vaš nalog je napravljen. Moći ćete da
    koristite aplikaciju čim ga administrator odobri.
  </p>
  <button
    type="button"
    class="mt-8 flex h-[52px] w-full max-w-xs items-center justify-center gap-2 rounded-full bg-tint text-[17px] font-semibold text-tint-contrast active:opacity-80"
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
