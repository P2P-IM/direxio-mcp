export interface DirexioConfig {
  domain: string;
  agentToken: string;
}

export function normalizeDomain(value: string | undefined): string {
  const raw = value?.trim().replace(/\/+$/, "") ?? "";
  if (!raw) {
    throw new Error("DIREXIO_DOMAIN is required");
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("DIREXIO_DOMAIN must be an absolute service origin such as https://example.com");
  }

  if (!parsed.protocol || !parsed.host) {
    throw new Error("DIREXIO_DOMAIN must be an absolute service origin such as https://example.com");
  }
  if (parsed.pathname !== "/" && parsed.pathname !== "") {
    throw new Error("DIREXIO_DOMAIN must be the service origin without a route prefix");
  }

  parsed.pathname = "";
  parsed.search = "";
  parsed.hash = "";
  return parsed.toString().replace(/\/+$/, "");
}

export function loadConfigFromEnv(env: NodeJS.ProcessEnv = process.env): DirexioConfig {
  const domain = normalizeDomain(env.DIREXIO_DOMAIN);
  const agentToken = env.DIREXIO_AGENT_TOKEN?.trim() ?? "";
  if (!agentToken) {
    throw new Error("DIREXIO_AGENT_TOKEN is required");
  }
  return { domain, agentToken };
}
