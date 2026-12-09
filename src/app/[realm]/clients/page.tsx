"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAlert } from "@/components/alerts";
import { ExternalIcon, PlusIcon, UploadIcon } from "@/components/icons";
import {
  Button,
  Card,
  ConfirmDialog,
  KebabMenu,
  PageHeader,
  Pagination,
  Pill,
  RefreshButton,
  SearchBox,
  SelectChevron,
  TABLE,
} from "@/components/ui";
import {
  type Application,
  KNOWN_APPLICATION_KINDS,
  applicationFromFile,
  applicationToFile,
  createApplication,
  disableApplication,
  enableApplication,
  listApplications,
} from "@/features/applications";
import { downloadJson } from "@/lib/download";

const matches = (a: Application, q: string) =>
  [a.clientId, a.description, a.adminApiUrl, a.kind].some((v) => v?.toLowerCase().includes(q.toLowerCase()));

export default function ClientsPage() {
  const realm = decodeURIComponent(useParams<{ realm: string }>().realm);
  const router = useRouter();
  const alert = useAlert();
  const fileRef = useRef<HTMLInputElement>(null);
  const base = `/${encodeURIComponent(realm)}/clients`;

  const [search, setSearch] = useState("");
  const [first, setFirst] = useState(0);
  const [max, setMax] = useState(10);
  const [reload, setReload] = useState(0);
  // GET /applications/list returns the whole realm (or one kind, filtered by the service); search and paging happen here.
  const [kind, setKind] = useState("");
  const [data, setData] = useState<{ key: string; all: Application[] }>({ key: "", all: [] });
  // Kinds seen in unfiltered loads, so the filter keeps offering them while one kind is selected.
  const [seenKinds, setSeenKinds] = useState<{ realm: string; kinds: string[] }>({ realm: "", kinds: [] });
  const [toDisable, setToDisable] = useState<Application | null>(null);

  const kindOptions = [...new Set([...KNOWN_APPLICATION_KINDS, ...(seenKinds.realm === realm ? seenKinds.kinds : []), ...(kind ? [kind] : [])])].sort();
  const key = `${realm}|${kind}|${reload}`;
  const loading = data.key !== key;
  const filtered = search ? data.all.filter((a) => matches(a, search)) : data.all;
  const rows = filtered.slice(first, first + max);
  const hasNext = filtered.length > first + max;
  const load = () => setReload((r) => r + 1);

  useEffect(() => {
    let cancelled = false;
    listApplications(realm, kind || undefined)
      .then((all) => {
        if (cancelled) return;
        setData({ key, all });
        if (!kind) setSeenKinds({ realm, kinds: [...new Set(all.map((a) => a.kind))] });
      })
      .catch((e) => {
        if (cancelled) return;
        alert("error", (e as Error).message);
        setData({ key, all: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [key, realm, kind, alert]);

  function exportApplication(a: Application) {
    downloadJson(`${a.clientId}.json`, applicationToFile(a));
  }

  async function confirmDisable() {
    if (!toDisable) return;
    try {
      await disableApplication(realm, toDisable.clientId);
      alert("success", `${toDisable.clientId} has been disabled`);
      load();
    } catch (e) {
      alert("error", `Could not disable application: ${(e as Error).message}`);
    } finally {
      setToDisable(null);
    }
  }

  async function enable(a: Application) {
    try {
      await enableApplication(realm, a.clientId);
      alert("success", `${a.clientId} has been enabled`);
      load();
    } catch (e) {
      alert("error", `Could not enable application: ${(e as Error).message}`);
    }
  }

  async function importApplication(file: File) {
    try {
      const input = applicationFromFile(realm, JSON.parse(await file.text()));
      await createApplication(input);
      alert("success", "Client imported successfully");
      router.push(`${base}/${encodeURIComponent(input.client_id)}`);
    } catch (e) {
      alert("error", `Could not import client: ${(e as Error).message}`);
    }
  }

  return (
    <>
      <PageHeader
        title="Clients"
        subtitle="Applications registered with the RBAC service. Their roles live in Keycloak and in the application's admin API."
        actions={
          <>
            <Button variant="brandOutline" onClick={() => fileRef.current?.click()}>
              <UploadIcon /> Import client
            </Button>
            <Link href={`${base}/new`}>
              <Button>
                <PlusIcon /> Create client
              </Button>
            </Link>
          </>
        }
      />
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) importApplication(f);
          e.target.value = "";
        }}
      />

      <Card>
        <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <SearchBox
              placeholder="Search for client"
              onSearch={(q) => {
                setFirst(0);
                setSearch(q);
              }}
            />
            <div className="relative sm:w-44">
              <select
                aria-label="Filter by kind"
                className="kc-input h-10 cursor-pointer appearance-none pr-9 text-sm"
                value={kind}
                onChange={(e) => {
                  setFirst(0);
                  setKind(e.target.value);
                }}
              >
                <option value="">All kinds</option>
                {kindOptions.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
              <SelectChevron />
            </div>
          </div>
          <RefreshButton onClick={load} />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] border-collapse">
            <thead>
              <tr className={TABLE.head}>
                <th className={TABLE.th}>Client ID</th>
                <th className={TABLE.th}>Kind</th>
                <th className={TABLE.th}>Description</th>
                <th className={TABLE.th}>Admin API URL</th>
                <th className={TABLE.th}>Status</th>
                <th className="w-14" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [0, 1, 2, 3].map((i) => (
                  <tr key={i} className="border-b border-line-soft">
                    {[0, 1, 2, 3, 4, 5].map((j) => (
                      <td key={j} className="px-4 py-4">
                        <span className="block h-3.5 w-3/4 animate-pulse rounded bg-slate-200" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-muted">
                    {search || kind ? "No clients match your search." : "No clients registered in this realm."}
                  </td>
                </tr>
              ) : (
                rows.map((a) => (
                  <tr key={a.clientId} className={TABLE.row}>
                    <td className={TABLE.td}>
                      <Link href={`${base}/${encodeURIComponent(a.clientId)}`} className={TABLE.link}>
                        {a.clientId}
                      </Link>
                    </td>
                    <td className={TABLE.td}>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{a.kind}</span>
                    </td>
                    <td className={`${TABLE.td} max-w-[300px] truncate`} title={a.description}>
                      {a.description || "—"}
                    </td>
                    <td className={`${TABLE.td} max-w-[420px] break-all`}>
                      {a.adminApiUrl ? (
                        <a href={a.adminApiUrl} target="_blank" rel="noreferrer" className="inline-flex items-start gap-1 text-brand-green hover:underline">
                          {a.adminApiUrl} <ExternalIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className={TABLE.td}>
                      {a.enabled ? <Pill>Enabled</Pill> : <span className="text-xs font-semibold text-slate-500">Disabled</span>}
                    </td>
                    <td className="px-2 py-2 text-right">
                      <KebabMenu
                        items={[
                          { label: "Export", onClick: () => exportApplication(a) },
                          a.enabled ? { label: "Disable", onClick: () => setToDisable(a), danger: true } : { label: "Enable", onClick: () => enable(a) },
                        ]}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          first={first}
          max={max}
          count={rows.length}
          hasNext={hasNext}
          onChange={(f, m) => {
            setFirst(f);
            setMax(m);
          }}
        />
      </Card>

      {toDisable && (
        <ConfirmDialog
          title={`Disable ${toDisable.clientId}?`}
          message="A disabled application can no longer be used to sign in. You can enable it again at any time."
          confirmLabel="Disable"
          onConfirm={confirmDisable}
          onCancel={() => setToDisable(null)}
        />
      )}
    </>
  );
}
