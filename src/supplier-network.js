// Shared by DMT and RL-studio. Only the native bridge handles device secrets
// and browser destinations. Remote strings are always inserted as text.
(() => {
  const tabs = {
    requests: "Matches", listings: "Listings", responses: "Responses",
    drives: "Drives", offers: "Offers", orders: "Orders", profile: "Profile",
  };
  const empty = {
    requests: "No matching requests yet. Check your profile and add what you supply.",
    listings: "No listings yet. Start with a short description of what you can supply.",
    responses: "No responses yet. Open a match to send your first response.",
    drives: "No invitations to collection drives yet.",
    offers: "No offers yet. Refresh to check for new offers.",
    orders: "No orders yet. Accepted work will appear here.",
  };
  const errors = {
    sign_in: "Your session ended. Connect again to continue.",
    terms: "An authorized signer needs to review the current terms in the workspace.",
    not_checked: "IPTO needs to verify your identity before you can view this section.",
    not_seller: "Add a listing to enable selling for this account.",
    not_supplier: "Use a supplier account to manage listings.",
    no_business: "Set up your business in the workspace first.",
    role: "Your account role does not have access to this action.",
    business_paused: "This business is paused. Check your account in the workspace.",
    expired_token: "The connection code expired. Connect again for a new code.",
    slow_down: "Too many attempts. Wait a moment before trying again.",
    incomplete_listing: "Complete the remaining details in the workspace, then refresh.",
    refresh_listing: "This listing changed. Refresh and review the latest version.",
    review_on_web: "This draft has additional fields or samples. Open the listing in the browser to review and submit it.",
    refresh_response: "The request changed or your team already replied. Check Responses.",
    closed: "This request has closed. Refresh Matches for current requests.",
    invalid_listing: "Check the listing fields and try again.",
    invalid_response: "Check the response and pricing, then try again.",
    not_found: "This item is no longer available. Refresh the list.",
    too_large: "Shorten your text and try again.",
    desktop: "Open the desktop app to connect to IPTO Network.",
    browser: "Could not open your browser. Check the default browser and try again.",
    keyring: "Cannot access secure storage. Unlock your system keychain and try again.",
    revoke_in_account: "Signed out locally. Revoke this device in your browser account to end the remote session.",
    invalid_environment: "This Network environment is unavailable. Check your desktop configuration.",
  };
  const presets = [
    ["RL environment", "rl_environment", "trajectories", "environments"],
    ["Agent trajectories", "dataset", "trajectories", "trajectories"],
    ["Evaluations", "service", "human_feedback", "evaluations"],
  ];
  const css = `
    :host { display:block; --ink:#242346; --soft:#575e7a; --brand:#5340c8;
      --edge:#dfe1ee; --wash:#f1efff; --deep:#27235b; color:var(--ink);
      margin:14px 0 36px; font-size:14px; line-height:1.5; overflow-wrap:anywhere;
      scroll-margin-top:80px; container-type:inline-size; }
    :host([studio]) { --ink:#143232; --soft:#496765; --brand:#126559;
      --deep:#123c3c; --edge:#cfdfd8; --wash:#e4f5ee; }
    * { box-sizing:border-box; min-width:0 }
    [hidden], :empty:is(.message,.alert,.signal) { display:none }
    h2,h3,p,dl,ul { margin:0 }
    h2,h3 { letter-spacing:-.025em; line-height:1.25 }
    h2 { font-size:22px } h3 { font-size:18px }
    p,ul { color:var(--soft); white-space:pre-wrap }
    small,dt { color:var(--soft); font-size:12px; font-weight:600 }
    .kicker { font-size:11px; font-weight:750; text-transform:uppercase; letter-spacing:1.4px; color:var(--brand) }
    button,select,input,textarea { border:1px solid var(--edge); color:inherit;
      border-radius:9px; font:inherit; padding:9px 12px; background:white }
    button { font-size:13px; font-weight:600; cursor:pointer }
    button:hover { border-color:var(--brand); color:var(--brand) }
    button.primary { background:var(--brand); border-color:transparent; color:white }
    button.primary:hover { filter:brightness(1.13) }
    button.link { color:var(--brand); border-color:transparent; background:transparent; padding:6px }
    button.link:hover { text-decoration:underline }
    :focus-visible { outline:3px solid #4099e6; outline-offset:2px }
    .row,nav { display:flex; gap:9px; flex-wrap:wrap; align-items:center }
    .grow { flex:1 1 180px }
    nav { margin:14px 0; padding:5px; gap:3px; background:white; border:1px solid var(--edge); border-radius:13px }
    nav button { flex:auto; padding:8px; border-color:transparent; color:var(--soft) }
    nav [aria-current] { background:var(--wash); color:var(--brand) }
    article,.box,.message,.alert,.signal:not(:empty) { background:white; border:1px solid var(--edge);
      border-radius:16px; padding:21px; margin:12px 0; display:grid; gap:13px }
    article { box-shadow:0 3px 9px #14234305 }
    .box,.message,.alert,.signal:not(:empty) { padding:13px 16px; gap:6px; border-radius:12px }
    article .box { margin:0 }
    .message,.box.tint { background:var(--wash); color:var(--brand); border-color:transparent }
    .signal:not(:empty) { color:#145749; background:#e2f8f0; border-color:#c4ecdf }
    .alert { background:#fff3ed; color:#963c25; border-color:#f2d6ca }
    .hero { padding:clamp(22px,5cqw,44px); border:0; gap:16px; color:white;
      background:radial-gradient(circle at 96% -10%, #ffffff26, transparent 33%),
      linear-gradient(115deg,var(--deep),var(--brand)); }
    .hero h2 { font-size:clamp(24px,4cqw,34px); text-wrap:balance }
    .hero p { color:#ffffffe0; max-width:65ch }
    .hero .kicker { color:#c1f8e1 }
    .hero button { color:var(--deep); border-color:transparent }
    .hero button.link { color:white }
    .tag { border-radius:8px; background:var(--wash); color:var(--brand); padding:4px 9px; font-weight:650; font-size:12px }
    dl,.fields { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(205px,100%),1fr)); gap:14px }
    dd { margin:3px 0 0; white-space:pre-wrap }
    .wide { grid-column:1/-1 }
    label { display:grid; gap:5px; font-size:13px; font-weight:600 }
    select,input,textarea { width:100%; font-size:14px; font-weight:400 }
    textarea { resize:vertical; min-height:85px }
    progress { width:100%; height:9px; accent-color:var(--brand) }
    code { font:bold 26px monospace; letter-spacing:.1em; user-select:all }
    [inert] { opacity:.65 }
  `;

  function el(tag, cls, ...children) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    node.append(...children.filter(x => x != null && x !== false));
    return node;
  }
  const row = (...items) => el("div", "row", ...items);
  const card = (...items) => el("article", "", ...items);
  const text = value => el("p", "", value);
  const title = value => el("h3", "grow", value);
  const tag = value => el("span", "tag", value);
  const human = value => String(value ?? "").replaceAll("_", " ");
  const money = (x, amount = x.price, unit = x.price_unit) =>
    amount == null ? "" : `${x.currency} ${amount}${unit ? ` / ${unit}` : ""}`;
  function button(label, fn, cls = "") {
    const b = el("button", cls, label);
    b.type = "button";
    b.onclick = fn;
    return b;
  }
  function facts(pairs) {
    const list = el("dl");
    for (const [name, value] of Object.entries(pairs)) {
      if (value == null || value === "") continue;
      list.append(el("div", String(value).length > 50 ? "wide" : "",
        el("dt", "", name), el("dd", "", value)));
    }
    return list;
  }

  class SupplierNetwork extends HTMLElement {
    connectedCallback() {
      if (this.shadowRoot) return;
      this.studio = this.hasAttribute("studio");
      this.tab = "requests";
      this.message = el("div", "message");
      this.message.role = "status";
      this.alert = el("div", "alert");
      this.alert.role = "alert";
      this.signal = el("div", "signal");
      this.signal.role = "status";
      this.header = el("div");
      this.body = el("div");
      this.panel = el("div", "", this.header, this.signal, this.body);
      this.attachShadow({mode:"open"}).append(el("style", "", css), this.message, this.alert, this.panel);
      this.welcome();
    }
    disconnectedCallback() { this.pause(); }

    async api(action, id = null, data = null) {
      if (!this.invoke) throw "desktop";
      return this.invoke("network", { action, id, data });
    }
    link(label, id) {
      return button(`${label} ↗`, () => this.api("open", id).catch(e => this.fail(e)), "link");
    }
    fail(code) {
      if (code === "sign_in" || code === "revoke_in_account") {
        this.hint = null;
        this.welcome();
      }
      this.alert.replaceChildren(Object.hasOwn(errors, code) ? errors[code] :
        "IPTO Network is unavailable. Check your connection and try again.",
        ...(code === "terms" ? [this.link("Review terms", "terms")] : []));
      this.alert.scrollIntoView({block:"nearest"});
    }
    async run(label, work) {
      if (this.panel.inert) return;
      this.alert.replaceChildren();
      this.message.textContent = label;
      this.panel.inert = true;
      this.scrollIntoView({block:"start"});
      try {
        const result = await work();
        this.message.textContent = result || "";
      } catch (e) {
        this.message.replaceChildren();
        this.fail(e);
      } finally {
        this.panel.inert = false;
      }
    }
    welcome() {
      this.me = this.pendingRefs = null;
      this.tab = "requests";
      this.header.replaceChildren();
      this.signal.replaceChildren();
      this.message.replaceChildren();
      this.alert.replaceChildren();
      this.body.replaceChildren(
        el("article", "hero", el("div", "kicker", "IPTO Network  /  Supplier workspace"),
          el("h2", "", "Find demand for what you supply"),
          text(this.studio
            ? "Describe RL environments, agent trajectories or evaluations. Explore matching requests and track offers and orders."
            : "Describe your datasets, discover matching requests and follow responses through to orders."),
          row(button("Connect to Network", () => this.connect()), this.link("Open workspace", "home"))),
        this.suggestions() || "",
        card(title("You control what leaves this device"),
          text("Connect checks for an existing session. If needed, approve a device code in your browser. You can keep working offline without an account."),
          text(this.privacy()), row(this.link("Account settings", "account"), this.link("Join Network", "invite"))));
    }
    privacy() {
      return (this.studio
        ? "Examples, prompts, actions, traces, scores and local files stay on this device."
        : "File contents, names, paths, fingerprints and quality reports stay on this device.") +
        " Review the fields before sending. Keep personal information, secrets and samples out of free text.";
    }

    // A separate attempt object prevents an old poll from resuming after cancel.
    connect() {
      const attempt = {};
      this.attempt = attempt;
      this.run("Checking connection…", async () => {
        try {
          const me = await this.api("me");
          if (this.attempt !== attempt) return;
          this.attempt = null;
          return this.refresh(me);
        } catch (e) {
          if (this.attempt !== attempt) return;
          if (e !== "sign_in") {
            this.attempt = null;
            throw e;
          }
        }
        this.message.replaceChildren(row("Requesting a device code…", button("Cancel", () => this.pause())));
        let code;
        try {
          code = await this.api("start");
        } catch (e) {
          if (this.attempt !== attempt) return;
          this.attempt = null;
          throw e;
        }
        if (this.attempt !== attempt) return;
        this.message.replaceChildren();
        const expires = Date.now() + code.expires_in * 1000;
        this.body.replaceChildren(card(el("div", "kicker", "Waiting for approval"),
          title("Confirm this device in your browser"),
          text(`Enter this code at ${code.verification_uri}. Only approve your own device.`),
          el("code", "", code.user_code),
          text(`Expires at ${new Date(expires).toLocaleTimeString()}. Keep this page open.`),
          row(this.link("Open browser again", "connect"), button("Cancel", () => this.pause()))));
        // Never navigate to a URL supplied in JSON.
        await this.api("open", "connect").catch(() => {
          if (this.attempt === attempt) this.alert.textContent = "Could not open the browser. Try again below.";
        });
        const poll = async () => {
          if (this.attempt !== attempt) return;
          try {
            if (Date.now() >= expires) throw "expired_token";
            const result = await this.api("poll");
            if (this.attempt !== attempt) return;
            if (result.pending) return schedule();
            if (!result.connected) throw "unavailable";
            this.attempt = null;
            this.welcome();
            this.run("Loading workspace…", () => this.refresh());
          } catch (e) {
            if (this.attempt !== attempt) return;
            this.pause();
            this.fail(e);
          }
        };
        const schedule = () => {
          attempt.timer = setTimeout(poll, Math.min(code.interval * 1000, expires - Date.now()));
        };
        if (this.attempt === attempt) schedule();
      });
    }
    pause() {
      if (!this.attempt) return;
      clearTimeout(this.attempt.timer);
      this.attempt = null;
      this.welcome();
      this.api("cancel").catch(e => this.fail(e));
    }
    suggest(modality, volume, unit) {
      this.hint = { kind:"dataset", modality, volume:String(volume), volume_unit:unit };
      if (this.me) this.go("requests");
      else if (!this.attempt) this.welcome();
    }
    suggestions() {
      if (this.studio) {
        return card(title("What can you supply?"),
          text("Choose a starting point for a listing. Fill in the volume and coverage yourself."),
          row(...presets.map(([label, kind, modality, volume_unit]) =>
            button(label, () => {
              this.hint = {kind, modality, volume_unit};
              if (this.me?.can_list) this.draft(this.hint);
              else this.welcome();
            }, this.hint?.kind === kind ? "primary" : ""))),
          !this.me && this.hint && text("Selected locally. Connect to prepare your listing."));
      }
      if (!this.hint) return null;
      const {modality, volume, volume_unit} = this.hint;
      return el("div", "box tint", el("div", "kicker", "Library suggestion · local only"),
        row(title(`${this.label("modality", modality)} · ${volume} ${volume_unit}`),
          this.me?.can_list && button("Use in listing", () => this.draft(this.hint), "primary"),
          button("Clear suggestion", () => {
            this.hint = null;
            if (this.me) this.go(this.tab);
            else this.welcome();
          }, "link")),
        text("Only the data type and volume are suggested. Edit both before sharing."));
    }
    navigation() {
      const {user, member} = this.me;
      const nav = el("nav");
      nav.setAttribute("aria-label", "Network");
      for (const [id, label] of Object.entries(tabs)) {
        const b = button(label, () => this.go(id));
        if (this.tab === id) b.setAttribute("aria-current", "page");
        nav.append(b);
      }
      this.header.replaceChildren(el("div", "box",
        row(el("div", "grow", el("strong", "", member.org_name),
          el("div", "", el("small", "", `${user.email} · ${human(member.role)} · ${human(member.org_status)}`))),
        button("Refresh", () => this.run("Refreshing workspace…", () => this.refresh())),
        this.link("Workspace", "home"),
        button("Sign out", () => this.run("Signing out…", async () => {
          await this.api("logout");
          this.hint = null;
          this.welcome();
          return "Signed out of Network on this device.";
        })))), nav);
    }
    async refresh(me = null) {
      const next = me || await this.api("me");
      if (next.member.org_id !== this.me?.member.org_id) this.pendingRefs = null;
      this.me = next;
      this.signal.replaceChildren();
      let offers;
      try {
        offers = await this.api("offers");
        this.notify(offers);
      } catch (e) {
        if (e === "sign_in") throw e;
        if (this.tab === "offers") {
          this.navigation();
          this.body.replaceChildren();
          throw e;
        }
        this.signal.textContent = "Offer check unavailable. Open Offers for details.";
      }
      await this.load(this.tab, offers);
    }
    notify(offers) {
      const pending = offers.filter(x => x.status === "sent");
      const fresh = pending.filter(x => !this.pendingRefs?.has(x.ref));
      const n = fresh.length || pending.length;
      this.pendingRefs = new Set(pending.map(x => x.ref));
      this.signal.replaceChildren();
      if (n) this.signal.append(row(el("strong", "grow",
        `${n} ${fresh.length ? "new " : ""}offer${n === 1 ? "" : "s"} awaiting a decision`),
        this.tab === "offers" ? this.link("Review in workspace", "offers") :
          button("View offers", () => this.go("offers"))));
    }
    go(tab) {
      this.run(`Loading ${tabs[tab].toLowerCase()}…`, () => this.load(tab));
    }
    async load(tab, offers = null, highlight = null) {
      this.tab = tab;
      this.navigation();
      this.body.replaceChildren();
      const path = {profile:"business", responses:"requests"}[tab] || tab;
      const actions = row(title(tabs[tab]), this.link("Open in workspace", path));
      if (["requests", "listings"].includes(tab)) {
        if (this.me.can_list) {
          actions.append(button("New listing", () => this.draft(this.hint), "primary"));
          this.body.append(this.suggestions() || "");
        } else this.body.append(text("Your role or business status does not allow listing changes."));
      }
      this.body.append(actions);
      const result = tab === "offers" && offers ? offers : await this.api(tab);
      if (tab === "profile") return this.profile(result);
      if (tab === "offers" && !offers) this.notify(result);
      if (!result.length) {
        this.body.append(card(text(empty[tab])));
        return;
      }
      if (tab === "requests" && this.hint?.modality) {
        const matches = x => x.modality === this.hint.modality;
        result.sort((a,b) => matches(b) - matches(a));
        this.body.append(text(`${result.filter(matches).length} of ${result.length} requests match the suggested modality. Those appear first. Matching here uses your existing workspace access.`));
      }
      if (highlight) result.sort((a,b) => (b.id === highlight) - (a.id === highlight));
      for (const x of result) this.body.append(this.item(tab, x));
    }
    label(key, value) { return this.me?.vocab[key]?.[value] || human(value); }
    coverage(x) {
      const list = (key, values = []) => values.map(v => this.label(key,v)).join(", ");
      return {
        Kind:this.label("kind", x.kind),
        Modality:list("modality", x.modalities || (x.modality ? [x.modality] : [])),
        Regions:list("regions", x.regions), Languages:list("languages", x.languages),
      };
    }
    profile(p) {
      const progress = el("progress");
      progress.max = 100;
      progress.value = p.score;
      progress.setAttribute("aria-label", "Profile strength");
      this.body.append(card(row(title(p.name), tag(`Profile strength · ${p.score}/100`)),
        progress, text(p.description), facts({Country:p.country, ...this.coverage(p)}),
        p.tips.length > 0 && el("ul", "", ...p.tips.map(t => el("li", "", t))),
        row(this.link("Edit profile", "business"), this.link("Account", "account"),
          this.link("Invite", "invite"), this.link("Terms", "terms"))));
    }
    item(tab, x) {
      const header = row(title(x.name || x.title), x.ref && el("small", "", x.ref), tag(human(x.status)));
      if (tab === "listings") {
        const actions = row(this.link("Review or edit in workspace", `listings/${x.id}`));
        const item = card(header, this.metadata(x), actions);
        if (x.status === "draft" && this.me.can_list) {
          const missing = this.missing(x);
          if (missing.length) item.append(text(`Before submission, add: ${missing.join(", ")}.`));
          else actions.prepend(button("Review draft", () => this.reviewListing(x), "primary"));
        }
        return item;
      }
      if (tab === "requests") return card(header,
        facts({...this.coverage(x), Closes:x.closes_on}),
        row(tag(x.fit), x.targeted && x.fit !== "Sent to you" && tag("Sent to you"),
          x.responded && tag("Responded"), button("View request", () => this.request(x.id), "primary")));
      if (tab === "responses") return card(header, text(x.note), facts({Price:money(x)}),
        row(this.link("View request", `requests/${x.request_id}`),
          x.listing_id && this.link("Linked listing", `listings/${x.listing_id}`)));
      if (tab === "drives") return card(header, text(x.spec),
        facts({Modality:this.label("modality", x.modality), Rate:money(x,x.rate,x.unit),
          Closes:x.closes_on, "Your answer":human(x.answer) || "Awaiting reply"}),
        row(this.link("Respond in workspace", "drives")));
      return card(header, text(x.scope),
        facts({Quantity:x.quantity, Price:money(x), Expires:x.expires_on,
          "Deliver by":x.deliver_by, "Permitted use":x.permitted_use}),
        row(this.link(tab === "offers" ? "Review offer in workspace" : "Manage order in workspace", tab)));
    }
    metadata(x) {
      return facts({Name:x.name, Summary:x.summary, ...this.coverage(x),
        Volume:x.volume, Unit:x.volume_unit, Rights:this.label("rights_basis", x.rights_basis),
        "Personal data":this.label("personal_data", x.personal_data)});
    }
    missing(x) {
      const missing = [];
      if (!x.summary) missing.push("summary");
      if (!x.regions.length && !x.languages.length) missing.push("regions or languages");
      if (["dataset", "rl_environment"].includes(x.kind)) {
        if (!x.rights_basis) missing.push("rights basis");
        if (!x.personal_data) missing.push("personal data");
      }
      return missing;
    }
    reviewListing(x) {
      this.body.replaceChildren(card(title("Review before submission"), this.metadata(x),
        text("This submits the saved draft for IPTO review. Check any additional fields and files in the workspace first."),
        row(button("Submit for review", () => this.save("submit", x.id, {updated_at:x.updated_at}), "primary"),
          button("Cancel", () => this.go("listings")), this.link("Check full listing", `listings/${x.id}`))));
      this.top();
    }
    top() {
      this.alert.replaceChildren();
      this.message.replaceChildren();
      this.scrollIntoView({block:"start"});
    }
    draft(seed = {}) {
      const form = el("form", "fields");
      form.autocomplete = "off";
      const select = (key, label, required = false, multiple = false) => {
        const field = el("select");
        field.name = key;
        field.required = required;
        field.multiple = multiple;
        if (!multiple) field.add(new Option(required ? "Choose…" : "Unspecified", ""));
        for (const [id, name] of Object.entries(this.me.vocab[key])) field.add(new Option(name, id));
        if (seed?.[key]) field.value = seed[key];
        form.append(el("label", "", label, field));
      };
      form.append(this.input("name", "Listing name", 160, "", true));
      select("kind", "Kind", true);
      select("modality", "Modality", true);
      form.append(this.input("summary", "Summary", 300),
        this.input("volume", "Volume", 60, seed?.volume),
        this.input("volume_unit", "Volume unit", 60, seed?.volume_unit));
      select("rights_basis", "Rights basis");
      select("personal_data", "Personal data");
      form.append(el("small", "wide", "For review, add a summary and at least one region or language. Hold Ctrl or ⌘ for multiple choices. Datasets and RL environments also need rights and personal data details."));
      select("regions", "Regions", false, true);
      select("languages", "Languages", false, true);
      this.editor("New listing", form, "Preview metadata", fields => {
        const data = {regions:fields.getAll("regions"), languages:fields.getAll("languages")};
        for (const key of ["name","kind","modality","summary","volume","volume_unit","rights_basis","personal_data"]) {
          const value = fields.get(key).trim();
          if (value) data[key] = value;
        }
        const missing = this.missing(data);
        this.preview("Metadata preview", form, this.metadata(data),
          "Create draft saves only these fields to your IPTO workspace. Submission is separate." +
          (missing.length ? ` Still needed for review: ${missing.join(", ")}.` : ""),
          "Create draft", () => this.save("draft", null, data));
      });
    }
    request(id) {
      this.run("Loading request…", async () => {
        const q = await this.api("request", id);
        const detail = card(row(title(q.title), tag(q.ref), tag(human(q.status))),
          text(q.brief), facts({...this.coverage(q), Budget:q.budget_note, Closes:q.closes_on}),
          row(button("Back to matches", () => this.go("requests")), this.link("Open request", `requests/${id}`)));
        this.body.replaceChildren(detail);
        if (q.responded || q.status !== "open" || !this.me.can_respond) {
          detail.append(text(q.responded ? "Your team already responded." :
            q.status !== "open" ? "This request is closed." : "Your role or business status does not allow responses."));
          return;
        }
        const listings = (await this.api("listings")).filter(l => l.status !== "rejected");
        detail.append(row(button("Respond", () => this.respond(q, listings), "primary")));
      });
    }
    respond(q, listings) {
      const form = el("form", "fields");
      form.autocomplete = "off";
      const listing = el("select"), currency = el("select");
      listing.name = "listing_id";
      listing.add(new Option("No listing", ""));
      for (const l of listings) listing.add(new Option(`${l.name} · ${human(l.status)}`, l.id));
      currency.name = "currency";
      for (const c of ["USD","SGD","INR","EUR","AED","SAR"]) currency.add(new Option(c,c));
      form.append(this.input("note", "Response note", 4000, "", true),
        el("label", "wide", "Listing (optional)", listing),
        this.input("price", "Price (optional)"), el("label", "", "Currency", currency),
        this.input("price_unit", "Price unit", 40));
      this.editor(`Respond to ${q.title}`, form, "Preview response", fields => {
        const data = {note:fields.get("note").trim()};
        if (listing.value) data.listing_id = listing.value;
        if (fields.get("price")) {
          data.price = Number(fields.get("price"));
          data.price_unit = fields.get("price_unit").trim();
          data.currency = currency.value;
        }
        this.preview("Response preview", form, facts({Request:`${q.ref} · ${q.title}`,
          Note:data.note, Listing:listing.selectedOptions[0].text, Price:money(data) || "No price"}),
          "Send one response on behalf of your team. You cannot replace it here.",
          "Send response", () => this.save("respond", q.id, data));
      }, () => this.request(q.id));
      form.elements.price.oninput = () => {
        currency.disabled = form.elements.price_unit.disabled = !form.elements.price.value;
      };
      form.elements.price.oninput();
    }
    input(name, label, limit, value = "", required = false) {
      const long = name === "note" || name === "summary";
      const field = el(long ? "textarea" : "input");
      Object.assign(field, {name, value, required});
      if (limit) field.maxLength = limit;
      if (name === "price") Object.assign(field, {type:"number", min:"0", step:"any"});
      if (required) field.oninput = () => field.setCustomValidity(field.value.trim() ? "" : "Enter a value.");
      return el("label", long ? "wide" : "", label, field);
    }
    editor(label, form, action, preview, cancel = () => this.go(this.tab)) {
      const submit = el("button", "primary", action);
      const controls = row(submit, button("Cancel", cancel));
      controls.classList.add("wide");
      form.append(controls);
      form.onsubmit = e => {
        e.preventDefault();
        preview(new FormData(form));
      };
      this.body.replaceChildren(card(title(label), text(this.privacy()), form));
      this.top();
    }
    preview(label, form, summary, note, action, confirm) {
      const editor = form.parentElement;
      this.body.replaceChildren(card(title(label), summary, text(note), text(this.privacy()),
        row(button(action, confirm, "primary"), button("Edit", () => {
          this.body.replaceChildren(editor);
          this.top();
        }))));
      this.top();
    }
    save(action, id, data) {
      this.run("Sending to IPTO…", async () => {
        const saved = await this.api(action, id, data);
        // Remove confirmation immediately: a failed reload must never repeat a write.
        this.body.replaceChildren();
        const result = {draft:"Draft created.", submit:"Submitted for review.", respond:"Response sent."}[action];
        try {
          await this.load(action === "respond" ? "responses" : "listings", null, saved.id);
        } catch (e) {
          this.fail(e);
          return `${result} Refresh to see the latest changes.`;
        }
        return result;
      });
    }
  }
  customElements.define("supplier-network", SupplierNetwork);
})();
