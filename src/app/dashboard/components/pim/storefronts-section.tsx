"use client"

import { useState } from "react"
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
import { Store, Settings2, PauseCircle, PlayCircle, Plus, ShieldCheck, ShoppingCart, Package } from "lucide-react"

type StorefrontStatus = "active" | "suspended" | "pending"

interface FeatureFlags {
  can_manage_categories: boolean
  can_manage_brands: boolean
  can_manage_catalogue: boolean
  can_override_specs: boolean
  can_export_products: boolean
  can_use_custom_fields: boolean
}

interface Storefront {
  id: string
  name: string
  slug: string
  owner_email: string
  status: StorefrontStatus
  plan: string
  currency: string
  products_count: number
  orders_count: number
  created_at: string
  feature_flags: FeatureFlags
}

const INITIAL_DATA: Storefront[] = [
  {
    id: "sf-001", name: "Tech Bazaar", slug: "tech-bazaar", owner_email: "admin@techbazaar.mn",
    status: "active", plan: "Pro", currency: "MNT", products_count: 342, orders_count: 1204, created_at: "2024-11-01",
    feature_flags: { can_manage_categories: false, can_manage_brands: true, can_manage_catalogue: true, can_override_specs: false, can_export_products: true, can_use_custom_fields: false },
  },
  {
    id: "sf-002", name: "Home & Living", slug: "home-living", owner_email: "ops@homeliving.mn",
    status: "active", plan: "Starter", currency: "MNT", products_count: 89, orders_count: 345, created_at: "2025-01-15",
    feature_flags: { can_manage_categories: false, can_manage_brands: false, can_manage_catalogue: true, can_override_specs: false, can_export_products: false, can_use_custom_fields: false },
  },
  {
    id: "sf-003", name: "Fashion Forward", slug: "fashion-forward", owner_email: "hello@fashionforward.mn",
    status: "suspended", plan: "Pro", currency: "USD", products_count: 512, orders_count: 2100, created_at: "2024-08-20",
    feature_flags: { can_manage_categories: false, can_manage_brands: true, can_manage_catalogue: true, can_override_specs: true, can_export_products: true, can_use_custom_fields: true },
  },
  {
    id: "sf-004", name: "Gadget World", slug: "gadget-world", owner_email: "contact@gadgetworld.mn",
    status: "pending", plan: "Starter", currency: "MNT", products_count: 0, orders_count: 0, created_at: "2025-05-18",
    feature_flags: { can_manage_categories: false, can_manage_brands: false, can_manage_catalogue: false, can_override_specs: false, can_export_products: false, can_use_custom_fields: false },
  },
]

const STATUS_STYLE: Record<StorefrontStatus, string> = {
  active: "bg-emerald-500/10 text-emerald-700 border-emerald-200",
  suspended: "bg-red-500/10 text-red-700 border-red-200",
  pending: "bg-amber-500/10 text-amber-700 border-amber-200",
}

const FLAG_META: Record<keyof FeatureFlags, { label: string; desc: string }> = {
  can_manage_categories: { label: "Manage Categories", desc: "Create subcategories under platform categories" },
  can_manage_brands: { label: "Manage Brands", desc: "Add/edit brands within platform brand schema" },
  can_manage_catalogue: { label: "Manage Catalogue", desc: "Build and manage their own catalogue tree" },
  can_override_specs: { label: "Override Spec Schemas", desc: "Define custom spec fields beyond schema defaults" },
  can_export_products: { label: "Export Products", desc: "Export product data as CSV/JSON" },
  can_use_custom_fields: { label: "Custom Fields", desc: "Add arbitrary custom metadata fields to products" },
}

export function StorefrontsSection() {
  const [storefronts, setStorefronts] = useState<Storefront[]>(INITIAL_DATA)
  const [configuring, setConfiguring] = useState<Storefront | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [newName, setNewName] = useState("")
  const [newSlug, setNewSlug] = useState("")
  const [newEmail, setNewEmail] = useState("")

  const filtered = storefronts.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.slug.toLowerCase().includes(search.toLowerCase()) ||
    s.owner_email.toLowerCase().includes(search.toLowerCase())
  )

  const toggleStatus = (id: string) => {
    setStorefronts(prev => prev.map(s =>
      s.id === id ? { ...s, status: s.status === "active" ? "suspended" : "active" } : s
    ))
    setConfiguring(prev => prev?.id === id ? { ...prev, status: prev.status === "active" ? "suspended" : "active" } : prev)
  }

  const toggleFlag = (storeId: string, flag: keyof FeatureFlags) => {
    setStorefronts(prev => prev.map(s =>
      s.id === storeId ? { ...s, feature_flags: { ...s.feature_flags, [flag]: !s.feature_flags[flag] } } : s
    ))
    setConfiguring(prev => prev?.id === storeId
      ? { ...prev, feature_flags: { ...prev.feature_flags, [flag]: !prev.feature_flags[flag] } }
      : prev
    )
  }

  const handleCreate = () => {
    if (!newName || !newSlug || !newEmail) return
    const newStore: Storefront = {
      id: `sf-${Date.now()}`, name: newName, slug: newSlug, owner_email: newEmail,
      status: "pending", plan: "Starter", currency: "MNT", products_count: 0, orders_count: 0,
      created_at: new Date().toISOString().slice(0, 10),
      feature_flags: { can_manage_categories: false, can_manage_brands: false, can_manage_catalogue: false, can_override_specs: false, can_export_products: false, can_use_custom_fields: false },
    }
    setStorefronts(prev => [...prev, newStore])
    setCreateOpen(false)
    setNewName(""); setNewSlug(""); setNewEmail("")
  }

  const counts = {
    active: storefronts.filter(s => s.status === "active").length,
    suspended: storefronts.filter(s => s.status === "suspended").length,
    pending: storefronts.filter(s => s.status === "pending").length,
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
            <CardDescription className="mt-0.5">Manage tenant storefronts, their status and PIM permissions.</CardDescription>
          </div>
          <div className="flex items-center gap-3">
            <Input placeholder="Search…" value={search} onChange={e => setSearch(e.target.value)} className="w-48 h-8 text-sm" />
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4 mr-1" /> New Storefront
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Storefront</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-center"><Package className="h-3.5 w-3.5 inline" /></TableHead>
                <TableHead className="text-center"><ShoppingCart className="h-3.5 w-3.5 inline" /></TableHead>
                <TableHead className="text-center">PIM Flags</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground h-20">No storefronts found.</TableCell></TableRow>
              )}
              {filtered.map(store => {
                const flagCount = Object.values(store.feature_flags).filter(Boolean).length
                const totalFlags = Object.keys(store.feature_flags).length
                return (
                  <TableRow key={store.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium text-sm">{store.name}</p>
                        <p className="text-xs text-muted-foreground font-mono">/{store.slug}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{store.owner_email}</TableCell>
                    <TableCell><Badge variant="outline" className="text-xs">{store.plan}</Badge></TableCell>
                    <TableCell>
                      <Badge className={`text-xs border ${STATUS_STYLE[store.status]}`} variant="outline">
                        {store.status.charAt(0).toUpperCase() + store.status.slice(1)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center text-sm">{store.products_count.toLocaleString()}</TableCell>
                    <TableCell className="text-center text-sm">{store.orders_count.toLocaleString()}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={flagCount > 0 ? "secondary" : "outline"} className="text-xs">{flagCount}/{totalFlags}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setConfiguring(store)}>
                          <Settings2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleStatus(store.id)} disabled={store.status === "pending"} title={store.status === "active" ? "Suspend" : "Activate"}>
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

      {/* Configure Dialog */}
      {configuring && (
        <Dialog open={!!configuring} onOpenChange={o => { if (!o) setConfiguring(null) }}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Store className="h-4 w-4" />
                {configuring.name}
                <Badge className={`text-xs ml-1 border ${STATUS_STYLE[configuring.status]}`} variant="outline">
                  {configuring.status}
                </Badge>
              </DialogTitle>
            </DialogHeader>
            <Tabs defaultValue="general">
              <TabsList className="grid grid-cols-4 w-full">
                <TabsTrigger value="general">General</TabsTrigger>
                <TabsTrigger value="commerce">Commerce</TabsTrigger>
                <TabsTrigger value="pim">PIM Flags</TabsTrigger>
                <TabsTrigger value="danger">Danger</TabsTrigger>
              </TabsList>

              <TabsContent value="general" className="space-y-4 pt-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1"><Label className="text-xs text-muted-foreground">Name</Label><Input defaultValue={configuring.name} /></div>
                  <div className="space-y-1"><Label className="text-xs text-muted-foreground">Slug</Label><Input defaultValue={configuring.slug} className="font-mono" /></div>
                  <div className="space-y-1"><Label className="text-xs text-muted-foreground">Owner Email</Label><Input defaultValue={configuring.owner_email} /></div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Plan</Label>
                    <Select defaultValue={configuring.plan}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Starter">Starter</SelectItem>
                        <SelectItem value="Pro">Pro</SelectItem>
                        <SelectItem value="Enterprise">Enterprise</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="commerce" className="space-y-4 pt-4">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Default Currency</Label>
                  <Select defaultValue={configuring.currency}>
                    <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MNT">MNT — Mongolian Tögrög</SelectItem>
                      <SelectItem value="USD">USD — US Dollar</SelectItem>
                      <SelectItem value="EUR">EUR — Euro</SelectItem>
                      <SelectItem value="CNY">CNY — Chinese Yuan</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Payment Methods</Label>
                  {["QPay", "SocialPay", "Golomt Pay", "Card (Visa/MC)", "Cash on Delivery"].map(pm => (
                    <div key={pm} className="flex items-center gap-2">
                      <input type="checkbox" id={`pm-${pm}`} defaultChecked className="rounded" />
                      <label htmlFor={`pm-${pm}`} className="text-sm">{pm}</label>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Shipping Zones</Label>
                  {["Ulaanbaatar City", "Domestic (MN)", "International"].map(zone => (
                    <div key={zone} className="flex items-center gap-2">
                      <input type="checkbox" id={`sz-${zone}`} defaultChecked className="rounded" />
                      <label htmlFor={`sz-${zone}`} className="text-sm">{zone}</label>
                    </div>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="pim" className="pt-4 space-y-1">
                <p className="text-xs text-muted-foreground mb-3">Control what this storefront can manage in their PIM portal.</p>
                {(Object.keys(configuring.feature_flags) as Array<keyof FeatureFlags>).map(flag => (
                  <div key={flag} className="flex items-center justify-between py-2.5 border-b last:border-0">
                    <div>
                      <p className="text-sm font-medium">{FLAG_META[flag].label}</p>
                      <p className="text-xs text-muted-foreground">{FLAG_META[flag].desc}</p>
                    </div>
                    <Switch checked={configuring.feature_flags[flag]} onCheckedChange={() => toggleFlag(configuring.id, flag)} />
                  </div>
                ))}
              </TabsContent>

              <TabsContent value="danger" className="pt-4">
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 space-y-4">
                  <p className="text-sm font-semibold text-red-800">Danger Zone</p>
                  {[
                    { label: "Suspend Storefront", desc: "Immediately block all storefront activity", action: () => { toggleStatus(configuring.id); setConfiguring(null) }, btnLabel: configuring.status === "active" ? "Suspend" : "Re-activate", disabled: configuring.status === "pending" },
                    { label: "Delete Storefront", desc: "Permanently remove all data — irreversible", action: () => {}, btnLabel: "Delete", disabled: true },
                  ].map(({ label, desc, action, btnLabel, disabled }) => (
                    <div key={label} className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-red-700 font-medium">{label}</p>
                        <p className="text-xs text-red-500">{desc}</p>
                      </div>
                      <Button variant="destructive" size="sm" onClick={action} disabled={disabled}>{btnLabel}</Button>
                    </div>
                  ))}
                </div>
              </TabsContent>
            </Tabs>
            <DialogFooter>
              <DialogClose asChild><Button variant="outline">Close</Button></DialogClose>
              <Button onClick={() => setConfiguring(null)}>Save Changes</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>New Storefront</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label className="text-xs text-muted-foreground">Storefront Name *</Label>
              <Input placeholder="e.g. My Store" value={newName} onChange={e => { setNewName(e.target.value); setNewSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")) }} /></div>
            <div className="space-y-1"><Label className="text-xs text-muted-foreground">Slug *</Label><Input placeholder="my-store" className="font-mono" value={newSlug} onChange={e => setNewSlug(e.target.value)} /></div>
            <div className="space-y-1"><Label className="text-xs text-muted-foreground">Owner Email *</Label><Input placeholder="owner@store.mn" type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} /></div>
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
            <Button onClick={handleCreate} disabled={!newName || !newSlug || !newEmail}>Create Storefront</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
