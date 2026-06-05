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
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Store, Settings2, PauseCircle, PlayCircle, ShieldCheck, ShoppingCart, Package, Users, Loader2, Plus, Pencil, Trash2, Search, UserCircle } from "lucide-react"
import {
  fetchStorefronts, setStorefrontStatus, setGlobalGrant,
  createStorefront, updateStorefront, deleteStorefront, searchProfiles,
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

type ProfileResult = { uuid: string; name: string | null; surname: string | null; login_name: string; phone_number: string | null; account_type: string | null }

export function StorefrontsSection() {
  const [storefronts, setStorefronts] = useState<StorefrontRow[]>([])
  const [loading, setLoading] = useState(true)
  const [configuring, setConfiguring] = useState<StorefrontRow | null>(null)
  const [flags, setFlags] = useState<GrantFlags>(EMPTY_FLAGS)
  const [search, setSearch] = useState("")
  const [pending, startTransition] = useTransition()
  const [saved, setSaved] = useState(false)

  // ── Create dialog state ──
  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState({ store_name: "", business_name: "", slug: "", contact: "", membership_type: "starter" })
  const [adminQuery, setAdminQuery] = useState("")
  const [adminResults, setAdminResults] = useState<ProfileResult[]>([])
  const [selectedAdmin, setSelectedAdmin] = useState<ProfileResult | null>(null)
  const [adminSearching, setAdminSearching] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  // ── Edit dialog state ──
  const [editForm, setEditForm] = useState({ store_name: "", business_name: "", slug: "", contact: "", membership_type: "starter", thumbnail_url: "" })
  const [deleteConfirm, setDeleteConfirm] = useState(false)

  async function reload() {
    setLoading(true)
    try { setStorefronts(await fetchStorefronts()) } finally { setLoading(false) }
  }
  useEffect(() => { reload() }, [])

  useEffect(() => {
    if (configuring) {
      setFlags(configuring.grant ?? EMPTY_FLAGS)
      setEditForm({
        store_name: configuring.store_name ?? "",
        business_name: configuring.business_name ?? "",
        slug: configuring.slug ?? "",
        contact: configuring.contact ?? "",
        membership_type: configuring.membership_type ?? "starter",
        thumbnail_url: configuring.thumbnail_url ?? "",
      })
      setDeleteConfirm(false)
    }
  }, [configuring])

  async function handleAdminSearch(q: string) {
    setAdminQuery(q)
    if (q.trim().length < 2) { setAdminResults([]); return }
    setAdminSearching(true)
    try { setAdminResults((await searchProfiles(q.trim())) as ProfileResult[]) } finally { setAdminSearching(false) }
  }

  function handleCreate() {
    setCreateError(null)
    if (!createForm.store_name.trim()) { setCreateError("Store name is required."); return }
    if (!createForm.slug.trim()) { setCreateError("Slug is required."); return }
    startTransition(async () => {
      try {
        const fd = new FormData()
        Object.entries(createForm).forEach(([k, v]) => fd.append(k, v))
        if (selectedAdmin) fd.append("admin_user_uuid", selectedAdmin.uuid)
        await createStorefront(fd)
        await reload()
        setCreateOpen(false)
        setCreateForm({ store_name: "", business_name: "", slug: "", contact: "", membership_type: "starter" })
        setSelectedAdmin(null); setAdminQuery("")
      } catch (e) { setCreateError((e as Error).message) }
    })
  }

  function handleEdit() {
    if (!configuring) return
    startTransition(async () => {
      const fd = new FormData()
      fd.append("uuid", configuring.uuid)
      Object.entries(editForm).forEach(([k, v]) => fd.append(k, v))
      await updateStorefront(fd)
      await reload()
      setConfiguring(null)
    })
  }

  function handleDelete() {
    if (!configuring) return
    startTransition(async () => {
      await deleteStorefront(configuring.uuid, configuring.store_name ?? undefined)
      await reload()
      setConfiguring(null)
    })
  }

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
          <div className="flex items-center gap-2">
            <Input placeholder="Search name, slug, contact…" value={search} onChange={e => setSearch(e.target.value)} className="w-56 h-8 text-sm" />
            <Button size="sm" className="h-8 gap-1.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white border-0" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> New Storefront
            </Button>
          </div>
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
              <TabsList className="grid grid-cols-4 w-full">
                <TabsTrigger value="general">Overview</TabsTrigger>
                <TabsTrigger value="edit"><Pencil className="h-3 w-3 mr-1" />Edit</TabsTrigger>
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

              <TabsContent value="edit" className="pt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  {([
                    ["store_name",    "Store Name",      "text",  "e.g. Tech Bazaar"],
                    ["business_name", "Business Name",   "text",  "Registered legal name"],
                    ["slug",          "Slug",            "text",  "tech-bazaar"],
                    ["contact",       "Contact",         "text",  "email or phone"],
                    ["thumbnail_url", "Thumbnail URL",   "text",  "https://..."],
                  ] as [keyof typeof editForm, string, string, string][]).map(([field, label, type, placeholder]) => (
                    <div key={field} className="space-y-1.5">
                      <Label className="text-xs">{label}</Label>
                      <Input
                        type={type} value={editForm[field]}
                        onChange={e => setEditForm(p => ({ ...p, [field]: e.target.value }))}
                        placeholder={placeholder} className="h-8 text-sm"
                      />
                    </div>
                  ))}
                  <div className="space-y-1.5">
                    <Label className="text-xs">Membership Plan</Label>
                    <Select value={editForm.membership_type} onValueChange={v => setEditForm(p => ({ ...p, membership_type: v }))}>
                      <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="starter">Starter</SelectItem>
                        <SelectItem value="pro">Pro</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex justify-end pt-1">
                  <Button onClick={handleEdit} disabled={pending} className="bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white border-0">
                    {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save Changes"}
                  </Button>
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

              <TabsContent value="danger" className="pt-4 space-y-3">
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-3">
                  <p className="text-sm font-semibold text-amber-800">Status</p>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-amber-700 font-medium">{configuring.status === "active" ? "Suspend Storefront" : "Re-activate Storefront"}</p>
                      <p className="text-xs text-amber-500">Suspending blocks the storefront and hides its listings.</p>
                    </div>
                    <Button variant="outline" size="sm" disabled={pending} className="border-amber-300 text-amber-700 hover:bg-amber-100" onClick={() => toggleStatus(configuring)}>
                      {configuring.status === "active" ? "Suspend" : "Re-activate"}
                    </Button>
                  </div>
                </div>
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 space-y-3">
                  <p className="text-sm font-semibold text-red-800">Danger Zone</p>
                  {!deleteConfirm ? (
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-red-700 font-medium">Delete Storefront</p>
                        <p className="text-xs text-red-500">Permanently removes the storefront and deactivates all member records.</p>
                      </div>
                      <Button variant="destructive" size="sm" onClick={() => setDeleteConfirm(true)}>
                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-sm text-red-700 font-medium">Are you sure? This cannot be undone.</p>
                      <div className="flex gap-2">
                        <Button variant="destructive" size="sm" disabled={pending} onClick={handleDelete}>
                          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Yes, Delete"}
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setDeleteConfirm(false)}>Cancel</Button>
                      </div>
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>
            <DialogFooter>
              <DialogClose asChild><Button variant="outline">Close</Button></DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* ── Create Storefront Dialog ── */}
      <Dialog open={createOpen} onOpenChange={o => { if (!o) { setCreateOpen(false); setCreateError(null) } }}>
        <DialogContent className="max-w-xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-4 w-4" /> New Storefront
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {createError && (
              <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs p-3">{createError}</div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Store Name *</Label>
                <Input value={createForm.store_name} onChange={e => setCreateForm(p => ({ ...p, store_name: e.target.value }))} placeholder="e.g. Tech Bazaar" className="h-8 text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Business Name</Label>
                <Input value={createForm.business_name} onChange={e => setCreateForm(p => ({ ...p, business_name: e.target.value }))} placeholder="Registered legal name" className="h-8 text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Slug *</Label>
                <Input value={createForm.slug} onChange={e => setCreateForm(p => ({ ...p, slug: e.target.value }))} placeholder="tech-bazaar" className="h-8 text-sm font-mono" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Contact</Label>
                <Input value={createForm.contact} onChange={e => setCreateForm(p => ({ ...p, contact: e.target.value }))} placeholder="email or phone" className="h-8 text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Membership Plan</Label>
                <Select value={createForm.membership_type} onValueChange={v => setCreateForm(p => ({ ...p, membership_type: v }))}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="starter">Starter</SelectItem>
                    <SelectItem value="pro">Pro</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Admin picker */}
            <div className="space-y-2">
              <Label className="text-xs">Owner / Admin (optional)</Label>
              <p className="text-[11px] text-muted-foreground">
                Search for an existing user profile (auth.user → profiles). They will be registered as <code className="text-violet-600">owner</code> in storefront_members.
              </p>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={adminQuery}
                  onChange={e => handleAdminSearch(e.target.value)}
                  placeholder="Search by login, name, or phone…"
                  className="h-8 text-sm pl-8"
                />
                {adminSearching && <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 animate-spin text-muted-foreground" />}
              </div>

              {adminResults.length > 0 && !selectedAdmin && (
                <div className="rounded-lg border divide-y max-h-36 overflow-y-auto">
                  {adminResults.map(p => (
                    <button key={p.uuid} onClick={() => { setSelectedAdmin(p); setAdminQuery(p.login_name); setAdminResults([]) }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-50 transition-colors">
                      <UserCircle className="h-4 w-4 text-muted-foreground shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{p.name ? `${p.name} ${p.surname ?? ""}`.trim() : p.login_name}</p>
                        <p className="text-xs text-muted-foreground font-mono">{p.login_name} · {p.account_type}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {selectedAdmin && (
                <div className="flex items-center gap-2 rounded-lg bg-indigo-50 border border-indigo-200 px-3 py-2">
                  <UserCircle className="h-4 w-4 text-indigo-500" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-indigo-800">{selectedAdmin.name ?? selectedAdmin.login_name}</p>
                    <p className="text-xs text-indigo-500 font-mono">{selectedAdmin.login_name}</p>
                  </div>
                  <button className="text-xs text-muted-foreground hover:text-red-600" onClick={() => { setSelectedAdmin(null); setAdminQuery("") }}>remove</button>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
            <Button onClick={handleCreate} disabled={pending} className="bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white border-0">
              {pending ? <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Creating…</> : "Create Storefront"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
