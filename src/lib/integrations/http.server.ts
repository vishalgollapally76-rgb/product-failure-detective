/**
 * The one place that talks to Groq and Hindsight. Keys are read from server-side
 * secrets inside each call and are never sent to the browser or written to logs.
 */
export type Service = "groq" | "hindsight";

const SERVICES: Record<Service, { name: string; keyVar: string; urlVar: string; defaultUrl: string }> = {
  groq: { name: "Groq", keyVar: "GROQ_API_KEY", urlVar: "GROQ_API_URL", defaultUrl: "https://api.groq.com" },
  hindsight: {
    name: "Hindsight",
    keyVar: "HINDSIGHT_API_KEY",
    urlVar: "HINDSIGHT_API_URL",
    defaultUrl: "https://api.hindsight.ai",
  },
};

export class ProviderError extends Error {
  constructor(
    readonly service: Service,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

export function isConfigured(service: Service): boolean {
  return Boolean(process.env[SERVICES[service].keyVar]?.trim());
}

export async function providerFetch(
  service: Service,
  path: string,
  init: { method: "GET" | "POST" | "PUT"; body?: unknown },
  timeoutMs = 30_000,
): Promise<unknown> {
  const config = SERVICES[service];
  const key = process.env[config.keyVar]?.trim();
  if (!key) throw new ProviderError(service, 0, `${config.name} is not connected.`);
  const base = (process.env[config.urlVar]?.trim() || config.defaultUrl).replace(/\/+$/, "");

  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      method: init.method,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    console.error(`${config.name} request to ${path} did not complete:`, error);
    throw new ProviderError(service, 0, `${config.name} did not answer in time.`);
  }
  if (!response.ok) {
    const body = await response.text();
    console.error(`${config.name} request to ${path} failed [${response.status}]: ${body.slice(0, 800)}`);
    const reason =
      response.status === 401 || response.status === 403
        ? "rejected the saved key"
        : response.status === 402
          ? "reports that the account has no credit left"
          : response.status === 429
            ? "is rate-limiting requests; try again shortly"
            : `returned an error (${response.status})`;
    throw new ProviderError(service, response.status, `${config.name} ${reason}.`);
  }
  return (await response.json()) as unknown;
}
