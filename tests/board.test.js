import test from "node:test";
import assert from "node:assert/strict";
import { rankBoard } from "../functions/lib/board.js";

test("ties break by host ascending", () => {
  const ranked = rankBoard([
    { host: "b.com", worth: 1000 },
    { host: "a.com", worth: 1000 },
  ]);
  assert.equal(ranked[0].host, "a.com");
  assert.equal(ranked[0].rank, 1);
});
