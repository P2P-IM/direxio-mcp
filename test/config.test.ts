import { describe, expect, it } from "vitest";
import { loadConfigFromEnv, normalizeDomain } from "../src/config.js";

describe("normalizeDomain", () => {
  it("accepts an absolute origin and strips trailing slash", () => {
    expect(normalizeDomain("https://example.com/")).toBe("https://example.com");
  });

  it("rejects route prefixes", () => {
    expect(() => normalizeDomain("https://example.com/_p2p")).toThrow(
      "DIREXIO_DOMAIN must be the service origin without a route prefix"
    );
  });
});

describe("loadConfigFromEnv", () => {
  it("requires domain and agent token", () => {
    expect(() => loadConfigFromEnv({})).toThrow("DIREXIO_DOMAIN is required");
    expect(() => loadConfigFromEnv({ DIREXIO_DOMAIN: "https://example.com" })).toThrow(
      "DIREXIO_AGENT_TOKEN is required"
    );
  });
});
