// Local-only settings. The optional token stays in this element, never in the saved preferences.
class LocalAISettings extends HTMLElement {
  connectedCallback() {
    if (this.childElementCount) return;
    const dmt = this.hasAttribute("embedded");
    const cli = dmt ? "dmt-cli" : "rl-studio";
    const server = dmt ? "ipto-dmt" : "rl-studio";
    const sample = dmt ? "observations.csv" : "medical.csv";
    const args = dmt ? ["mcp", "--file", `/path/to/${sample}`] :
      ["mcp", `/path/to/${sample}`, "--allow-training"];
    const tool = dmt ? "dmt_profile" : "sandbox_inspect";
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
      <div class="ai-guide" id="ai-clients">
        <h3>Assistant integrations</h3>
        <p>Local installation checks look for apps and commands in common locations. A client may still use cloud models. No account access, automatic sharing or configuration changes.</p>
        <button id="ai-rescan">Check again</button>
        <span id="ai-scan" role="status"></span>
        <details>
          <summary>OpenCode <span id="ai-opencode"></span></summary>
          <p>In a trusted project, merge this entry into <code>opencode.json</code> (V2). Preserve existing servers. Save, then use /mcps to check the connection. Ask it to call ${tool} and summarize the results.</p>
          <pre id="ai-opencode-config"></pre>
          <button data-link="opencode">OpenCode MCP guide ↗</button>
        </details>
        <details>
          <summary>Claude <span id="ai-claude"></span></summary>
          <p>Claude Desktop: open Settings → Developer → Edit Config, merge this into claude_desktop_config.json, then fully quit and reopen Claude. Claude Code: merge into .mcp.json in a trusted project, approve the server and check /mcp.</p>
          <pre id="ai-claude-config"></pre>
          <p>Ask Claude to call ${tool} and summarize the results. Approve only the expected tool.</p>
          <button data-link="claude">Claude Desktop MCP guide ↗</button>
        </details>
        <details>
          <summary>ChatGPT <span id="ai-chatgpt"></span></summary>
          <p>Open ChatGPT and start a new chat. Review the prompt below, copy it and paste it into the chat only if sharing these statistics is allowed. This app’s local stdio MCP server cannot be connected directly through ChatGPT’s remote connector URL.</p>
          <button data-link="chatgpt">Get ChatGPT ↗</button>
        </details>
        <h3>Before configuring OpenCode or Claude</h3>
        <p>Download and extract ${cli}. Use a synthetic ${dmt ? "CSV with a header and two rows" : "examples/medical.csv from the package"}. Replace both example paths above with absolute paths. On Windows use forward slashes, e.g. C:/Tools/${cli}.exe and C:/Data/${sample}. Keep private paths out of version control.</p>
        <p>${dmt ? "The server profiles one file and can return its SHA-256 fingerprint." : "The sample configuration grants training permission. Use only files you may train on. Export stays disabled."} Restart the server to refresh the snapshot. Other assistant tools may have broader access. Remove the server entry to disconnect.</p>
        <button data-link="cli">Download ${cli} ↗</button>
        <h3>Manual prompt for any assistant</h3>
        <p>Only aggregate statistics are included. Copying places them on your system clipboard. Pasting into a hosted assistant can share them with its provider.</p>
        <textarea id="ai-prompt" aria-label="Assistant prompt" readonly rows="5"></textarea>
        <button id="ai-copy">Copy prompt</button>
        <span id="ai-copy-status" role="status"></span>
      </div>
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
    const command = `/path/to/${cli}`;
    get("opencode-config").textContent = JSON.stringify({
      mcp: { servers: { [server]: { type: "local", command: [command, ...args], protocol: "legacy" } } }
    }, null, 2);
    get("claude-config").textContent = JSON.stringify({
      mcpServers: { [server]: { command, args } }
    }, null, 2);
    get("rescan").onclick = async () => {
      get("rescan").disabled = true;
      get("scan").textContent = "Checking…";
      let clients;
      try {
        clients = await this.invoke("ai_clients");
        get("scan").textContent = "Check complete";
      } catch {
        get("scan").textContent = "Detection unavailable. Follow the guides manually.";
      } finally {
        get("rescan").disabled = false;
      }
      for (const name of ["opencode", "claude", "chatgpt"]) {
        const matches = clients?.filter((c) => c.toLowerCase().startsWith(name));
        get(name).textContent = !clients ? "Unknown" :
          matches.length ? `Detected: ${matches.join(", ")}` : "Not detected";
      }
      if (clients?.includes("Codex CLI")) get("scan").textContent += " · Codex CLI detected separately";
    };
    this.showClients = (stats) => {
      get("rescan").click();
      get("copy-status").textContent = "";
      get("copy").disabled = !stats;
      get("prompt").value = stats
        ? (dmt ? "Suggest two data quality checks. Do not infer ownership or value. " :
          "Explain final mean training reward (+1/-1) versus held-out accuracy for this one-step contextual bandit. Suggest one experiment. ") + JSON.stringify(stats)
        : dmt ? "Select a dataset in Library first." : "Run a baseline in Sandbox first.";
    };
    get("copy").onclick = async () => {
      try {
        await navigator.clipboard.writeText(get("prompt").value);
        get("copy-status").textContent = "Copied";
      } catch {
        get("prompt").select();
        get("copy-status").textContent = "Use Ctrl+C or ⌘C to copy.";
      }
    };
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
