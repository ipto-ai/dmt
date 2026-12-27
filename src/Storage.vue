<script setup>
import { computed, onMounted, ref, nextTick } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { Download, FolderOpen, RefreshCw, Upload, Trash2 } from "@lucide/vue";
import {
  maxBytes,
  byteLength,
  cleanWorkspace,
  restoreData,
  key,
} from "./workspace";
import { formatSize } from "./size";

const props = defineProps(["store", "db", "replace"]);
const count = (n, label) => `${n} ${label}${n === 1 ? "" : "s"}`;
const summary = ({ files, offers }) =>
  `${count(files.length, "profile")} · ${count(offers.length, "offer")}`;
const busy = defineModel("busy");
const info = ref({}),
  message = ref(""),
  error = ref(""),
  readError = ref("");
const dialog = ref(null),
  pending = ref(null),
  picker = ref(null);
const size = (n) =>
  n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)} GiB` : formatSize(n);
const indexed = computed(() =>
  props.store.files.reduce((total, f) => total + f.bytes, 0),
);
const offered = computed(() => new Set(props.store.offers.map((o) => o.hash)));
const unlisted = computed(() =>
  props.store.files.filter((f) => !offered.value.has(f.hash)),
);
const actions = computed(() => [
  {
    label: "Remove unlisted profiles",
    count: unlisted.value.length,
    next: {
      files: props.store.files.filter((f) => offered.value.has(f.hash)),
      offers: props.store.offers,
    },
  },
  {
    label: "Clear profiles",
    count: props.store.files.length,
    next: { files: [], offers: props.store.offers },
  },
  {
    label: "Clear offers",
    count: props.store.offers.length,
    next: { files: props.store.files, offers: [] },
  },
  {
    label: "Clear workspace",
    count: props.store.files.length + props.store.offers.length,
    next: { files: [], offers: [] },
  },
]);
async function refresh() {
  readError.value = "";
  try {
    info.value = props.db.native
      ? await invoke("workspace_info")
      : { bytes: byteLength(localStorage.getItem(key) || "") };
  } catch (e) {
    info.value = {};
    readError.value = String(e);
  }
}
onMounted(refresh);
async function run(fn) {
  if (busy.value) return;
  busy.value = true;
  message.value = error.value = "";
  try {
    await fn();
  } catch (e) {
    error.value = e.message || String(e);
  } finally {
    busy.value = false;
  }
}
function backup() {
  run(async () => {
    const data = JSON.stringify(cleanWorkspace(props.store));
    if (props.db.native) await invoke("workspace_backup", { data });
    else {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([data], { type: "application/json" }),
      );
      link.download = "dmt-backup.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }
    message.value = "Backup exported. Keep this unencrypted file private.";
  });
}
async function preview(action) {
  pending.value = action;
  await nextTick();
  dialog.value.showModal();
}
function restore(event) {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  run(async () => {
    if (file.size > maxBytes) throw Error("Backup exceeds 32 MiB.");
    const text = new TextDecoder("utf-8", { fatal: true }).decode(
      await file.arrayBuffer(),
    );
    await preview({
      label: "Replace workspace",
      next: restoreData(text),
      source: file.name,
    });
  });
}
function confirm() {
  const { next, source } = pending.value;
  dialog.value.close();
  run(async () => {
    await props.replace(next);
    message.value = source
      ? "Workspace restored. Review the records before sharing."
      : "Storage updated. Original files were left in place.";
    await refresh();
  });
}
</script>

<template>
  <div class="storage">
    <article class="card">
      <div class="row">
        <div class="spacer">
          <small>{{
            db.native ? "Workspace file" : "Browser workspace · JSON size"
          }}</small>
          <h2>
            {{ info.bytes == null ? "—" : size(info.bytes) }}
            <span v-if="db.native">of 32 MiB</span>
          </h2>
        </div>
        <div class="spacer">
          <small>Originals indexed</small>
          <h2>{{ size(indexed) }}</h2>
        </div>
        <div v-if="db.native" class="spacer">
          <small>Disk space available</small>
          <h2>{{ info.free == null ? "—" : size(info.free) }}</h2>
        </div>
        <button aria-label="Refresh storage" :disabled="busy" @click="refresh">
          <RefreshCw />
        </button>
      </div>
      <progress
        v-if="db.native && info.bytes != null"
        aria-label="Workspace capacity"
        :value="info.bytes"
        :max="maxBytes"
      />
      <p
        v-if="
          info.bytes >= maxBytes * 0.8 ||
          (info.free != null && info.free < 2 * maxBytes)
        "
        class="error"
      >
        Storage is running low. Export a backup and free up space before
        importing more files.
      </p>
      <p v-if="readError" class="error">{{ readError }}</p>
      <p v-if="db.legacy" class="error">
        A previous copy remains in webview storage. Check storage permissions
        before cleanup.
      </p>
      <p>
        <strong>{{ summary(store) }}</strong>
        · {{ count(unlisted.length, "profile") }} without an offer
      </p>
      <p>
        DMT stores filenames, statistics, fingerprints and offers. Indexed
        originals and approved phone downloads stay where you saved them. AI
        preferences are stored separately.
      </p>
      <div class="row" v-if="db.native">
        <code class="spacer">{{ info.folder }}</code>
        <button :disabled="busy" @click="run(() => invoke('workspace_folder'))">
          <FolderOpen /> Open folder
        </button>
      </div>
    </article>
    <article class="card">
      <h2>Backup and restore</h2>
      <p>
        Backups include all profiles and offers, including seller contacts and
        terms, in readable JSON. Keep originals separately. Restore replaces
        this workspace after you review the counts.
      </p>
      <div class="row">
        <button class="primary" :disabled="busy" @click="backup">
          <Download /> Export backup
        </button>
        <button :disabled="busy" @click="picker.click()">
          <Upload /> Restore backup
        </button>
        <input
          hidden
          type="file"
          accept=".json,.txt"
          ref="picker"
          @change="restore"
        />
      </div>
    </article>
    <p role="status" :class="{ error }" v-if="error || message">
      {{ error || message }}
    </p>
    <article class="card">
      <h2>Clean up records</h2>
      <p>
        Remove unlisted profiles to keep only those with offers, or clear a
        category. Clearing records cannot revoke an existing license.
      </p>
      <div class="row">
        <button
          v-for="action in actions"
          :key="action.label"
          :disabled="busy || !action.count"
          @click="preview(action)"
        >
          <Trash2 /> {{ action.label }}
        </button>
      </div>
    </article>
    <dialog
      ref="dialog"
      aria-labelledby="storage-title"
      @close="!dialog.open && (pending = null)"
    >
      <template v-if="pending">
        <h2 id="storage-title">{{ pending.label }}?</h2>
        <p v-if="pending.source">
          Restore from <strong>{{ pending.source }}</strong>. Only restore a
          trusted backup. File identity and rights are not verified by
          restoring.
        </p>
        <p>Now: {{ summary(store) }}</p>
        <p>
          <strong>After: {{ summary(pending.next) }}</strong>
        </p>
        <p>
          This cannot be undone without a backup. Original files, mobile
          downloads, exported copies and AI settings will stay in place.
        </p>
        <div class="row">
          <button autofocus @click="dialog.close()">Cancel</button>
          <button class="error" @click="confirm">Confirm change</button>
        </div>
      </template>
    </dialog>
  </div>
</template>
<style scoped>
.storage {
  max-width: 940px;
  overflow-wrap: anywhere;
}
.card {
  padding: 22px;
  margin-bottom: 16px;
}
.row {
  flex-wrap: wrap;
  gap: 10px;
}
h2 {
  font-size: 19px;
  margin: 0;
}
h2 span {
  font-size: 14px;
  color: var(--muted);
  font-weight: 500;
}
progress {
  --bar: var(--accent);
  width: 100%;
  margin-top: 14px;
  accent-color: var(--accent);
}
code {
  margin: 0;
  user-select: text;
}
p {
  margin: 10px 0 14px;
}
button {
  font-size: 13px;
}
</style>
