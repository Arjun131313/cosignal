import { describe, expect, it } from "vitest";
import { cleanJpeg, parseMonth, parseProjectForm } from "./past-projects";

const form = (o: Record<string, string | string[]> = {}) => {
  const f = new FormData();
  const base = { title: "Mill flats (fictional)", strategy: "HMO", propertyType: "Flats", town: "Leeds", region: "Yorkshire and the Humber", started: "2022-01", ended: "02/2023", purchasePrice: "£100,000", worksCost: "50000", otherCosts: "0", ending: "sold", endValue: "140,000", story: "" };
  for (const [k, v] of Object.entries({ ...base, ...o })) for (const x of [v].flat()) f.append(k, x);
  return f;
};
const parse = (o = {}, adding = true) => parseProjectForm(form(o), "2026-12-22", adding);

describe("past projects", () => {
  it("reads a month either way it can be typed", () => {
    expect([parseMonth("2024-03"), parseMonth("3/2024"), parseMonth("13/2024"), parseMonth("March")]).toEqual(["2024-03-01", "2024-03-01", null, null]);
  });
  it("reads a complete form", () => {
    const { row, errors } = parse();
    expect(errors).toEqual({});
    expect(row).toMatchObject({ started_on: "2022-01-01", ended_on: "2023-02-01", purchase_price: 100000, other_costs: 0, end_value: 140000, problems: [] });
  });
  it("asks for an explanation when something went badly, but not on a draft", () => {
    expect(parse({ problems: ["loss"] }).errors.story).toBeDefined();
    expect(parse({ problems: ["loss"] }, false).errors.story).toBeUndefined();
    expect(parse({ problems: ["loss", "made_up"], story: "Dry rot doubled the cost of the works." })).toMatchObject({ errors: {}, row: { problems: ["loss"] } });
  });
  it("needs a price when sold, not when kept", () => {
    expect(parse({ endValue: "" }).errors.endValue).toBeDefined();
    expect(parse({ endValue: "0" }).errors.endValue).toBeDefined();
    expect(parse({ endValue: "", ending: "kept" })).toMatchObject({ errors: {}, row: { end_value: null } });
  });
  it("refuses promises, future dates and dates the wrong way round", () => {
    expect(parse({ story: "Lenders got a 12% return." }).errors.story?.[0]).toMatch(/Remove/);
    expect(parse({ ended: "2027-05" }).errors.ended).toBeDefined();
    expect(parse({ ended: "2021-05" }).errors.ended).toBeDefined();
  });
});

describe("hidden details in photos", () => {
  const seg = (marker: number, body: string) => [0xff, marker, 0, body.length + 2, ...[...body].map((c) => c.charCodeAt(0))];
  const jpeg = (...middle: number[][]) => new Uint8Array([0xff, 0xd8, ...middle.flat(), ...seg(0xda, "x"), 1, 2, 0xff, 0x00, 3, 0xff, 0xd9]);
  const JFIF = seg(0xe0, "JFIF\x00123456789"), GPS = seg(0xe1, "Exif\0GPS"), TABLE = seg(0xdb, "table");
  it("drops location, comments and anything after the picture, and keeps the picture", () => {
    const dirty = new Uint8Array([...jpeg(JFIF, GPS, seg(0xfe, "Taken at home"), seg(0xe2, "MPF\0"), TABLE), 9, 9, 9]);
    expect(cleanJpeg(dirty)).toEqual(jpeg(JFIF, TABLE));
    expect(cleanJpeg(jpeg(JFIF, TABLE))).toEqual(jpeg(JFIF, TABLE));
  });
  it("drops details hidden between two stretches of picture, and a header that holds a preview", () => {
    const two = (between: number[]) => new Uint8Array([0xff, 0xd8, ...seg(0xda, "x"), 1, 0xff, 0xd0, 2, ...between, ...seg(0xda, "y"), 3, 0xff, 0xd9]);
    expect(cleanJpeg(two([...TABLE, ...GPS]))).toEqual(two(TABLE));
    expect(cleanJpeg(jpeg(seg(0xe0, "JFIF\x00123456789 and a preview"), TABLE))).toEqual(jpeg(TABLE));
  });
  it("refuses anything that is not a whole JPEG", () => {
    for (const bad of [new Uint8Array(), new TextEncoder().encode("%PDF-1.7 not a photo"), jpeg(TABLE).slice(0, -2), new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0xff, 0xff])]) expect(cleanJpeg(bad)).toBeNull();
  });
});
