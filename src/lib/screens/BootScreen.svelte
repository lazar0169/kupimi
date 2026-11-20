<script lang="ts">
  import Spinner from '$lib/components/Spinner.svelte';
  import { connection, store } from '$lib/data';
</script>

<main class="flex h-full flex-col items-center justify-center px-8 text-center">
  <img src="/favicon.svg" alt="" class="mb-6 size-[72px] rounded-[18px] shadow-float" />
  {#if connection.online}
    <Spinner class="size-6 text-label-secondary" />
  {:else}
    <p class="text-[17px] font-semibold">Nema interneta</p>
    <p class="mt-2 text-[15px] text-label-secondary">
      Na ovom uređaju još nema sačuvanih podataka. Učitaće se čim se veza vrati.
    </p>
    <button
      type="button"
      class="mt-6 h-tap px-4 text-[17px] text-tint active:opacity-40"
      onclick={() => store.refresh()}
    >
      Pokušaj ponovo
    </button>
  {/if}
</main>
