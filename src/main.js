import { createApp } from "vue";
import "@fontsource-variable/inter";
import App from "./App.vue";
import Recovery from "./Recovery.vue";
import { repository } from "./workspace";
import { invoke, isTauri } from "@tauri-apps/api/core";
import "./style.css";
const db = repository(isTauri() ? invoke : null);
db.open().then(({ store, ...damage }) => {
  createApp(
    store ? App : Recovery,
    store ? { workspace: store, db } : { ...damage, db },
  ).mount("#app");
});
