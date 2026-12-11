// "Where to watch" (SPEC, section 4): TMDB's providers for one country, grouped and ordered.

export type Provider = { id: number; name: string; logoPath: string | null; priority: number };
export type ProviderGroupKind = "subscription" | "free" | "rent" | "buy";
export type ProviderGroup = { kind: ProviderGroupKind; providers: (Provider & { mine: boolean })[] };

type RawProvider = { provider_id?: number; provider_name?: string; logo_path?: string; display_priority?: number };
export type RawCountryProviders = {
  link?: string;
  flatrate?: RawProvider[];
  free?: RawProvider[];
  ads?: RawProvider[];
  rent?: RawProvider[];
  buy?: RawProvider[];
};

function clean(list: RawProvider[] | undefined): Provider[] {
  return (list ?? []).flatMap((raw) =>
    typeof raw.provider_id === "number" && raw.provider_name
      ? [{ id: raw.provider_id, name: raw.provider_name, logoPath: raw.logo_path ?? null, priority: raw.display_priority ?? 1000 }]
      : [],
  );
}

/**
 * Subscription, free (free and with ads), rent, buy: in this order, each only when not empty.
 * In each group the user's platforms come first, then TMDB's display priority.
 */
export function groupProviders(country: RawCountryProviders | undefined, mine: number[]): ProviderGroup[] {
  if (!country) return [];
  const owned = new Set(mine);
  const groups: [ProviderGroupKind, Provider[]][] = [
    ["subscription", clean(country.flatrate)],
    ["free", [...clean(country.free), ...clean(country.ads)]],
    ["rent", clean(country.rent)],
    ["buy", clean(country.buy)],
  ];
  return groups.flatMap(([kind, list]) => {
    const unique = [...new Map(list.map((provider) => [provider.id, provider])).values()];
    if (unique.length === 0) return [];
    const providers = unique
      .map((provider) => ({ ...provider, mine: owned.has(provider.id) }))
      .sort((a, b) => Number(b.mine) - Number(a.mine) || a.priority - b.priority || a.name.localeCompare(b.name));
    return [{ kind, providers }];
  });
}

/** The user's platforms that include the movie in their subscription. */
export function ownedSubscriptions(groups: ProviderGroup[]): Provider[] {
  return groups.find((group) => group.kind === "subscription")?.providers.filter((provider) => provider.mine) ?? [];
}
