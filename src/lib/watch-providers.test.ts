import { describe, expect, it } from "vitest";
import { groupProviders, ownedSubscriptions } from "./watch-providers";

const italy = {
  link: "https://www.themoviedb.org/movie/1/watch?locale=IT",
  buy: [{ provider_id: 35, provider_name: "Rakuten TV", logo_path: "/r.jpg", display_priority: 3 }],
  rent: [
    { provider_id: 35, provider_name: "Rakuten TV", logo_path: "/r.jpg", display_priority: 3 },
    { provider_id: 2, provider_name: "Apple TV", logo_path: "/a.jpg", display_priority: 1 },
  ],
  flatrate: [
    { provider_id: 119, provider_name: "Amazon Prime Video", logo_path: "/p.jpg", display_priority: 1 },
    { provider_id: 8, provider_name: "Netflix", logo_path: "/n.jpg", display_priority: 2 },
  ],
  ads: [{ provider_id: 300, provider_name: "Pluto TV", display_priority: 9 }],
};

describe("groupProviders", () => {
  it("orders the groups subscription, free, rent, buy", () => {
    expect(groupProviders(italy, []).map((group) => group.kind)).toEqual(["subscription", "free", "rent", "buy"]);
  });

  it("puts the user's platforms first, then TMDB's priority", () => {
    const [subscription] = groupProviders(italy, [8]);
    expect(subscription.providers.map((provider) => [provider.name, provider.mine])).toEqual([
      ["Netflix", true],
      ["Amazon Prime Video", false],
    ]);
  });

  it("orders by display priority without platforms", () => {
    const rent = groupProviders(italy, []).find((group) => group.kind === "rent");
    expect(rent?.providers.map((provider) => provider.name)).toEqual(["Apple TV", "Rakuten TV"]);
  });

  it("leaves out empty groups and handles a country without data", () => {
    expect(groupProviders({ rent: [] }, [])).toEqual([]);
    expect(groupProviders(undefined, [8])).toEqual([]);
  });

  it("finds the subscriptions the user has", () => {
    expect(ownedSubscriptions(groupProviders(italy, [8, 2])).map((provider) => provider.name)).toEqual(["Netflix"]);
  });
});
