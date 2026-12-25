import { describe, expect, it } from "vitest";
import { answerMoney, answerProblem, answersFor, balance, cleanMoney, moneyProblem, moneyStatus, recordMoney, unsettled, type MoneyEntry } from "./loan-money";

const NOW = "2026-12-24";
const LENT = 40_000;
const part = (e: MoneyEntry[], pounds: number, by: "operator" | "investor" = "operator") => recordMoney(LENT, e, { kind: "part", pounds, on: "2026-12-20" }, by, NOW)!;

describe("money recorded on a loan", () => {
  it("changes the balance only when the other side confirms", () => {
    let e = part([], 10_000);
    expect(balance(LENT, e)).toBe(40_000);
    expect(answerMoney(LENT, e, 1, "operator", "confirm", "", NOW)).toBeNull();
    e = answerMoney(LENT, e, 1, "investor", "confirm", "", NOW)!;
    expect(balance(LENT, e)).toBe(30_000);
    e = recordMoney(LENT, e, { kind: "further", pounds: 5_000, on: NOW }, "investor", NOW)!;
    e = answerMoney(LENT, e, 2, "operator", "confirm", "", NOW)!;
    expect(balance(LENT, e)).toBe(35_000);
    expect(answersFor(e[0], "investor")).toEqual([]);
  });

  it("offers four answers, and seeing is not agreeing", () => {
    let e = part([], 10_000);
    expect(answersFor(e[0], "investor")).toEqual(["confirm", "seen", "evidence", "disagree"]);
    e = answerMoney(LENT, e, 1, "investor", "seen", "", NOW)!;
    expect(moneyStatus(e[0])).toBe("seen");
    expect(balance(LENT, e)).toBe(40_000);
  });

  it("keeps a disagreement open after evidence is described, until the other side settles it", () => {
    let e = part([], 10_000);
    expect(answerProblem(LENT, e, 1, "investor", "disagree", "no")).toMatch(/Say why/);
    e = answerMoney(LENT, e, 1, "investor", "disagree", "Nothing arrived in my account.", NOW)!;
    e = answerMoney(LENT, e, 1, "operator", "shown", "Bank confirmation dated 20 December.", NOW)!;
    expect(moneyStatus(e[0])).toBe("disagreed");
    e = answerMoney(LENT, e, 1, "investor", "confirm", "", NOW)!;
    expect(moneyStatus(e[0])).toBe("confirmed");
    expect(e[0].answers).toHaveLength(3);
  });

  it("goes back to waiting once evidence that was asked for is described", () => {
    let e = part([], 10_000);
    e = answerMoney(LENT, e, 1, "investor", "evidence", "Please send the bank reference.", NOW)!;
    e = answerMoney(LENT, e, 1, "operator", "shown", "Reference FH1042, 20 December.", NOW)!;
    expect(moneyStatus(e[0])).toBe("waiting");
    expect(answersFor(e[0], "investor")).toContain("evidence");
  });

  it("never lets part repayments reach or pass what is owed", () => {
    expect(moneyProblem(LENT, [], { kind: "part", pounds: 40_000, on: NOW }, NOW)).toMatch(/Capital repaid/);
    expect(moneyProblem(LENT, [], { kind: "part", pounds: 40_001, on: NOW }, NOW)).toMatch(/more than the £40,000/);
    const e = part([], 30_000);
    expect(moneyProblem(LENT, e, { kind: "part", pounds: 10_000, on: NOW }, NOW)).toMatch(/all of the £10,000 still owed once/);
    expect(moneyProblem(LENT, e, { kind: "part", pounds: 9_999, on: NOW }, NOW)).toBeNull();
    expect(unsettled(answerMoney(LENT, e, 1, "operator", "withdraw", "Recorded against the wrong loan.", NOW)!)).toEqual([]);
  });

  it("refuses future dates, impossible dates and part pounds", () => {
    for (const x of [{ pounds: 100, on: "2026-12-25" }, { pounds: 100, on: "2026-13-01" }, { pounds: 10.5, on: NOW }, { pounds: NaN, on: NOW }]) expect(moneyProblem(LENT, [], { kind: "further", ...x }, NOW)).not.toBeNull();
  });

  it("drops anything unknown from storage", () => {
    expect(cleanMoney([{ kind: "interest", pounds: 5 }, { kind: "part", pounds: 100, on: NOW, by: "operator", at: NOW, rate: 9, answers: [{ kind: "nonsense" }] }])).toEqual([{ id: 1, kind: "part", pounds: 100, on: NOW, by: "operator", at: NOW, answers: [] }]);
    expect(cleanMoney("x")).toEqual([]);
  });
});
