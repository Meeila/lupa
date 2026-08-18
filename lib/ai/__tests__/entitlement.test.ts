import { accessMessage, scanAccess } from "../entitlement";
import { getApiKey } from "../apiKey";

jest.mock("../apiKey", () => ({ getApiKey: jest.fn() }));

const mockedGetApiKey = getApiKey as jest.MockedFunction<typeof getApiKey>;

describe("scanAccess", () => {
  afterEach(() => jest.resetAllMocks());

  it("denies with no_key when no key is stored", async () => {
    mockedGetApiKey.mockResolvedValue(null);
    expect(await scanAccess()).toEqual({ allowed: false, reason: "no_key" });
  });

  it("allows via own_key when a key is stored, and carries it", async () => {
    mockedGetApiKey.mockResolvedValue("sk-ant-test");
    expect(await scanAccess()).toEqual({
      allowed: true,
      via: "own_key",
      apiKey: "sk-ant-test",
    });
  });
});

describe("accessMessage", () => {
  it("explains every denial reason", () => {
    for (const reason of ["no_key", "quota_exhausted", "not_subscribed"] as const) {
      expect(accessMessage(reason).length).toBeGreaterThan(0);
    }
  });
});
