import { ApiError, rbacGet, rbacPost } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { asList, byText, isObject, pickBool, pickString, type Raw } from "@/lib/normalize";
import { type Application, DEFAULT_APPLICATION_KIND, type NewApplication } from "./types";

export function toApplication(raw: Raw): Application | null {
  const clientId = pickString(raw, "client_id", "clientId");
  if (!clientId) return null;
  const status = pickString(raw, "status")?.toLowerCase();
  return {
    clientId,
    description: pickString(raw, "description"),
    adminApiUrl: pickString(raw, "admin_api_url", "adminApiUrl"),
    kind: pickString(raw, "kind")?.trim() || DEFAULT_APPLICATION_KIND,
    enabled: pickBool(raw, "enabled", "is_enabled", "active", "is_active") ?? (status ? !["disabled", "inactive"].includes(status) : true),
    realm: pickString(raw, "realm"),
    raw,
  };
}

export function parseApplications(body: unknown): Application[] {
  return asList(body, "applications")
    .filter(isObject)
    .map(toApplication)
    .filter((a): a is Application => !!a)
    .sort(byText((a) => a.clientId));
}

/** GET /applications/list?realm=&kind=. Without a kind, every application in the realm. */
export async function listApplications(realm: string, kind?: string): Promise<Application[]> {
  return parseApplications(await rbacGet<unknown>(ENDPOINTS.applications.list, kind ? { realm, kind } : { realm }));
}

/** One application, read from the list (the service has no single-application route). */
export async function getApplication(realm: string, clientId: string): Promise<Application> {
  const found = (await listApplications(realm)).find((a) => a.clientId === clientId);
  if (!found) throw new ApiError(`Application ${clientId} is not registered in ${realm}.`, 404, "NOT_FOUND");
  return found;
}

/** POST /applications/create. The operator is granted OAN Administrator on the new client. */
export async function createApplication(input: NewApplication): Promise<Application | null> {
  const body = await rbacPost<unknown>(ENDPOINTS.applications.create, input);
  return isObject(body) ? toApplication(body) : null;
}

/** POST /applications/{realm}/{client_id}/disable */
export async function disableApplication(realm: string, clientId: string): Promise<void> {
  await rbacPost(ENDPOINTS.applications.disable(realm, clientId));
}

/** POST /applications/{realm}/{client_id}/enable */
export async function enableApplication(realm: string, clientId: string): Promise<void> {
  await rbacPost(ENDPOINTS.applications.enable(realm, clientId));
}

/** The file Export writes; Import reads it back with applicationFromFile. */
export function applicationToFile(a: Application) {
  return { client_id: a.clientId, description: a.description ?? "", admin_api_url: a.adminApiUrl ?? "", kind: a.kind };
}

/** Reads an exported application file (this console's Export, or a hand-written one) into a create body. */
export function applicationFromFile(realm: string, json: unknown): NewApplication {
  if (!isObject(json)) throw new Error("The file is not a JSON object");
  const client_id = pickString(json, "client_id", "clientId")?.trim();
  if (!client_id) throw new Error("The file has no client_id");
  const admin_api_url = pickString(json, "admin_api_url", "adminApiUrl", "adminUrl")?.trim();
  if (!admin_api_url) throw new Error("The file has no admin_api_url");
  const kind = pickString(json, "kind")?.trim() || DEFAULT_APPLICATION_KIND;
  return { realm, client_id, description: pickString(json, "description") ?? "", admin_api_url, kind };
}
