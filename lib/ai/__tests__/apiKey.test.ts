// maskKey is pure, but the module pulls in the native keychain binding.
jest.mock("expo-secure-store", () => ({}));

import { maskKey } from "../apiKey";

describe("maskKey", () => {
  it("shows only enough to recognise the key", () => {
    const masked = maskKey("sk-ant-api03-SECRETSECRETSECRET-abcd");
    expect(masked).toBe("sk-ant-…abcd");
    expect(masked).not.toContain("SECRET");
  });

  it("reveals nothing from a short string", () => {
    expect(maskKey("short")).toBe("•••••");
  });
});
