// Run: npm test (node --test; Node strips the types from api.ts)
import assert from "node:assert/strict";
import test from "node:test";
import { allowedServer, checkList } from "./api.ts";

test("allowedServer takes only Cloudflare quick tunnels over https when the build names no API", () => {
  assert.equal(allowedServer("https://quiet-river-1a2b.trycloudflare.com"), true);
  assert.equal(allowedServer("https://quiet-river-1a2b.trycloudflare.com/v1/health"), true);
  for (const bad of ["http://quiet-river.trycloudflare.com", "https://trycloudflare.com.evil.example", "https://evil.example",
    "javascript:alert(1)", "", "not a url"]) {
    assert.equal(allowedServer(bad), false, bad);
  }
});

const sec = (t, calm, behavior) => ({ t, box: [0, 0, 10, 20], p: calm ? 0.9 : 0.1, flag: calm, calm, behavior, source: "teacher" });
const track = (id, seconds) => ({ id, seconds, max_p: 0.9, flagged_seconds: 0, calm_flagged_seconds: 0 });
const result = {
  tracks: [
    track(3, [sec(4, true, "Neutral"), sec(5, true, "Neutral")]),
    track(1, [sec(1, false, "Neutral"), sec(2, true, "Neutral"), sec(3, true, "Reading_Hidden_Notes"),
      sec(4, true, "Looking_Under_the_Desk"), sec(5, true, "Reading_Hidden_Notes")]),
    track(2, [sec(5, false, "Repeated_Peeking")]),
  ],
};

test("checkList puts the longest-flagged person first and names the commonest cheat behavior", () => {
  const list = checkList(result, 5);
  assert.deepEqual(list.map((c) => [c.track.id, c.since, c.seconds, c.behavior]), [
    [1, 2, 4, "Reading_Hidden_Notes"],
    [3, 4, 2, null], // flagged on normal top classes only: no behavior to name
  ]);
  assert.deepEqual(checkList(result, 1), []);
});
