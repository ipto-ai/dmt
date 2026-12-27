<script setup>
import { computed, ref } from "vue";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { Download, RotateCcw, Trash2 } from "@lucide/vue";
import WindowControls from "./WindowControls.vue";

const props = defineProps(["problem", "raw", "db", "detail"]);
const confirming = ref(false),
  notice = ref(""),
  error = ref("");
const text = computed(
  () =>
    ({
      unavailable:
        "dmt cannot reach its local storage. Check that this device has free space and that storage is allowed, then try again.",
      version:
        "This workspace was saved by a different version of dmt. Open it with that version, or export a copy before resetting.",
      damaged:
        "The saved list of files and offers is damaged. Export a copy before resetting so the details are not lost.",
    })[props.problem],
);
const reload = () => location.reload();
async function attempt(fn) {
  error.value = notice.value = "";
  try {
    await fn();
  } catch (e) {
    error.value = e.message || String(e);
  }
}
function download() {
  attempt(async () => {
    if (isTauri()) await invoke("save_recovery", { data: props.raw });
    else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([props.raw], { type: "text/plain" }),
      );
      a.download = "dmt-recovery.txt";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    notice.value =
      "Recovery copy exported. It can include seller contacts and terms, so keep it private.";
  });
}
function reset() {
  attempt(async () => {
    await props.db.reset();
    reload();
  });
}
</script>
<template>
  <header v-if="isTauri()" data-tauri-drag-region="deep">
    <strong>dmt</strong> Recovery <span class="spacer"></span>
    <WindowControls />
  </header>
  <main class="recovery">
    <h1>Your workspace could not be opened</h1>
    <p>{{ text }}</p>
    <p v-if="detail">{{ detail }}</p>
    <p>Nothing has been changed. Your original files are not affected.</p>
    <div class="row">
      <button class="primary" @click="reload"><RotateCcw /> Try again</button>
      <button
        v-if="db.native"
        @click="attempt(() => invoke('workspace_folder'))"
      >
        Open storage folder
      </button>
      <template v-if="problem !== 'unavailable'">
        <button @click="download"><Download /> Export recovery copy</button>
        <button v-if="!confirming" @click="confirming = true">
          <Trash2 /> Reset workspace…
        </button>
      </template>
    </div>
    <div v-if="confirming" class="card confirm">
      <h2>Reset this workspace?</h2>
      <p>
        This clears the library and offers saved on this device and cannot be
        undone. Exported offers and your files stay where they are.
      </p>
      <div class="row">
        <button @click="confirming = false">Keep my data</button>
        <button @click="reset"><Trash2 /> Clear and start again</button>
      </div>
    </div>
    <p role="status" :class="{ error }">{{ error || notice }}</p>
  </main>
</template>
