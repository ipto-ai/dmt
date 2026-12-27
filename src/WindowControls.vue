<script setup>
import { onMounted, onUnmounted, ref } from "vue";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Minus, Square, X } from "@lucide/vue";

const desktop = isTauri() ? getCurrentWindow() : null;
const maximized = ref(false);
async function syncSize() {
  maximized.value = await desktop.isMaximized();
}
onMounted(() => {
  if (!desktop) return;
  syncSize();
  window.addEventListener("resize", syncSize);
});
onUnmounted(() => window.removeEventListener("resize", syncSize));
</script>

<template>
  <div v-if="desktop" class="window-controls" role="group" aria-label="Window controls">
    <button title="Minimize" aria-label="Minimize" @click="desktop.minimize()">
      <Minus />
    </button>
    <button
      :title="maximized ? 'Restore' : 'Maximize'"
      :aria-label="maximized ? 'Restore' : 'Maximize'"
      @click="desktop.toggleMaximize()"
    >
      <Copy v-if="maximized" /><Square v-else />
    </button>
    <button title="Close window" aria-label="Close window" @click="desktop.close()">
      <X />
    </button>
  </div>
</template>
