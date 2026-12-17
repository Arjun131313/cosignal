import { afterEach, describe, expect, it, vi } from "vitest";
import { getPublicSupabaseConfig, resolveCompaniesHouseMode } from "./env";

afterEach(() => vi.unstubAllEnvs());

describe("Supabase configuration", () => {
  it("is null when variables are missing", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    expect(getPublicSupabaseConfig()).toBeNull();
  });
  it("accepts the legacy anon key", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.example.test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "placeholder");
    expect(getPublicSupabaseConfig()).toEqual({ url: "https://project.example.test", key: "placeholder" });
  });
});

describe("Companies House mode", () => {
  it("defaults to fixtures", () => {
    expect(resolveCompaniesHouseMode({})).toBe("fixture");
    expect(resolveCompaniesHouseMode({ COMPANIES_HOUSE_API_KEY: "k" })).toBe("fixture");
    expect(resolveCompaniesHouseMode({ COMPANIES_HOUSE_MODE: "live" })).toBe("fixture");
    expect(resolveCompaniesHouseMode({ COMPANIES_HOUSE_MODE: "fixture", COMPANIES_HOUSE_API_KEY: "k" })).toBe("fixture");
  });
  it("is live only when asked and a key is set", () => {
    expect(resolveCompaniesHouseMode({ COMPANIES_HOUSE_MODE: "live", COMPANIES_HOUSE_API_KEY: "k" })).toBe("live");
  });
});
