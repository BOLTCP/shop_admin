"use client"

import { useEffect, useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { Store, Settings2, PauseCircle, PlayCircle, ShieldCheck, ShoppingCart, Package, Users, Loader2 } from "lucide-react"
import {
  fetchStorefronts, setStorefrontStatus, setGlobalGrant,
  type StorefrontRow, type GrantFlags,
} from "../../pim-actions"

const STATUS_STYLE: Record<string, string> = {
  active: "bg-emerald-500/10 text-emerald-700 border-emerald-200",
  suspended: "bg-red-500/10 text-red-700 border-red-200",
  pending: "bg-amber-500/10 text-amber-700 border-amber-200",
}

const FLAG_META: Record<keyof GrantFlags, { label: string; desc: string }> = {
  can_create_products:   { label: "Create Products", desc: "Author new canonical products & list them" },
  can_extend_categories: { label: "Extend Categories", desc: "Add subcategories under granted platform categories" },
  can_use_custom_specs:  { label: "Custom Spec Fields", desc: "Define custom spec fields beyond schema defaults" },
  can_manage_brands:     { label: "Manage Brands", desc: "Add/edit brands within platform brand schema" },
  can_export_products:   { label: "Export Products", desc: "Export product data as CSV/JSON" },
  requires_moderation:   { label: "Require Moderation", desc: "New products start as pending until platform approval" },
}
const EMPTY_FLAGS: GrantFlags = {
  can_create_products: false, can_extend_categories: false, can_use_custom_specs: false,
  can_manage_brands: false, can_export_products: false, requires_moderation: false,
}

export function StorefrontsSection() {
  const [storefronts, setStorefronts] = useState<StorefrontRow[]>([])
  const [loading, setLoading] = useState(true)
  const [configuring, setConfiguring] = useState<StorefrontRow | null>(null)
  const [flags, setFlags] = useState<GrantFlags>(EMPTY_FLAGS)
  const [search, setSearch] = useState("")
  const [pending, startTransition] = useTransition()
  const [saved, setSaved] = useState(false)

  async function reload() {
    setLoading(true)
    try { setStorefronts(await fetchStorefronts()) } finally { setLoading(false) }
  }
  useEffect(() => { reload() }, [])

  useEffect(() => {
    if (configuring) setFlags(configuring.grant ?? EMPTY_FLAGS)
  }, [configuring])

  const filtered = storefronts.filter(s =>
    (s.store_name ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (s.business_name ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (s.slug ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (s.contact ?? "").toLowerCase().includes(search.toLowerCase())
  )

  const counts = {
    active: storefronts.filter(s => s.status === "active").length,
    suspended: storefronts.filter(s => s.status === "suspended").length,
    pending: storefronts.filter(s => s.status === "pending").length,
  }

  const toggleStatus = (s: StorefrontRow) =>
    startTransition(async () => {
      await setStorefrontStatus(s.uuid, s.status === "active" ? "suspended" : "active", s.store_name ?? undefined)
      await reload()
      setConfiguring(null)
    })

  const saveGrant = () => {
    if (!configuring) return
    startTransition(async () => {
      await setGlobalGrant(configuring.uuid, flags, configuring.store_name ?? undefined)
      setSaved(true); setTimeout(() => setSaved(false), 2500)
      await reload()
    })
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Active Storefronts", value: counts.active, color: "emerald", Icon: Store },
          { label: "Suspended", value: counts.suspended, color: "red", Icon: PauseCircle },
          { label: "Pending Review", value: counts.pending, color: "amber", Icon: ShieldCheck },
        ].map(({ label, value, color, Icon }) => (
          <Card key={label}>
            <CardContent className="pt-4 pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className={`text-2xl font-bold text-${color}-600`}>{value}</p>
                </div>
                <div className={`h-9 w-9 rounded-lg bg-${color}-500/10 flex items-center justify-center`}>
                  <Icon className={`h-5 w-5 text-${color}-600`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-4">
          <div>
            <CardTitle>Storefronts</CardTitle>
            <CardDescription className="mt-0.5">Search tenants, view their activity, enable PIM inheritance & enforce status.</CardDescription>
          </div>
          <Input placeholder="Search name, slug, contact…" value={search} onChange={e => setSearch(e.target.value)} className="w-64 h-8 text-sm" />
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Storefront</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-center"><Package className="h-3.5 w-3.5 inline" /></TableHead>
                <TableHead className="text-center"><ShoppingCart className="h-3.5 w-3.5 inline" /></TableHead>
                <TableHead className="text-center"><Users className="h-3.5 w-3.5 inline" /></TableHead>
                <TableHead className="text-center">PIM</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && (
                <TableRow><TableCell colSpan={9} className="text-center h-24 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin inline mr-2" /> Loading…</TableCell></TableRow>
              )}
              {!loading && filtered.length === 0 && (
                <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground h-20">No storefronts found.</TableCell></TableRow>
              )}
              {!loading && filtered.map(store => {
                const flagCount = store.grant ? Object.values(store.grant).filter(Boolean).length : 0
                return (
                  <TableRow key={store.uuid}>
                    <TableCell>
                      <div>
                        <p className="font-medium text-sm">{store.store_name ?? store.business_name ?? "—"}</p>
                        <p className="text-xs text-muted-foreground font-mono">/{store.slug ?? "—"}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{store.contact ?? "—"}</TableCell>
                    <TableCell><Badge variant="outline" className="text-xs capitalize">{store.membership_type ?? "starter"}</Badge></TableCell>
                    <TableCell>
                      <Badge className={`text-xs border ${STATUS_STYLE[store.status]}`} variant="outline">
                        {store.status.charAt(0).toUpperCase() + store.status.slice(1)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center text-sm">{store.listings_count.toLocaleString()}</TableCell>
                    <TableCell className="text-center text-sm">{store.orders_count.toLocaleString()}</TableCell>
                    <TableCell className="text-center text-sm">{store.members_count}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={flagCount > 0 ? "secondary" : "outline"} className="text-xs">{flagCount}/6</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setConfiguring(store)} title="Configure">
                          <Settings2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleStatus(store)} disabled={pending} title={store.status === "active" ? "Suspend" : "Activate"}>
                          {store.status === "active"
                            ? <PauseCircle className="h-3.5 w-3.5 text-red-500" />
                            : <PlayCircle className="h-3.5 w-3.5 text-emerald-500" />}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {configuring && (
        <Dialog open={!!configuring} onOpenChange={o => { if (!o) setConfiguring(null) }}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Store className="h-4 w-4" />
                {configuring.store_name ?? configuring.business_name}
                <Badge className={`text-xs ml-1 border ${STATUS_STYLE[configuring.status]}`} variant="outline">{configuring.status}</Badge>
              </DialogTitle>
            </DialogHeader>
            <Tabs defaultValue="general">
              <TabsList className="grid grid-cols-3 w-full">
                <TabsTrigger value="general">Overview</TabsTrigger>
                <TabsTrigger value="pim">PIM Inheritance</TabsTrigger>
                <TabsTrigger value="danger">Governance</TabsTrigger>
              </TabsList>

              <TabsContent value="general" className="space-y-3 pt-4">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  {[
                    ["Store name", configuring.store_name],
                    ["Business name", configuring.business_name],
                    ["Slug", configuring.slug],
                    ["Contact", configuring.contact],
                    ["Plan", configuring.membership_type],
                    ["Joined", new Date(configuring.created_at).toLocaleDateString()],
                  ].map(([k, v]) => (
                    <div key={k as string} className="bg-slate-50 rounded-lg p-3">
                      <p className="text-xs text-muted-foreground">{k}</p>
                      <p className="font-medium text-slate-700">{(v as string) ?? "—"}</p>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    ["Listings", configuring.listings_count],
                    ["Orders", configuring.orders_count],
                    ["Members", configuring.members_count],
                  ].map(([k, v]) => (
                    <div key={k as string} className="rounded-lg border p-3 text-center">
                      <p className="text-2xl font-bold text-indigo-600">{v as number}</p>
                      <p className="text-xs text-muted-foreground">{k as string}</p>
                    </div>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="pim" className="pt-4 space-y-1">
                <p className="text-xs text-muted-foreground mb-3">
                  Enable platform-wide PIM inheritance for this storefront. For category-scoped grants, use the PIM Governance tab.
                </p>
                {(Object.keys(FLAG_META) as Array<keyof GrantFlags>).map(flag => (
                  <div key={flag} className="flex items-center justify-between py-2.5 border-b last:border-0">
                    <div>
                      <p className="text-sm font-medium">{FLAG_META[flag].label}</p>
                      <p className="text-xs text-muted-foreground">{FLAG_META[flag].desc}</p>
                    </div>
                    <Switch checked={flags[flag]} onCheckedChange={v => setFlags(prev => ({ ...prev, [flag]: v }))} />
                  </div>
                ))}
                <div className="flex justify-end items-center gap-3 pt-3">
                  {saved && <span className="text-xs text-emerald-600 font-medium">Saved ✓</span>}
                  <Button onClick={saveGrant} disabled={pending}>{pending ? "Saving…" : "Save Inheritance"}</Button>
                </div>
              </TabsContent>

              <TabsContent value="danger" className="pt-4">
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 space-y-4">
                  <p className="text-sm font-semibold text-red-800">Governance Actions</p>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-red-700 font-medium">{configuring.status === "active" ? "Suspend Storefront" : "Re-activate Storefront"}</p>
                      <p className="text-xs text-red-500">Suspending blocks the storefront and hides its listings.</p>
                    </div>
                    <Button variant="destructive" size="sm" disabled={pending} onClick={() => toggleStatus(configuring)}>
                      {configuring.status === "active" ? "Suspend" : "Re-activate"}
                    </Button>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
            <DialogFooter>
              <DialogClose asChild><Button variant="outline">Close</Button></DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
