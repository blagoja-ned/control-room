// @vitest-environment node
import { describe, expect, it } from "vitest";
import { serviceKey } from "./serviceKey";

describe("serviceKey", () => {
  it("takes the newer key named default before the older one", () => {
    expect(serviceKey('{"default":"new","other":"x"}', "old")).toBe("new");
  });

  it.each([undefined, "", "{", "null", "[]", "{}", '{"other":"x"}', '{"default":""}', '{"default":5}'])(
    "falls back to the older key: %s",
    (keys) => {
      expect(serviceKey(keys, "old")).toBe("old");
      expect(serviceKey(keys, undefined)).toBe("");
    },
  );
});
