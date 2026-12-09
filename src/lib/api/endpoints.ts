// Every route of the central RBAC service this console calls, in one place.
// Mirrors postman/central-rbac-service.postman_collection.json.

const e = encodeURIComponent;
const app = (realm: string, clientId: string) => `/applications/${e(realm)}/${e(clientId)}`;
const role = (realm: string, clientId: string, name: string) => `${app(realm, clientId)}/roles/${e(name)}`;

export const ENDPOINTS = {
  ping: "/ping",
  auth: {
    /** GET: the signed-in operator. */
    me: "/auth/me",
  },
  realms: {
    /** GET: realms the service manages. */
    list: "/realms/list",
  },
  applications: {
    /** GET ?realm=&kind= (kind optional, e.g. "service") */
    list: "/applications/list",
    /** POST { realm, client_id, description, admin_api_url, kind } */
    create: "/applications/create",
    /** POST */
    disable: (realm: string, clientId: string) => `${app(realm, clientId)}/disable`,
    /** POST */
    enable: (realm: string, clientId: string) => `${app(realm, clientId)}/enable`,
    roles: {
      /** GET: live from Keycloak. */
      list: (realm: string, clientId: string) => `${app(realm, clientId)}/roles/list`,
      /** POST { name }: created in the application's admin API and as a Keycloak client role. */
      create: (realm: string, clientId: string) => `${app(realm, clientId)}/roles/create`,
      /** POST */
      delete: (realm: string, clientId: string, name: string) => `${role(realm, clientId, name)}/delete`,
      /** GET, or POST { permissions: [{ resource, action }] }: kept by the application's admin API. */
      permissions: (realm: string, clientId: string, name: string) => `${role(realm, clientId, name)}/permissions`,
    },
  },
  users: {
    /** GET ?realm=&search= */
    list: "/users/list",
    /** POST { realm, username, email, first_name, last_name, send_invite, roles: [{ client_id, name }] } */
    create: "/users/create",
    /** GET ?realm= */
    roles: (id: string) => `/users/${e(id)}/roles`,
    /** POST ?realm= { client_id, name } */
    grant: (id: string) => `/users/${e(id)}/roles/grant`,
    /**
     * POST ?realm= { client_id, name }. NOT in the Postman collection: assumed to mirror /grant.
     * Only called when FEATURE_ROLE_REVOKE is on; confirm the route with the RBAC service team first.
     */
    revoke: (id: string) => `/users/${e(id)}/roles/revoke`,
    /** POST ?realm= */
    enable: (id: string) => `/users/${e(id)}/enable`,
    /** POST ?realm= */
    disable: (id: string) => `/users/${e(id)}/disable`,
  },
} as const;
