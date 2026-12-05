// Registers customer custom domains with the Railway web service, so Railway serves them and issues SSL.
// Needs RAILWAY_API_TOKEN, RAILWAY_PROJECT_ID, RAILWAY_ENVIRONMENT_ID and RAILWAY_SERVICE_ID (the web service).
// When those are unset this is a no-op, so self-hosted installs keep working.
const API = "https://backboard.railway.com/graphql/v2";

const token = process.env.RAILWAY_API_TOKEN;
const projectId = process.env.RAILWAY_PROJECT_ID;
const environmentId = process.env.RAILWAY_ENVIRONMENT_ID;
const serviceId = process.env.RAILWAY_SERVICE_ID;

export const railwayDomainsEnabled = Boolean(token && projectId && environmentId && serviceId);

async function gql<T>(query: string, variables: Record<string, unknown>): Promise<{ data?: T; errors?: { message: string }[] }> {
  const res = await fetch(API, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(15_000),
  });
  return (await res.json()) as { data?: T; errors?: { message: string }[] };
}

const CREATE = `
mutation CustomDomainCreate($input: CustomDomainCreateInput!) {
  customDomainCreate(input: $input) { id domain status { dnsRecords { hostlabel requiredValue recordType } } }
}`;

const LIST = `
query CustomDomains($projectId: String!, $environmentId: String!, $serviceId: String!) {
  domains(projectId: $projectId, environmentId: $environmentId, serviceId: $serviceId) { customDomains { id domain } }
}`;

const DELETE = `
mutation CustomDomainDelete($id: String!) { customDomainDelete(id: $id) }`;

/** Adds a domain to the web service. Returns { ok: true } when Railway accepts it (or it is already there). */
export async function addProjectDomain(domain: string): Promise<{ ok: boolean; error?: string }> {
  if (!railwayDomainsEnabled) return { ok: true };
  try {
    const body = await gql<{ customDomainCreate: { id: string } }>(CREATE, {
      input: { domain, projectId, environmentId, serviceId },
    });
    if (body.data?.customDomainCreate?.id) return { ok: true };
    const msg = body.errors?.[0]?.message || "Railway did not accept the domain";
    // Already attached: treat as success so re-saving the same domain works.
    if (/already/i.test(msg)) return { ok: true };
    return { ok: false, error: msg };
  } catch (e) {
    return { ok: false, error: `Could not reach Railway: ${(e as Error).message}` };
  }
}

/** Removes a domain from the web service, if it is attached. Failures are logged, not thrown. */
export async function removeProjectDomain(domain: string): Promise<void> {
  if (!railwayDomainsEnabled) return;
  try {
    const list = await gql<{ domains: { customDomains: { id: string; domain: string }[] } }>(LIST, { projectId, environmentId, serviceId });
    const match = list.data?.domains.customDomains.find((d) => d.domain === domain);
    if (match) await gql(DELETE, { id: match.id });
  } catch (e) {
    console.warn("[railway] failed to remove domain", domain, (e as Error).message);
  }
}
