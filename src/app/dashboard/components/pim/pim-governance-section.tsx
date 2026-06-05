"use client"

import { useState, useEffect, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog"
import {
  Store, ChevronRight, Loader2, Globe, Package, GitFork,
  Info, Check, Search, RefreshCw,
} from "lucide-react"
import {
  fetchStorefrontsFull, fetchStorefrontCatalogState, setGlobalGrant,
  type StorefrontFullRow, type StorefrontCatalogState, type GrantFlags,
} from "../../pim-actions"

// ─── PIM permission metadata ──────────────────────────────────────────────────

const EMPTY_FLAGS: GrantFlags = {
  can_create_products: false, can_extend_categories: false, can_use_custom_specs: false,
  can_manage_brands: false, can_export_products: false, requires_moderation: false,
}

const FLAG_META: Record<keyof GrantFlags, { label: string; desc: string; danger?: boolean }> = {
  can_create_products:   { label: "Create Products", desc: "Author new canonical products and list them" },
  can_extend_categories: { label: "Extend Categories", desc: "Add subcategories under platform categories" },
  can_use_custom_specs:  { label: "Custom Spec Fields", desc: "Define custom spec fields beyond schema defaults" },
  can_manage_brands:     { label: "Manage Brands", desc: "Add or edit brands within platform brand schema" },
  can_export_products:   { label: "Export Products", desc: "Export product data as CSV / JSON" },
  requires_moderation:   { label: "Require Moderation", desc: "New products stay pending until platform approval", danger: true },
}

const STATUS_STYLE: Record<string, string> = {
  active:    "bg-emerald-500/10 text-emerald-700 border-emerald-200",
  suspended: "bg-red-500/10 text-red-700 border-red-200",
  pending:   "bg-amber-500/10 text-amber-700 border-amber-200",
}

// ─── Main component ───────────────────────────────────────────────────────────

export function PimGovernanceSection() {
  const [storefronts,  setStorefronts]  = useState<StorefrontFullRow[]>([])
  const [loading,      setLoading]      = useState(true)
  const [search,       setSearch]       = useState("")
  const [selected,     setSelected]     = useState<StorefrontFullRow | null>(null)
  const [catalogState, setCatalogState] = useState<StorefrontCatalogState | null>(null)
  const [stateLoading, setStateLoading] = useState(false)
  const [flags,        setFlags]        = useState<GrantFlags>(EMPTY_FLAGS)
  const [saved,        setSaved]        = useState(false)
  const [pending,      startTransition] = useTransition()

  async function reload() {
    setLoading(true)
    try { setStorefronts(await fetchStorefrontsFull()) } finally { setLoading(false) }
  }

  useEffect(() => { reload() }, [])

  async function openStorefront(sf: StorefrontFullRow) {
    setSelected(sf)
    setFlags(sf.grant ?? EMPTY_FLAGS)
    setCatalogState(null)
    setStateLoading(true)
    try {
      const state = await fetchStorefrontCatalogState(sf.uuid)
      setCatalogState(state)
    } finally {
      setStateLoading(false)
    }
  }

  function saveGrant() {
    if (!selected) return
    startTransition(async () => {
      await setGlobalGrant(selected.uuid, flags, selected.store_name ?? undefined)
      setSaved(true); setTimeout(() => setSaved(false), 2500)
      await reload()
      setSelected(prev => prev ? { ...prev, grant: flags } : null)
    })
  }

  const filtered = storefronts.filter(s =>
    (s.store_name ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (s.business_name ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (s.slug ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (s.contact ?? "").toLowerCase().includes(search.toLowerCase())
  )

  const counts = {
    active:    storefronts.filter(s => s.status === "active").length,
    suspended: storefronts.filter(s => s.status === "suspended").length,
    pending:   storefronts.filter(s => s.status === "pending").length,
  }

  return (
    <div className="space-y-5">
      {/* Info banner */}
      <div className="flex items-start gap-3 rounded-lg border bg-violet-50/60 border-violet-200 p-3">
        <Info className="h-4 w-4 text-violet-500 mt-0.5 shrink-0" />
        <p className="text-xs text-violet-700">
          Governance shows each storefront&apos;s catalog strategy: whether they inherit the platform category tree,
          extend it with their own sub-categories, or maintain an entirely independent catalog.
          Use the permission panel to control what each storefront can do within the PIM.
        </p>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Active",    value: counts.active,    color: "emerald" },
          { label: "Suspended", value: counts.suspended, color: "red"     },
          { label: "Pending",   value: counts.pending,   color: "amber"   },
        ].map(({ label, value, color }) => (
          <Card key={label}>
            <CardContent className="pt-4 pb-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className={`text-2xl font-bold text-${color}-600`}>{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Storefront list */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-4">
          <div>
            <CardTitle className="text-base">Storefront Catalog States</CardTitle>
            <CardDescription className="mt-0.5">Click a storefront to view its catalog strategy and configure PIM permissions.</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search storefronts…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-56 h-8 text-sm pl-8"
              />
            </div>
            <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={reload} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center h-28 text-muted-foreground gap-2 text-sm">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center text-muted-foreground py-12 text-sm">No storefronts found.</div>
          ) : (
            <div className="divide-y">
              {filtered.map(sf => {
                const grantCount = sf.grant ? Object.values(sf.grant).filter(Boolean).length : 0
                const isSelected = selected?.uuid === sf.uuid
                return (
                  <button
                    key={sf.uuid}
                    onClick={() => openStorefront(sf)}
                    className={`w-full flex items-center gap-4 px-5 py-3.5 text-left transition-colors hover:bg-slate-50 ${
                      isSelected ? "bg-violet-50/70 border-l-2 border-violet-500" : ""
                    }`}
                  >
                    {/* Avatar */}
                    <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-500 flex items-center justify-center shrink-0 shadow-sm">
                      {sf.thumbnail_url ? (
                        <img src={sf.thumbnail_url} alt="" className="h-9 w-9 rounded-xl object-cover" onError={e => { (e.target as HTMLImageElement).style.display = "none" }} />
                      ) : (
                        <Store className="h-4 w-4 text-white" />
                      )}
                    </div>

                    {/* Identity */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-slate-800 truncate">
                          {sf.store_name ?? sf.business_name ?? "—"}
                        </span>
                        <Badge className={`text-[10px] border ${STATUS_STYLE[sf.status]}`} variant="outline">
                          {sf.status}
                        </Badge>
                        <Badge variant="outline" className="text-[10px] capitalize">{sf.membership_type ?? "starter"}</Badge>
                      </div>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="text-xs text-muted-foreground font-mono">/{sf.slug ?? "—"}</span>
                        {sf.admin && (
                          <span className="text-xs text-muted-foreground">
                            Admin: {sf.admin.name ?? sf.admin.login_name}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Catalog mode chip */}
                    <div className="shrink-0 hidden sm:flex flex-col items-end gap-1">
                      {sf.grant ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                          <Globe className="h-3 w-3" /> Inherits Platform
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">
                          <Package className="h-3 w-3" /> No Global Grant
                        </span>
                      )}
                      <span className="text-[10px] text-muted-foreground">{grantCount}/6 permissions</span>
                    </div>

                    <ChevronRight className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform ${isSelected ? "rotate-90" : ""}`} />
                  </button>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Catalog state + permissions dialog */}
      {selected && (
        <Dialog open={!!selected} onOpenChange={o => { if (!o) setSelected(null) }}>
          <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2.5">
                <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-500 flex items-center justify-center">
                  <Store className="h-4 w-4 text-white" />
                </div>
                {selected.store_name ?? selected.business_name}
                <Badge className={`text-[10px] border ml-1 ${STATUS_STYLE[selected.status]}`} variant="outline">
                  {selected.status}
                </Badge>
              </DialogTitle>
            </DialogHeader>

            {/* ── Catalog State ── */}
            <div className="space-y-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest">Catalog Strategy</p>
              {stateLoading ? (
                <div className="flex items-center justify-center h-16 text-muted-foreground gap-2 text-sm">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading catalog state…
                </div>
              ) : catalogState ? (
                <div className="grid grid-cols-2 gap-3">
                  {/* Inherited */}
                  <div className="rounded-xl border bg-indigo-50/50 border-indigo-100 p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Globe className="h-4 w-4 text-indigo-500" />
                      <span className="text-xs font-semibold text-indigo-700">Platform Catalog</span>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Total platform cats</span>
                        <span className="font-semibold text-indigo-700">{catalogState.platform_total}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Accessible via grants</span>
                        <span className="font-semibold text-indigo-700">{catalogState.inherited_count}</span>
                      </div>
                      <div className="h-1.5 bg-indigo-100 rounded-full overflow-hidden mt-2">
                        <div
                          className="h-full bg-indigo-500 rounded-full transition-all"
                          style={{ width: catalogState.platform_total > 0 ? `${Math.min(100, (catalogState.inherited_count / catalogState.platform_total) * 100)}%` : "0%" }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Own catalog */}
                  <div className="rounded-xl border bg-violet-50/50 border-violet-100 p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <GitFork className="h-4 w-4 text-violet-500" />
                      <span className="text-xs font-semibold text-violet-700">Own / Extended Catalog</span>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Own root categories</span>
                        <span className="font-semibold text-violet-700">{catalogState.own_root}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Platform extensions</span>
                        <span className="font-semibold text-violet-700">{catalogState.own_extended}</span>
                      </div>
                      <div className="flex justify-between text-xs border-t pt-1.5 mt-1.5">
                        <span className="text-muted-foreground font-medium">Total own</span>
                        <span className="font-bold text-violet-800">{catalogState.own_total}</span>
                      </div>
                    </div>
                  </div>

                  {/* Own categories list */}
                  {catalogState.categories_own.length > 0 && (
                    <div className="col-span-2 rounded-xl border bg-slate-50/70 p-3 max-h-36 overflow-y-auto">
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-2">Own categories</p>
                      <div className="flex flex-wrap gap-1.5">
                        {catalogState.categories_own.map(c => (
                          <span key={c.uuid} className="inline-flex items-center gap-1 text-xs bg-white border border-slate-200 rounded-full px-2.5 py-0.5 text-slate-700 shadow-sm">
                            {c.cat_name ?? "—"}
                            {c.spec_field_count > 0 && (
                              <span className="text-[9px] text-violet-500 font-semibold">{c.spec_field_count}f</span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}

              {/* ── PIM Permissions ── */}
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest pt-2">PIM Permissions</p>
              <div className="rounded-xl border divide-y bg-white">
                {(Object.keys(FLAG_META) as Array<keyof GrantFlags>).map(flag => (
                  <div key={flag} className="flex items-center justify-between px-4 py-3">
                    <div className="flex-1 min-w-0 pr-4">
                      <p className={`text-sm font-medium ${FLAG_META[flag].danger ? "text-red-700" : "text-slate-700"}`}>
                        {FLAG_META[flag].label}
                      </p>
                      <p className="text-xs text-muted-foreground">{FLAG_META[flag].desc}</p>
                    </div>
                    <Switch
                      checked={flags[flag]}
                      onCheckedChange={v => setFlags(prev => ({ ...prev, [flag]: v }))}
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  {saved && (
                    <span className="flex items-center gap-1 text-xs text-emerald-600 font-medium">
                      <Check className="h-3.5 w-3.5" /> Saved
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {Object.values(flags).filter(Boolean).length} of 6 enabled
                  </span>
                  <Button
                    onClick={saveGrant}
                    disabled={pending}
                    className="bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white border-0"
                  >
                    {pending ? <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Saving…</> : "Save Permissions"}
                  </Button>
                </div>
              </div>
            </div>

            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Close</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
