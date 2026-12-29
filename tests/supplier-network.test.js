import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright-core";
import { createServer } from "vite";

test("desktop supplier workspace uses only explicit metadata and device actions", async t => {
  const server = await createServer({
    server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
  });
  t.after(() => server.close());
  await server.listen();
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: {width: 940, height: 700} });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/*", route =>
    new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort());
  await page.addInitScript(() => {
    window.isTauri = true;
    window.calls = [];
    window.offers = [];
    const request = {
      title: "Recordings <img src=x>", ref: "R1", id: "request-id", fit: "Strong match",
      kind: "dataset", modality: "tabular", status: "open", brief: "Brief for suppliers",
      budget_note: "Per record", regions: ["global"], languages: [],
    };
    const me = {
      user: {email:"seller@example.test"},
      member: {org_id:"org", org_name:"Example", role:"owner", org_status:"active"},
      can_list:true, can_respond:true,
      vocab: {
        kind:{dataset:"Dataset"}, modality:{tabular:"Tabular", text:"Text"},
        regions:{global:"Global"}, languages:{en:"English"},
        rights_basis:{owned:"Owned"}, personal_data:{none:"None"},
      },
    };
    let connected = false, polls = 0, listing, response;
    window.__TAURI_INTERNALS__ = {
      metadata: {currentWindow:{label:"main"}},
      async invoke(cmd, params) {
        if (cmd === "workspace_read") return {raw:null, revision:null};
        if (cmd !== "network") return;
        window.calls.push(structuredClone(params));
        const {action, data} = params;
        if (action === window.errorAction) throw "terms";
        switch (action) {
          case "me":
            if (!connected) throw "sign_in";
            return me;
          case "start":
            return {user_code:"ABCD-WXYZ", verification_uri:"https://example.test/connect", interval:window.allowPoll ? 0.15 : 60, expires_in:300};
          case "open":
          case "cancel": return;
          case "poll":
            if (++polls === 1) return {pending:true};
            connected = true;
            return {connected:true};
          case "logout": connected = false; return;
          case "offers": return window.offers;
          case "profile": return {name:"Example", tips:["Add a description"], score:42, modalities:["tabular"]};
          case "requests": return [request];
          case "request": return request;
          case "listings": return listing ? [listing] : [];
          case "draft":
            listing = {...data, id:"listing-id", status:"draft", updated_at:"saved-version"};
            return {id:listing.id, status:listing.status};
          case "submit":
            listing.status = "submitted";
            return {id:listing.id, status:listing.status};
          case "respond":
            request.responded = true;
            response = {...data, request_id:request.id, ref:request.ref, title:request.title, status:"sent"};
            return {request_id:request.id, status:"sent"};
          case "responses": return response ? [response] : [];
          case "drives": return [{title:"Fieldwork", ref:"D1", status:"open", rate:5, currency:"USD", unit:"hour"}];
          case "orders": return [{title:"Order 1", ref:"O1", status:"accepted", permitted_use:"Research only"}];
          default: throw "unknown";
        }
      },
    };
  });
  await page.goto(server.resolvedUrls.local[0], {timeout:90000});
  const network = page.locator("supplier-network");
  const click = name => network.getByRole("button", {name, exact:true}).click();
  const field = name => network.locator(`[name="${name}"]`);
  const calls = () => page.evaluate(() => window.calls);
  const visible = name => network.getByText(name, {exact:true}).first().waitFor();
  await page.locator('input[type="file"]').first().setInputFiles({
    name:"private-customer.csv", mimeType:"text/csv",
    buffer: Buffer.from("customer,secret\nAlice,private-value\nBob,private-value\n"),
  });
  await page.getByRole("button", {name:"Find matching demand"}).click();
  await visible("tabular · 2 rows");
  assert.deepEqual(await calls(), []);
  await click("Connect to Network");
  await visible("ABCD-WXYZ");
  await click("Cancel");
  assert.deepEqual((await calls()).slice(0,3), [
    {action:"me",id:null,data:null}, {action:"start",id:null,data:null},
    {action:"open",id:"connect",data:null},
  ]);
  assert.equal((await calls()).at(-1).action, "cancel");
  await page.evaluate(() => window.allowPoll = true);
  await click("Connect to Network");
  await visible("Recordings <img src=x>");
  assert.equal(await network.locator("img").count(), 0);
  assert.ok((await calls()).filter(c => c.action === "poll").length >= 2);
  await click("Use in listing");
  assert.equal(await field("volume").inputValue(), "2");
  assert.equal(await field("volume_unit").inputValue(), "rows");
  assert.equal(await field("modality").inputValue(), "tabular");
  assert.equal(await field("name").inputValue(), "");
  await field("name").fill("Measurements");
  await field("summary").fill("Two rows");
  await field("regions").selectOption("global");
  await field("rights_basis").selectOption("owned");
  await field("personal_data").selectOption("none");
  await click("Preview metadata");
  await visible("Two rows");
  assert.ok(!(await calls()).some(c => c.data));
  await click("Edit");
  await field("summary").fill("Weather observations");
  await click("Preview metadata");
  await click("Create draft");
  await visible("Draft created.");
  assert.deepEqual((await calls()).filter(c => c.data), [{
    action:"draft", id:null,
    data: {name:"Measurements", summary:"Weather observations", modality:"tabular",
      kind:"dataset", regions:["global"], languages:[], volume:"2", volume_unit:"rows",
      rights_basis:"owned", personal_data:"none"},
  }]);
  await click("Review draft");
  await click("Submit for review");
  await visible("Submitted for review.");
  assert.deepEqual((await calls()).find(c => c.action === "submit"),
    {action:"submit", id:"listing-id", data:{updated_at:"saved-version"}});
  await click("Matches");
  await click("View request");
  await visible("Brief for suppliers");
  await click("Respond");
  await field("note").fill("Available this week");
  await field("listing_id").selectOption("listing-id");
  await field("price").fill("0.25");
  await field("currency").selectOption("EUR");
  await field("price_unit").fill("row");
  await click("Preview response");
  await visible("EUR 0.25 / row");
  assert.ok(!(await calls()).some(c => c.action === "respond"));
  await click("Send response");
  await visible("Response sent.");
  assert.deepEqual((await calls()).find(c => c.action === "respond"),
    {action:"respond", id:"request-id", data:{note:"Available this week", listing_id:"listing-id",
      price:0.25, currency:"EUR", price_unit:"row"}});
  await click("Matches");
  await click("View request");
  await visible("Your team already responded.");
  assert.equal(await network.getByRole("button", {name:"Respond", exact:true}).count(), 0);
  await click("Drives");
  await visible("USD 5 / hour");
  await click("Orders");
  await visible("Research only");
  await click("Profile");
  await visible("Add a description");
  await page.evaluate(() => window.offers.push({ref:"F1", title:"New work", status:"sent"}));
  await click("Refresh");
  await visible("1 new offer awaiting a decision");
  await click("View offers");
  await click("Review offer in workspace ↗");
  assert.deepEqual((await calls()).at(-1), {action:"open", id:"offers", data:null});
  await page.evaluate(() => window.errorAction = "orders");
  await click("Orders");
  await click("Review terms ↗");
  assert.equal((await calls()).at(-1).id, "terms");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await click("Sign out");
  await visible("Connect to Network");
  assert.doesNotMatch(JSON.stringify(await calls()), /customer|private-value|Alice|[0-9a-f]{64}/);
  assert.deepEqual(errors, []);
});
