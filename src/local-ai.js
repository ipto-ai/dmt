// Local-only settings. The optional token stays in this element, never in the saved preferences.
class LocalAISettings extends HTMLElement {
  connectedCallback() {
    if (this.childElementCount) return;
    this.innerHTML = `
      <fieldset>
        <legend>Local AI</legend>
        <label>Runtime
          <select id="ai-runtime">
            <option value="embedded">Mullama · Choose a GGUF file</option>
            <option value="clowd">Clowd desktop</option>
            <option value="mullama">Mullama CLI</option>
          </select>
        </label>
        <p id="ai-embedded">Choose a trusted GGUF text model each time you request a review. No server is needed.</p>
        <div id="ai-server">
          <div class="ai-fields">
            <label>Port on 127.0.0.1<input id="ai-port" type="number" min="1" max="65535" required /></label>
            <label>API token · optional, this session only<input id="ai-token" type="password" maxlength="4096" autocomplete="off" /></label>
          </div>
          <div class="ai-fields">
            <label>Chat model<select id="ai-model" disabled></select></label>
            <button id="ai-check" type="button">Check connection</button>
          </div>
          <p>Check connection requests the model list without sending your data. Choose a loaded chat model. Only use a trusted local server: it can log requests.</p>
        </div>
        <p id="ai-message" role="status"></p>
      </fieldset>
      <div class="ai-guide">
        <h3>Run Clowd on this desktop</h3>
        <p>Load a chat model. In Coding → API Server choose Start Server. Select Clowd above and check the connection on port 11435.</p>
        <button data-link="clowd">Download Clowd ↗</button>
        <button data-link="guide">Clowd setup guide ↗</button>
        <h3>Run Mullama CLI</h3>
        <p>Follow the installation guide, then start a model in a terminal. This example may download model weights. Select Mullama CLI above and check port 8080.</p>
        <code>mullama serve --model llama3.2:1b</code>
        <button data-link="mullama">Install Mullama CLI ↗</button>
      </div>`;
    const get = (id) => this.querySelector(`#ai-${id}`);
    const runtime = get("runtime"), port = get("port"), model = get("model");
    const token = get("token"), message = get("message"), check = get("check");
    const defaults = { clowd: 11435, mullama: 8080 };
    const key = "ipto.local-ai.v1";
    if (!this.hasAttribute("embedded")) runtime.options[0].remove();
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(key));
    } catch {
      // Settings are optional; the rest of the app works without storage.
    }
    if ([...runtime.options].some((o) => o.value === saved?.runtime))
      runtime.value = saved.runtime;
    const remember = () => {
      const settings = { runtime: runtime.value, port: Number(port.value), model: model.value };
      try {
        localStorage.setItem(key, JSON.stringify(settings));
      } catch {
        message.textContent = "Settings will apply only to this session.";
      }
      this.dispatchEvent(new Event("runtime-change"));
    };
    const resetModel = () => {
      model.replaceChildren(new Option("Check connection first", ""));
      model.disabled = true;
      message.textContent = "";
    };
    const resetRuntime = () => {
      get("embedded").hidden = runtime.value !== "embedded";
      get("server").hidden = runtime.value === "embedded";
      port.value = defaults[runtime.value] ?? "";
      token.value = "";
      resetModel();
    };
    resetRuntime();
    if (runtime.value === saved?.runtime && saved.port > 0 && saved.port <= 65535) {
      port.value = saved.port;
      if (typeof saved.model === "string" && saved.model) {
        model.replaceChildren(new Option(saved.model, saved.model));
        message.textContent = "Saved model. Check again to refresh available models.";
      }
    }
    runtime.onchange = () => { resetRuntime(); remember(); };
    port.oninput = () => { token.value = ""; resetModel(); remember(); };
    token.oninput = () => { resetModel(); remember(); };
    model.onchange = remember;
    this.connection = () => {
      if (!port.checkValidity()) throw Error("Enter a port from 1 to 65535.");
      return { port: Number(port.value), token: token.value };
    };
    check.onclick = async () => {
      const previous = model.value;
      const fieldset = this.querySelector("fieldset");
      resetModel();
      try {
        const config = this.connection();
        fieldset.disabled = true;
        message.textContent = "Checking local server…";
        const ids = await this.invoke("ai_models", config);
        model.replaceChildren(...ids.map((id) => new Option(id, id)));
        if (ids.includes(previous)) model.value = previous;
        else if (runtime.value === "clowd" && ids.includes("clowd")) model.value = "clowd";
        model.disabled = false;
        message.textContent = `Connected · ${ids.length} model IDs available. Selection saved locally.`;
      } catch (error) {
        message.textContent = String(error);
      } finally {
        fieldset.disabled = false;
        remember();
      }
    };
    this.querySelectorAll("[data-link]").forEach((button) => {
      button.onclick = async () => {
        try {
          await this.invoke("ai_link", { destination: button.dataset.link });
        } catch (error) {
          message.textContent = String(error);
        }
      };
    });
  }

  get runtime() {
    return this.querySelector("#ai-runtime").value;
  }

  async explain(stats) {
    const model = this.querySelector("#ai-model").value;
    if (!model) throw Error("Open Settings and check the local AI connection first.");
    return this.invoke("ai_advice", { ...this.connection(), model, stats });
  }
}
customElements.define("local-ai-settings", LocalAISettings);
