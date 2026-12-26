# @ipto-ai/dmt-profile

IPTO DMT's local file assessment and offer helpers for browsers and Node.js 22+.

```js
import { assess } from "@ipto-ai/dmt-profile";
const file = new File(["id,label\n1,example\n"], "sample.csv");
console.log((await assess(file)).score);
```

Find problems in a table, as `dmt check` does:

```js
import { check, readTable } from "@ipto-ai/dmt-profile/check";
const table = readTable(await file.arrayBuffer());
console.log(check(table).findings);
```

Findings hold column names and counts, never cell contents.

`assess` reads up to 64 MiB per file. Media metadata requires a browser.
CSV scores measure structure only. `offer` validates a version 1 listing
and `matches` compares a listing to a local profile. See the
[desktop tests](https://github.com/ipto-ai/dmt/blob/main/tests/profile.test.js)
for examples.
