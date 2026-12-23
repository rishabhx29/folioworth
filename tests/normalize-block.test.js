import test from "node:test";
import assert from "node:assert/strict";
import { normalizeUrl } from "../functions/lib/normalize.js";

test("localhost is rejected", () => {
  assert.throws(() => normalizeUrl("http://127.0.0.1"), /cannot be scored/);
});
