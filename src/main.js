import { createApp } from "vue";
import "@fontsource-variable/inter";
import App from "./App.vue";
import Recovery from "./Recovery.vue";
import { load } from "./workspace";
import "./style.css";
const { store, ...damage } = load();
createApp(store ? App : Recovery, store ? { workspace: store } : damage).mount(
  "#app",
);
