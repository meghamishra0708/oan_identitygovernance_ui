"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAlert } from "@/components/alerts";
import { ChevronDown } from "@/components/icons";
import { Breadcrumb, Button, Card, ConfirmDialog, Menu, PageHeader, Pill, Toggle, tabClass } from "@/components/ui";
import { type Application, applicationToFile, disableApplication, enableApplication, getApplication } from "@/features/applications";
import { ApplicationSettings } from "@/features/applications/components/ApplicationSettings";
import { ClientPermissions } from "@/features/roles/components/ClientPermissions";
import { ClientRoles } from "@/features/roles/components/ClientRoles";
import { downloadJson } from "@/lib/download";

const TABS = [
  { key: "settings", label: "Settings" },
  { key: "roles", label: "Roles" },
  { key: "permissions", label: "Permissions" },
];

function ClientDetails() {
  const params = useParams<{ realm: string; id: string }>();
  const realm = decodeURIComponent(params.realm);
  // The route segment is the application's client_id.
  const clientId = decodeURIComponent(params.id);
  const router = useRouter();
  const searchParams = useSearchParams();
  const alert = useAlert();
  const base = `/${encodeURIComponent(realm)}/clients`;
  const tabParam = searchParams.get("tab");
  const tab = TABS.some((t) => t.key === tabParam) ? (tabParam as string) : "settings";

  const [app, setApp] = useState<Application | null>(null);
  const [reload, setReload] = useState(0);
  const [notFound, setNotFound] = useState("");
  const [confirmDisable, setConfirmDisable] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getApplication(realm, clientId)
      .then((a) => !cancelled && setApp(a))
      .catch((e) => !cancelled && setNotFound((e as Error).message));
    return () => {
      cancelled = true;
    };
  }, [realm, clientId, reload]);

  async function disable() {
    setConfirmDisable(false);
    setBusy(true);
    try {
      await disableApplication(realm, clientId);
      alert("success", `${clientId} has been disabled`);
      setReload((r) => r + 1);
    } catch (e) {
      alert("error", `Could not disable application: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  async function enable() {
    setBusy(true);
    try {
      await enableApplication(realm, clientId);
      alert("success", `${clientId} has been enabled`);
      setReload((r) => r + 1);
    } catch (e) {
      alert("error", `Could not enable application: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  function exportApplication() {
    if (!app) return;
    downloadJson(`${app.clientId}.json`, applicationToFile(app));
  }

  if (notFound) return <Card className="p-10 text-center text-sm text-muted">{notFound}</Card>;
  if (!app)
    return (
      <Card className="p-6">
        <span className="block h-6 w-1/3 animate-pulse rounded bg-slate-200" />
        <span className="mt-3 block h-4 w-1/2 animate-pulse rounded bg-slate-200" />
      </Card>
    );

  return (
    <>
      <PageHeader
        title={app.clientId}
        titleAddon={<Pill>Application</Pill>}
        subtitle={app.description || "Application registered with the RBAC service."}
        breadcrumb={<Breadcrumb items={[{ label: "Clients", href: base }, { label: "Client details" }]} />}
        actions={
          <>
            <div className="flex h-10 items-center rounded-lg border border-zinc-200 px-3">
              <Toggle
                checked={app.enabled}
                disabled={busy}
                onLabel="Enabled"
                offLabel="Disabled"
                onChange={(v) => (v ? enable() : setConfirmDisable(true))}
              />
            </div>
            <Menu
              items={[
                { label: "Export", onClick: exportApplication },
                app.enabled
                  ? { label: "Disable", onClick: () => setConfirmDisable(true), danger: true, separatorBefore: true }
                  : { label: "Enable", onClick: enable, separatorBefore: true },
              ]}
              trigger={(open) => (
                <Button variant="brandOutline">
                  Action <ChevronDown className={open ? "h-4 w-4 rotate-180 transition-transform" : "h-4 w-4 transition-transform"} />
                </Button>
              )}
            />
          </>
        }
        tabs={
          <div className="no-scrollbar flex w-full items-center overflow-x-auto rounded-t-xl border-b border-line">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => router.replace(t.key === "settings" ? "?" : `?tab=${t.key}`, { scroll: false })}
                className={tabClass(tab === t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
        }
      />

      {tab === "settings" ? (
        <ApplicationSettings app={app} />
      ) : tab === "roles" ? (
        <Card>
          <ClientRoles realm={realm} clientId={clientId} />
        </Card>
      ) : (
        <Card>
          <ClientPermissions realm={realm} clientId={clientId} />
        </Card>
      )}

      {confirmDisable && (
        <ConfirmDialog
          title={`Disable ${app.clientId}?`}
          message="A disabled application can no longer be used to sign in. You can enable it again at any time."
          confirmLabel="Disable"
          onConfirm={disable}
          onCancel={() => setConfirmDisable(false)}
        />
      )}
    </>
  );
}

export default function ClientDetailsPage() {
  return (
    <Suspense fallback={null}>
      <ClientDetails />
    </Suspense>
  );
}
