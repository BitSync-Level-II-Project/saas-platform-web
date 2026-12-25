import assert from "node:assert/strict";
import test from "node:test";
import {
  canMoveTemplateField,
  createTimedPhotoPair,
  deleteTemplateField,
  moveTemplateField,
  validateTimedStationFields,
} from "../src/components/stationPhotoPreset.ts";

function buildTwoTimedPairs() {
  const first = createTimedPhotoPair([]);
  const firstList = [first.photoField, first.timeField];
  const second = createTimedPhotoPair(firstList);
  return [...firstList, second.photoField, second.timeField];
}

test("moving a timed photo or its timestamp keeps each photo-timestamp pair together", () => {
  const initial = buildTwoTimedPairs();
  assert.deepEqual(
    initial.map((field) => field.id),
    ["photo_1", "captured_1", "photo_2", "captured_2"],
  );

  // Moving Captured 2 up moves the entire second pair before the first pair.
  const movedUp = moveTemplateField(initial, "captured_2", "up");
  assert.deepEqual(
    movedUp.map((field) => field.id),
    ["photo_2", "captured_2", "photo_1", "captured_1"],
  );
  assert.deepEqual(validateTimedStationFields(movedUp), []);

  // Moving Photo 2 down moves the entire second pair back below the first pair.
  const movedDown = moveTemplateField(movedUp, "photo_2", "down");
  assert.deepEqual(
    movedDown.map((field) => field.id),
    ["photo_1", "captured_1", "photo_2", "captured_2"],
  );
  assert.deepEqual(validateTimedStationFields(movedDown), []);
});

test("canMoveTemplateField respects pair boundaries for timed fields and still moves standard fields", () => {
  const pairs = buildTwoTimedPairs();
  assert.equal(canMoveTemplateField(pairs, 0, "up"), false);
  assert.equal(canMoveTemplateField(pairs, 1, "up"), false);
  assert.equal(canMoveTemplateField(pairs, 0, "down"), true);
  assert.equal(canMoveTemplateField(pairs, 1, "down"), true);
  assert.equal(canMoveTemplateField(pairs, 2, "up"), true);
  assert.equal(canMoveTemplateField(pairs, 3, "up"), true);
  assert.equal(canMoveTemplateField(pairs, 2, "down"), false);
  assert.equal(canMoveTemplateField(pairs, 3, "down"), false);

  const standard = [
    { id: "a", type: "short-text", label: "Note A", required: false },
    { id: "b", type: "number", label: "Count", required: false },
  ];
  assert.deepEqual(
    moveTemplateField(standard, "b", "up").map((field) => field.id),
    ["b", "a"],
  );
});

test("deleting either a timed photo or its timestamp removes the whole pair", () => {
  const pairs = buildTwoTimedPairs();

  const fromTimestamp = deleteTemplateField(pairs, "captured_1");
  assert.deepEqual([...fromTimestamp.removedIds].sort(), [
    "captured_1",
    "photo_1",
  ]);
  assert.deepEqual(
    fromTimestamp.fields.map((field) => field.id),
    ["photo_2", "captured_2"],
  );

  const fromPhoto = deleteTemplateField(pairs, "photo_2");
  assert.deepEqual([...fromPhoto.removedIds].sort(), [
    "captured_2",
    "photo_2",
  ]);
  assert.deepEqual(
    fromPhoto.fields.map((field) => field.id),
    ["photo_1", "captured_1"],
  );
});

test("validateTimedStationFields rejects separated or out-of-order photo-timestamp pairs", () => {
  const [p1, c1, p2, c2] = buildTwoTimedPairs();
  const brokenOrder = [p1, p2, c1, c2];
  const errors = validateTimedStationFields(brokenOrder);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /paired immediately before/i);
});
