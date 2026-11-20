<script lang="ts">
  import { fly } from 'svelte/transition';
  import { connection, store } from '$lib/data';
</script>

{#if store.undoNotice}
  {@const notice = store.undoNotice}
  {#key notice.id}
    <div
      class="absolute inset-x-3 z-40 flex items-center gap-3 rounded-card bg-label py-2.5 pr-2 pl-4 text-bg shadow-[0_8px_30px_rgb(0_0_0/0.25)]"
      style:bottom="calc(max(8px, var(--kp-safe-bottom)) + 64px)"
      role="status"
      transition:fly={{ y: 20, duration: 200 }}
    >
      <span class="min-w-0 flex-1 truncate text-[15px]">{notice.text}</span>
      <button
        type="button"
        class="h-9 shrink-0 rounded-full px-3 text-[15px] font-semibold text-tint active:opacity-60 disabled:opacity-40"
        disabled={!connection.online}
        onclick={() => {
          const { undo } = notice;
          store.dismissUndo();
          undo();
        }}
      >
        Poništi
      </button>
    </div>
  {/key}
{/if}
