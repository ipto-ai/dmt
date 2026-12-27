<script setup>
import { Smartphone, Wifi } from "@lucide/vue";
import Waves from "./Waves.vue";
import { ref, onUnmounted } from "vue";
import { invoke, isTauri } from "@tauri-apps/api/core";
import QrcodeVue from "qrcode.vue";
import { addressHint } from "./network";
const props = defineProps(["offers", "receive"]);
const connected = defineModel();
const ips = ref([]),
  ip = ref(""),
  shared = ref(null),
  link = ref(""),
  pending = ref(null);
const message = ref(""),
  busy = ref(false);
let timer;
async function run(fn) {
  if (busy.value) return;
  busy.value = true;
  message.value = "";
  try {
    await fn();
  } catch (e) {
    message.value = e.message || String(e);
  } finally {
    busy.value = false;
  }
}
function network() {
  run(async () => {
    if (!isTauri())
      throw Error("Open dmt on your desktop to start a mobile session.");
    ips.value = await invoke("interfaces");
    ip.value = "";
    if (!ips.value.length)
      throw Error("Connect to a local network or Tailscale first.");
  });
}
function reset() {
  clearInterval(timer);
  connected.value = false;
  link.value = "";
  pending.value = shared.value = null;
}
onUnmounted(() => clearInterval(timer));
function start() {
  connected.value = true;
  run(async () => {
    try {
      link.value = await invoke("share", { ip: ip.value, offer: shared.value });
    } catch (e) {
      reset();
      throw e;
    }
    timer = setInterval(async () => {
      if (busy.value) return;
      const active = link.value;
      try {
        const next = await invoke("pending");
        if (active === link.value && !busy.value) pending.value = next;
      } catch (e) {
        if (active === link.value) {
          reset();
          message.value = String(e);
        }
      }
    }, 1200);
  });
}
function stop() {
  run(async () => {
    await invoke("stop");
    reset();
  });
}
function decide(accept) {
  run(async () => {
    const [name] = pending.value;
    const data = await invoke("decide", { accept });
    pending.value = null;
    if (accept) {
      try {
        await props.receive(new File([data], name));
      } catch (e) {
        throw Error(
          `File saved to your chosen location, but the profile was not added. ${e.message || e}`,
        );
      }
      message.value = "Assessment saved to the library.";
    } else message.value = "Upload discarded.";
  });
}
</script>
<template>
  <article class="card">
    <div class="row banner">
      <Waves />
      <span class="tile"><Smartphone /></span>
      <div>
        <small>dmt-mobile</small>
        <h2>{{ link ? "Ready to receive" : "Connect your phone" }}</h2>
      </div>
    </div>
    <p>
      Use Tailscale for encrypted transport. LAN HTTP is plaintext. Anyone with
      the link and network access can view the selected offer and submit a file
      for five minutes. Stopping discards pending uploads.
    </p>
    <div v-if="!link">
      <button @click="network" :disabled="busy">
        <Wifi />Find network addresses
      </button>
      <template v-if="ips.length">
        <label
          >Desktop address<select v-model="ip">
            <option value="" disabled>Choose an address</option>
            <option v-for="addr in ips" :key="addr" :value="addr">
              {{ addr }} · {{ addressHint(addr) }}
            </option>
          </select></label
        >
        <p>
          Ranges are only hints. Check the address in the Tailscale app before
          relying on encrypted transport.
        </p>
        <label
          >Share an offer (optional)<select v-model="shared">
            <option :value="null">Upload only</option>
            <option v-for="(o, i) in offers" :key="i" :value="o">
              {{ o.title }} · ${{ o.usdCents / 100 }}
            </option>
          </select></label
        >
        <button class="primary" @click="start" :disabled="busy || !ip">
          Start session
        </button>
      </template>
    </div>
    <template v-else>
      <div class="row">
        <QrcodeVue :value="link" :size="168" level="M" />
        <div>
          Scan from your phone<code>{{ link }}</code
          ><button @click="stop" :disabled="busy">Stop session</button>
        </div>
      </div>
      <div class="row actions" v-if="pending">
        {{ pending[0] }} · {{ pending[1] }} bytes<button
          @click="decide(true)"
          class="primary"
          :disabled="busy"
        >
          Approve &amp; save</button
        ><button @click="decide(false)" :disabled="busy">Reject</button>
      </div>
      <p v-else>Waiting for a file or message…</p>
    </template>
    <p role="status">{{ message }}</p>
  </article>
</template>
