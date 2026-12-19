// Run: npm test (node --test; Node strips the types from labels.ts)
import assert from "node:assert/strict";
import test from "node:test";
import { toCsv } from "./labels.ts";

test("toCsv writes one row per second in the format spotter/labels.py reads", () => {
  const csv = toCsv("kelas, pagi.mp4", [
    { id: "b", track: 2, start: 4, end: 4, label: 0, behavior: "intip", labeler: " Rina " },
    { id: "a", track: 1, start: 0, end: 1, label: 1, behavior: "ponsel", labeler: "Budi" },
  ]);
  assert.equal(
    csv,
    [
      "video,track,second,label,behavior,labeler",
      '"kelas, pagi.mp4",1,0,1,ponsel,Budi',
      '"kelas, pagi.mp4",1,1,1,ponsel,Budi',
      '"kelas, pagi.mp4",2,4,0,normal,Rina',
      "",
    ].join("\n"),
  );
});
