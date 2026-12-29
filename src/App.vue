<script setup>
import { computed, nextTick, ref, onMounted, watch } from "vue";
import "./local-ai.js";
import "./local-ai.css";
import "./supplier-network.js";
import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  Database,
  Network,
  Settings,
  Tags,
  ShieldCheck,
  HardDrive,
  Plus,
  FileSpreadsheet,
  ArrowRight,
  Trash2,
  Sparkles,
  Download,
  Upload,
  ChevronRight,
  CheckCircle2,
  Search,
  Smartphone,
  Boxes,
  ChartNoAxesCombined,
  CopyCheck,
  Columns3,
  Fingerprint,
  FolderUp,
  PanelsTopLeft,
  Image,
  Film,
  Music,
  FileText,
  File as FileIcon,
} from "@lucide/vue";
import Mobile from "./Mobile.vue";
import Storage from "./Storage.vue";
import WindowControls from "./WindowControls.vue";
import Waves from "./Waves.vue";
import {
  assess,
  offer,
  matches,
  metrics,
  licenses,
  kind,
  unscored,
  statistics,
  termsLimit,
  termsCount,
} from "./profile";
import { formatSize } from "./size";
import FileName from "./FileName.vue";
import mark from "../mark.svg";

const props = defineProps(["workspace", "db"]);

const tabs = [
  "Library",
  "Offers",
  "Verify delivery",
  "Mobile",
  "Storage",
  "Settings",
  "Network",
];
const ai = ref(null);
const network = ref(null);
const runtime = ref("embedded");
function syncRuntime() {
  runtime.value = ai.value.runtime;
  advice.value = {};
}
onMounted(() => {
  ai.value.invoke = invoke;
  if (isTauri()) network.value.invoke = invoke;
  syncRuntime();
});
const connected = ref(false);
const size = formatSize;
const fileIcon = (f) =>
  f.scores
    ? FileSpreadsheet
    : { Photo: Image, Video: Film, Audio: Music, Text: FileText }[f.type] ||
      FileIcon;
async function receive(file) {
  const before = selected.value;
  const p = await assess(file).catch(() => assess(file, false));
  await save({ files: [p, ...files.value.filter((f) => f.hash !== p.hash)] });
  if (selected.value === before) selected.value = p.hash;
}
const page = ref(0),
  query = ref(""),
  busy = ref(false),
  error = ref(""),
  notice = ref("");
const store = ref(props.workspace);
const files = computed(() => store.value.files);
const offers = computed(() => store.value.offers);
const offered = computed(() => new Set(offers.value.map((o) => o.hash)));
const visible = ref(100);
watch([page, query], () => {
  visible.value = 100;
});
const selected = ref(files.value[0]?.hash);
const current = computed(() =>
  files.value.find((x) => x.hash === selected.value),
);
const filtered = computed(() =>
  files.value.filter((x) =>
    x.name.toLowerCase().includes(query.value.toLowerCase()),
  ),
);
const search = ref(null);
function clearSearch() {
  query.value = "";
  search.value?.focus();
}
const editor = ref(null),
  draft = ref({}),
  incoming = ref(null),
  result = ref(null);
const termsLeft = computed(() => termsCount(draft.value.terms));
const advice = ref({});
const remover = ref(null),
  removing = ref(null);
const modelInput = computed(
  () => current.value && JSON.stringify(statistics(current.value)),
);
const fmt = (n) => n.toLocaleString("en-US");
const price = (o) =>
  (o.usdCents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
async function save(changes) {
  const next = { ...store.value, ...changes };
  await props.db.write(next);
  store.value = next;
}
async function replaceWorkspace(next) {
  await save(next);
  selected.value = files.value[0]?.hash;
  advice.value = {};
  incoming.value = result.value = null;
  draft.value = {};
  ai.value.querySelector("#ai-prompt").value = "";
}
function go(index) {
  if (page.value === 6 && index !== 6) network.value.pause();
  if (index === 5)
    ai.value.showClients(current.value && statistics(current.value));
  page.value = index;
  error.value = notice.value = "";
  query.value = "";
}
function findDemand() {
  const file = current.value;
  const modality = /\.csv$/i.test(file.name)
    ? "tabular"
    : { Photo: "image", Audio: "speech", Video: "video", Text: "text" }[
        kind(file.name)
      ] || "other";
  const [volume, unit] = file.count
    ? [file.count, "rows"]
    : file.seconds
      ? [file.seconds, "seconds"]
      : file.lines
        ? [file.lines, "lines"]
        : [1, modality === "image" ? "image" : "file"];
  go(6);
  network.value.suggest(modality, volume, unit);
}
async function run(fn) {
  if (busy.value) return;
  busy.value = true;
  error.value = notice.value = "";
  try {
    await fn();
  } catch (e) {
    error.value = e.message || String(e);
  } finally {
    busy.value = false;
  }
}
function read(event, kind) {
  const list = [...event.target.files];
  event.target.value = "";
  if (!list.length) return;
  run(async () => {
    if (kind === "offer") {
      incoming.value = result.value = null;
      if (list[0].size > 16384) throw Error("Offer exceeds 16 KiB.");
      incoming.value = offer(JSON.parse(await list[0].text()));
    } else if (kind === "verify") {
      result.value = null;
      result.value = matches(
        incoming.value,
        await assess(list[0], incoming.value.score !== null),
      );
    } else {
      // A slow media inspection must not replace a selection made meanwhile.
      const before = selected.value;
      const batch = new Map(),
        failed = [];
      for (const f of list) {
        try {
          const p = await assess(f);
          batch.set(p.hash, p);
        } catch (e) {
          failed.push(`${f.name}: ${e.message}`);
        }
      }
      if (!batch.size) throw Error(failed.join("\n"));
      await save({
        files: [
          ...batch.values(),
          ...files.value.filter((x) => !batch.has(x.hash)),
        ],
      });
      if (selected.value === before) selected.value = files.value[0].hash;
      query.value = "";
      if (failed.length)
        throw Error(
          `${failed.length} of ${list.length} files were not imported.\n${failed.join("\n")}`,
        );
    }
  });
}
function create() {
  draft.value = {
    title: current.value.name.replace(/\.[^.]+$/, ""),
    license: licenses[0],
    contact: "",
    terms: "",
    price: "",
    rights: false,
  };
  error.value = notice.value = "";
  editor.value.showModal();
}
function submit() {
  run(async () => {
    const listing = offer({
      ...current.value,
      ...draft.value,
      version: 1,
      usdCents: Math.round(Number(draft.value.price) * 100),
    });
    await save({ offers: [listing, ...offers.value] });
    editor.value.close();
    go(1);
  });
}
function download(o) {
  run(async () => {
    const json = JSON.stringify(offer(o), null, 2);
    if (isTauri()) await invoke("save_offer", { json });
    else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([json], { type: "application/json" }),
      );
      a.download = "offer.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    notice.value = "Offer exported. Share the JSON directly with your buyer.";
  });
}
function review() {
  const { hash } = current.value;
  const profile = modelInput.value;
  run(async () => {
    if (!isTauri())
      throw Error(
        "Open the desktop app to choose a trusted GGUF model for Mullama.",
      );
    advice.value[hash] =
      (runtime.value === "embedded"
        ? await invoke("review", { profile })
        : await ai.value.explain(JSON.parse(profile))) ||
      "Model returned no guidance.";
  });
}
async function askRemove(item) {
  removing.value = item;
  await nextTick();
  remover.value.showModal();
}
function confirmRemove() {
  remove(removing.value);
  remover.value.close();
}
function remove(item) {
  run(async () => {
    if (item.title)
      await save({ offers: offers.value.filter((o) => o !== item) });
    else {
      await save({ files: files.value.filter((f) => f !== item) });
      delete advice.value[item.hash];
      selected.value = files.value[0]?.hash;
    }
  });
}
</script>
<template>
  <aside>
    <div class="brand" data-tauri-drag-region="deep">
      <img :src="mark" alt="" draggable="false" />dmt
    </div>
    <small>Workspace</small>
    <button
      v-for="(label, i) in tabs"
      :key="label"
      :class="{ active: page === i }"
      @click="go(i)"
      :disabled="busy || connected"
    >
      <component
        :is="[Database, Tags, ShieldCheck, Smartphone, HardDrive, Settings, Network][i]"
      />{{ label }}
      <b v-if="i < 2">{{ i ? offers.length : files.length }}</b>
    </button>
    <footer>
      <div class="device">
        <HardDrive /> This device <i></i>
        <p>
          {{ files.length }} files ·
          {{ size(files.reduce((n, f) => n + f.bytes, 0)) }} indexed
        </p>
      </div>
      <div class="byline">Powered by <strong>IPTO</strong></div>
    </footer>
  </aside>
  <main>
    <header data-tauri-drag-region="deep">
      <PanelsTopLeft /> Workspace <ChevronRight />
      <strong>{{ tabs[page] }}</strong><span class="spacer"></span
      ><span class="badge"
        ><ShieldCheck /> {{ page === 6 ? "IPTO Network" : connected ? "Mobile session" : "Local only" }}</span
      >
      <WindowControls />
    </header>
    <section>
      <div class="row">
        <div class="spacer">
          <h1>
            {{
              [
                "Dataset library",
                "My offers",
                "Verify delivery",
                "Mobile companion",
                "Local storage",
                "Settings",
                "Network",
              ][page]
            }}
          </h1>
          <p v-if="page !== 0">
            {{
              [
                "Assess local files and prepare them for licensing.",
                "Share terms and fingerprints directly with buyers.",
                "Compare a delivered file with a seller’s offer.",
                "Receive photos, videos, messages and files over Tailscale or a trusted LAN.",
                "Manage the records DMT keeps on this device.",
                "Choose how to review dataset statistics. File contents stay out of AI requests.",
                "Manage supplier listings and requests separately from your local offers.",
              ][page]
            }}
          </p>
        </div>
        <label v-if="page === 0" class="primary"
          ><Plus /> Import files<input
            type="file"
            multiple
            :disabled="busy"
            @change="read($event, 'files')"
        /></label>
        <label v-if="page === 2" class="primary"
          ><Upload /> Open offer<input
            type="file"
            accept=".json"
            :disabled="busy"
            @change="read($event, 'offer')"
        /></label>
      </div>
      <p role="status" :class="{ error }">
        {{ busy ? "Working locally…" : error || notice }}
      </p>
      <component
        :is="'supplier-network'"
        ref="network"
        v-show="page === 6"
      />
      <component
        :is="'local-ai-settings'"
        ref="ai"
        embedded
        v-show="page === 5"
        @runtime-change="syncRuntime"
      />
      <Storage
        v-if="page === 4"
        :store="store"
        :db="db"
        :replace="replaceWorkspace"
        v-model:busy="busy"
      />
      <Mobile
        v-if="page === 3"
        v-model="connected"
        :offers="offers"
        :receive="receive"
      />
      <template v-else-if="page === 0">
        <div v-if="!current" class="card empty">
          <Waves /><FolderUp />
          <h2>Your library starts here</h2>
          <p>
            Import files up to 64 MiB each or connect your phone under
            Mobile.<br />UTF-8 CSVs up to 8 MiB also receive a structural
            quality score.
          </p>
        </div>
        <template v-else>
          <div class="card report">
            <div class="hero">
              <Waves />
              <div class="summary">
                <small><ChartNoAxesCombined /> Assessment</small>
                <h2><FileName :name="current.name" focusable /></h2>
                <p>
                  <template v-if="current.scores"
                    >{{ fmt(current.count) }} rows <i />
                    {{ current.columns }} columns</template
                  ><template v-else>{{ kind(current.name) }}</template> <i />
                  {{ size(current.bytes) }}
                </p>
                <div class="row">
                  <button class="primary" @click="create" :disabled="busy">
                    Create offer <ArrowRight />
                  </button>
                  <button @click="review" :disabled="busy">
                    <Sparkles />
                    {{ runtime === "clowd" ? "Clowd" : "Mullama" }} review
                  </button>
                  <button @click="findDemand" :disabled="busy">
                    <Network /> Find matching demand
                  </button>
                </div>
              </div>
              <div
                v-if="current.scores"
                class="ring"
                :style="{ '--percent': current.score + '%' }"
              >
                <div>{{ current.score }}<small>Quality score</small></div>
              </div>
              <Fingerprint v-else class="print" />
            </div>
            <div class="stats" v-if="current.scores">
              <div v-for="(metric, i) in metrics" :key="metric" class="metric">
                <div :id="`metric-${i}`">
                  <component :is="[Boxes, CopyCheck, Columns3][i]" />{{
                    metric
                  }}
                </div>
                <strong>{{ current.scores[i] }}%</strong>
                <span
                  >{{ fmt(current[["missing", "duplicates", "irregular"][i]]) }}
                  {{ ["missing cells", "duplicates", "uneven rows"][i] }}</span
                >
                <progress
                  max="100"
                  :value="current.scores[i]"
                  :aria-labelledby="`metric-${i}`"
                />
              </div>
            </div>
            <details v-if="current.scores">
              <summary>Score method &amp; SHA-256</summary>
              <p>
                Equal average of filled cells, distinct rows and rows matching
                the header width. A structural check only.
              </p>
              <code>{{ current.hash }}</code>
            </details>
            <div v-else>
              <p v-if="unscored(current)" class="unscored">
                {{ unscored(current) }}
              </p>
              <p>
                {{ kind(current.name) }} · {{ fmt(current.bytes) }} bytes ·
                <template v-if="current.width"
                  >{{ current.width }} × {{ current.height }} pixels ·
                </template>
                <template v-if="current.seconds != null"
                  >{{ current.seconds }} seconds ·
                </template>
                <template v-else-if="current.seconds === null"
                  >Duration unavailable ·
                </template>
                <template v-if="current.lines"
                  >{{ fmt(current.lines) }} lines ·
                  {{ fmt(current.characters) }} characters ·
                </template>
                Review content, metadata and consent before selling.
              </p>
              <code>SHA-256 · {{ current.hash }}</code>
            </div>
            <details class="model-input">
              <summary>
                What {{ runtime === "clowd" ? "Clowd" : "Mullama" }} review
                reads
              </summary>
              <p>
                Only these statistics, plus a fixed instruction. Never the file
                name, location, fingerprint or contents.
              </p>
              <code>{{ modelInput }}</code>
            </details>
            <p v-if="advice[current.hash]">
              Local AI · Check this advice before acting:
              {{ advice[current.hash] }}
            </p>
          </div>
          <div class="row sub">
            <h2 class="spacer">
              All datasets <em>{{ files.length }}</em>
            </h2>
            <div class="search">
              <Search /><input
                type="search"
                placeholder="Search datasets"
                aria-label="Search datasets"
                ref="search"
                v-model="query"
              />
            </div>
          </div>
          <div class="card list">
            <div class="grid">
              <small>File name</small><small>Type</small><small>Size</small
              ><small>Quality</small><small>Status</small>
            </div>
            <button
              v-for="f in filtered.slice(0, visible)"
              :key="f.hash"
              class="grid"
              :class="{ chosen: selected === f.hash }"
              @click="selected = f.hash"
            >
              <strong
                ><component
                  :is="fileIcon(f)"
                  :class="{ sheet: f.scores }" /><FileName
                  :name="f.name" /></strong
              ><span>{{ f.scores ? "CSV" : kind(f.name) }}</span
              ><span>{{ size(f.bytes) }}</span>
              <span
                ><b v-if="f.scores" :class="f.score < 90 ? 'amber' : 'badge'"
                  >{{ f.score }} / 100</b
                ><b v-else>—</b></span
              >
              <span :class="{ listed: offered.has(f.hash) }"
                ><i />{{ offered.has(f.hash) ? "Offered" : "Private" }}</span
              ><ChevronRight />
            </button>
            <p v-if="!filtered.length">
              No matching datasets.
              <button class="quiet" @click="clearSearch">Clear search</button>
            </p>
          </div>
          <button v-if="filtered.length > visible" @click="visible += 100">
            Show more profiles ({{ visible }} of {{ filtered.length }})
          </button>
          <button class="quiet" :disabled="busy" @click="remove(current)">
            <Trash2 /> Remove selected profile · keeps files and offers
          </button>
        </template>
      </template>
      <template v-else-if="page === 1 || page === 2">
        <div v-if="page === 1 ? !offers.length : !incoming" class="card empty">
          <Tags />
          <h2>
            {{ page === 1 ? "No offers yet" : "Open a DMT offer (.json)" }}
          </h2>
          <p>
            {{
              page === 1
                ? "Select a dataset in your library and choose Create offer."
                : "Review the terms, then choose the delivered file to check it."
            }}
          </p>
        </div>
        <article
          class="card offer"
          v-for="(o, i) in page === 1
            ? offers.slice(0, visible)
            : incoming
              ? [incoming]
              : []"
          :key="i"
        >
          <div class="row banner">
            <Waves />
            <span class="tile"><Tags /></span>
            <div class="spacer">
              <small>{{ o.license }}</small>
              <h2>{{ o.title }}</h2>
            </div>
            <h2>{{ price(o) }} USD</h2>
          </div>
          <div class="row facts">
            <template v-if="o.score !== null"
              ><b class="badge">{{ o.score }} / 100</b>{{ fmt(o.count) }} rows ·
              {{ o.columns }} columns · </template
            >{{ fmt(o.bytes) }} bytes
          </div>
          <p class="terms">{{ o.terms }}</p>
          <p>Seller · {{ o.contact }}</p>
          <code>SHA-256 · {{ o.hash }}</code>
          <div class="row actions" v-if="page === 1">
            <button @click="download(o)" :disabled="busy" class="primary">
              <Download /> Export offer</button
            ><button @click="askRemove(o)" :disabled="busy">
              <Trash2 /> Remove…
            </button>
          </div>
          <div v-else class="row actions">
            <label class="primary"
              ><CheckCircle2 /> Check file<input
                type="file"
                :disabled="busy"
                @change="read($event, 'verify')"
            /></label>
            <strong v-if="result !== null" :class="{ error: !result }">{{
              result
                ? "Fingerprint and statistics match"
                : "Mismatch — check with the seller"
            }}</strong>
          </div>
        </article>
        <button
          v-if="page === 1 && offers.length > visible"
          @click="visible += 100"
        >
          Show more offers ({{ visible }} of {{ offers.length }})
        </button>
        <p>
          Offers are unsigned. Confirm identity, rights and terms independently.
          Arrange payment and delivery directly.
        </p>
      </template>
    </section>
  </main>
  <dialog ref="editor" @close="error = ''">
    <form @submit.prevent="submit">
      <h2>Create offer</h2>
      <p>
        Buyers see these fields, file size, dimensions, quality score and
        SHA-256.
      </p>
      <label
        >Listing title<input
          required
          maxlength="100"
          v-model.trim="draft.title"
      /></label>
      <div class="row">
        <label
          >Price (USD)<input
            required
            type="number"
            step=".01"
            min=".01"
            max="9999999.99"
            v-model="draft.price"
        /></label>
        <label
          >License scope<select v-model="draft.license">
            <option v-for="l in licenses" :key="l">{{ l }}</option>
          </select></label
        >
      </div>
      <label
        >Seller contact<input
          required
          maxlength="160"
          v-model.trim="draft.contact"
      /></label>
      <label
        >Usage and delivery terms<textarea
          required
          :maxlength="termsLimit"
          aria-describedby="terms-count"
          v-model.trim="draft.terms"
        ></textarea>
        <span
          id="terms-count"
          class="count"
          :class="{ near: termsLeft.announce }"
          >{{ termsLeft.label }}</span
        >
        <span class="sr-only" aria-live="polite">{{ termsLeft.announce }}</span>
      </label>
      <label
        ><input required type="checkbox" v-model="draft.rights" /> I have the
        right to license this dataset.</label
      >
      <p class="error">{{ error }}</p>
      <div class="row">
        <button type="button" @click="editor.close()">Cancel</button
        ><button class="primary">Save offer</button>
      </div>
    </form>
  </dialog>
  <dialog ref="remover" aria-labelledby="remove-title" @close="removing = null">
    <template v-if="removing">
      <h2 id="remove-title">Remove this offer?</h2>
      <p>
        <strong>{{ removing.title }}</strong> · {{ price(removing) }} USD ·
        {{ removing.license }}
      </p>
      <p class="terms">{{ removing.terms }}</p>
      <p>
        This removes the listing from this device only. Copies you exported and
        licenses you already granted are not affected.
      </p>
      <div class="row actions">
        <button autofocus @click="remover.close()">Keep offer</button>
        <button @click="confirmRemove"><Trash2 /> Remove offer</button>
      </div>
    </template>
  </dialog>
</template>
