import { assert } from "chai";
import { analyzeMarketEvents, shouldGenerateAlert } from "../frontend/lib/risk/market-risk";
import { fixtureNow, marketEventFixture } from "./fixtures/market-events";

describe("deterministic market risk engine", () => {
  it("calculates explainable market and wallet assessments from fixture events", () => {
    const [result] = analyzeMarketEvents(marketEventFixture, fixtureNow);
    assert.isDefined(result);
    assert.equal(result.marketId, "fixture-market-alpha");
    assert.equal(result.assessment.coverage.events, 4);
    assert.equal(result.assessment.coverage.wallets, 3);
    assert.deepEqual(result.assessment.evidence.map((item) => item.rule), ["activity_spike", "synchronized_participation"]);
    assert.equal(result.assessment.score, 55);
    assert.equal(result.assessment.classification, "medium");
    assert.isFalse(result.assessment.coverage.completeHistory);
    assert.isTrue(result.assessment.evidence.every((item) => item.references.every((ref) => ref.startsWith("fixture://"))));
  });

  it("generates alerts only when risk evidence meets the threshold", () => {
    const [result] = analyzeMarketEvents(marketEventFixture, fixtureNow);
    assert.isTrue(shouldGenerateAlert(result, 50));
    assert.isFalse(shouldGenerateAlert(result, 56));
  });

  it("rejects invalid alert thresholds and timestamps", () => {
    const [result] = analyzeMarketEvents(marketEventFixture, fixtureNow);
    assert.throws(() => shouldGenerateAlert(result, 101), RangeError);
    assert.throws(() => analyzeMarketEvents([], Number.NaN), TypeError);
  });

  it("ignores malformed events instead of inflating evidence", () => {
    const [result] = analyzeMarketEvents([...marketEventFixture, { ...marketEventFixture[0], quantity: Number.NaN }], fixtureNow);
    assert.equal(result.assessment.coverage.events, 4);
  });
});
