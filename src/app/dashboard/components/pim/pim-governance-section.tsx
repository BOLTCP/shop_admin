"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog"
import { Check, X, Globe, Lock, Unlock, FileCode, Tag, Building2, ChevronRight, Info } from "lucide-react"

// ─── Spec Schemas ─────────────────────────────────────────────────────────────
interface CatSchema {
  uuid: string
  cat_name: string
  level: number
  path_string: string
  field_count: number
  inherited_count: number
  tenant_override: boolean
}

const MOCK_SCHEMAS: CatSchema[] = [
  { uuid: "c1", cat_name: "Electronics", level: 0, path_string: "Electronics", field_count: 4, inherited_count: 0, tenant_override: false },
  { uuid: "c2", cat_name: "Smartphones", level: 1, path_string: "Electronics > Smartphones", field_count: 8, inherited_count: 4, tenant_override: true },
  { uuid: "c3", cat_name: "Laptops", level: 1, path_string: "Electronics > Laptops", field_count: 10, inherited_count: 4, tenant_override: false },
  { uuid: "c4", cat_name: "Home Appliances", level: 0, path_string: "Home Appliances", field_count: 3, inherited_count: 0, tenant_override: false },
  { uuid: "c5", cat_name: "Refrigerators", level: 1, path_string: "Home Appliances > Refrigerators", field_count: 6, inherited_count: 3, tenant_override: true },
  { uuid: "c6", cat_name: "Clothing", level: 0, path_string: "Clothing", field_count: 5, inherited_count: 0, tenant_override: false },
  { uuid: "c7", cat_name: "Men's Wear", level: 1, path_string: "Clothing > Men's Wear", field_count: 7, inherited_count: 5, tenant_override: false },
]

// ─── Category Ownership ───────────────────────────────────────────────────────
interface CatOwnership {
  uuid: string
  cat_name: string
  level: number
  is_global: boolean
  tenant_can_add_sub: boolean
  tenant_spec_override: boolean
  assigned_tenants: number
}

const MOCK_OWNERSHIP: CatOwnership[] = [
  { uuid: "c1", cat_name: "Electronics", level: 0, is_global: true, tenant_can_add_sub: false, tenant_spec_override: false, assigned_tenants: 3 },
  { uuid: "c2", cat_name: "Smartphones", level: 1, is_global: true, tenant_can_add_sub: true, tenant_spec_override: true, assigned_tenants: 2 },
  { uuid: "c3", cat_name: "Laptops", level: 1, is_global: true, tenant_can_add_sub: false, tenant_spec_override: false, assigned_tenants: 2 },
  { uuid: "c4", cat_name: "Home Appliances", level: 0, is_global: true, tenant_can_add_sub: false, tenant_spec_override: false, assigned_tenants: 1 },
  { uuid: "c5", cat_name: "Refrigerators", level: 1, is_global: true, tenant_can_add_sub: true, tenant_spec_override: true, assigned_tenants: 1 },
  { uuid: "c6", cat_name: "Clothing", level: 0, is_global: true, tenant_can_add_sub: false, tenant_spec_override: false, assigned_tenants: 1 },
]

// ─── Brand Claims ─────────────────────────────────────────────────────────────
interface BrandClaim {
  id: string
  tenant_name: string
  brand_name: string
  reason: string
  submitted_at: string
  status: "pending" | "approved" | "rejected"
}

const MOCK_CLAIMS: BrandClaim[] = [
  { id: "bc-001", tenant_name: "Tech Bazaar", brand_name: "Samsung", reason: "Official Samsung distributor in Mongolia since 2018", submitted_at: "2025-05-20", status: "pending" },
  { id: "bc-002", tenant_name: "Fashion Forward", brand_name: "Nike", reason: "Authorised Nike reseller — certificate attached", submitted_at: "2025-05-19", status: "pending" },
  { id: "bc-003", tenant_name: "Home & Living", brand_name: "LG", reason: "LG Home partnership agreement", submitted_at: "2025-05-15", status: "approved" },
  { id: "bc-004", tenant_name: "Gadget World", brand_name: "Apple", reason: "Reselling Apple products", submitted_at: "2025-05-10", status: "rejected" },
]

export function PimGovernanceSection() {
  const [schemas, setSchemas] = useState<CatSchema[]>(MOCK_SCHEMAS)
  const [ownership, setOwnership] = useState<CatOwnership[]>(MOCK_OWNERSHIP)
  const [claims, setClaims] = useState<BrandClaim[]>(MOCK_CLAIMS)
  const [schemaDetailCat, setSchemaDetailCat] = useState<CatSchema | null>(null)

  const toggleOverride = (uuid: string) => setSchemas(prev => prev.map(s => s.uuid === uuid ? { ...s, tenant_override: !s.tenant_override } : s))
  const toggleOwnershipField = (uuid: string, field: keyof Pick<CatOwnership, "tenant_can_add_sub" | "tenant_spec_override">) =>
    setOwnership(prev => prev.map(o => o.uuid === uuid ? { ...o, [field]: !o[field] } : o))

  const approveClaim = (id: string) => setClaims(prev => prev.map(c => c.id === id ? { ...c, status: "approved" } : c))
  const rejectClaim = (id: string) => setClaims(prev => prev.map(c => c.id === id ? { ...c, status: "rejected" } : c))

  const pendingCount = claims.filter(c => c.status === "pending").length

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-lg border bg-blue-50/50 border-blue-200 p-3">
        <Info className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
        <p className="text-xs text-blue-700">
          PIM Governance defines the rules tenants inherit. Spec schemas flow down the category hierarchy — child categories inherit parent fields. Tenants fill within your schema boundaries.
        </p>
      </div>

      <Tabs defaultValue="specs">
        <TabsList>
          <TabsTrigger value="specs" className="flex items-center gap-1.5">
            <FileCode className="h-3.5 w-3.5" /> Spec Schemas
          </TabsTrigger>
          <TabsTrigger value="ownership" className="flex items-center gap-1.5">
            <Globe className="h-3.5 w-3.5" /> Category Ownership
          </TabsTrigger>
          <TabsTrigger value="claims" className="flex items-center gap-1.5">
            <Tag className="h-3.5 w-3.5" /> Brand Claims
            {pendingCount > 0 && <Badge className="ml-1 h-4 text-[10px] px-1 bg-amber-500 text-white">{pendingCount}</Badge>}
          </TabsTrigger>
        </TabsList>

        {/* Spec Schemas Tab */}
        <TabsContent value="specs" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Category Spec Schemas</CardTitle>
              <CardDescription>Global spec schemas inherited by all tenants. Tenants fill within these boundaries.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead>Level</TableHead>
                    <TableHead className="text-center">Own Fields</TableHead>
                    <TableHead className="text-center">Inherited</TableHead>
                    <TableHead className="text-center">Tenant Override</TableHead>
                    <TableHead className="text-right">Schema</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {schemas.map(s => (
                    <TableRow key={s.uuid}>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <div style={{ width: s.level * 16 }} />
                          {s.level > 0 && <ChevronRight className="h-3 w-3 text-muted-foreground" />}
                          <span className="text-sm font-medium">{s.cat_name}</span>
                        </div>
                        <p className="text-xs text-muted-foreground ml-1">{s.path_string}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">{s.level === 0 ? "Root" : `L${s.level}`}</Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary" className="text-xs">{s.field_count}</Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        {s.inherited_count > 0
                          ? <Badge variant="outline" className="text-xs text-muted-foreground">{s.inherited_count}</Badge>
                          : <span className="text-xs text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell className="text-center">
                        <Switch checked={s.tenant_override} onCheckedChange={() => toggleOverride(s.uuid)} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setSchemaDetailCat(s)}>
                          View Schema
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Category Ownership Tab */}
        <TabsContent value="ownership" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Category Ownership</CardTitle>
              <CardDescription>Define which categories are platform-global vs tenant-customisable.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-center">Ownership</TableHead>
                    <TableHead className="text-center">Tenants Can Add Sub</TableHead>
                    <TableHead className="text-center">Tenants Can Override Specs</TableHead>
                    <TableHead className="text-center">Assigned Tenants</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ownership.map(o => (
                    <TableRow key={o.uuid}>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <div style={{ width: o.level * 16 }} />
                          {o.level > 0 && <ChevronRight className="h-3 w-3 text-muted-foreground" />}
                          <span className="text-sm font-medium">{o.cat_name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-1">
                          {o.is_global
                            ? <><Lock className="h-3.5 w-3.5 text-blue-500" /><span className="text-xs text-blue-600 font-medium">Platform</span></>
                            : <><Unlock className="h-3.5 w-3.5 text-muted-foreground" /><span className="text-xs text-muted-foreground">Tenant</span></>
                          }
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <Switch checked={o.tenant_can_add_sub} onCheckedChange={() => toggleOwnershipField(o.uuid, "tenant_can_add_sub")} />
                      </TableCell>
                      <TableCell className="text-center">
                        <Switch checked={o.tenant_spec_override} onCheckedChange={() => toggleOwnershipField(o.uuid, "tenant_spec_override")} />
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary" className="text-xs">{o.assigned_tenants}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Brand Claims Tab */}
        <TabsContent value="claims" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Brand Claim Requests</CardTitle>
              <CardDescription>Tenants request to "own" a brand. You approve or reject the claim.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Storefront</TableHead>
                    <TableHead>Brand</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {claims.map(claim => (
                    <TableRow key={claim.id}>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-sm font-medium">{claim.tenant_name}</span>
                        </div>
                      </TableCell>
                      <TableCell><Badge variant="outline" className="text-xs font-medium">{claim.brand_name}</Badge></TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-48 truncate">{claim.reason}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{claim.submitted_at}</TableCell>
                      <TableCell>
                        {claim.status === "pending" && <Badge className="text-xs bg-amber-500/10 text-amber-700 border-amber-200" variant="outline">Pending</Badge>}
                        {claim.status === "approved" && <Badge className="text-xs bg-emerald-500/10 text-emerald-700 border-emerald-200" variant="outline">Approved</Badge>}
                        {claim.status === "rejected" && <Badge className="text-xs bg-red-500/10 text-red-700 border-red-200" variant="outline">Rejected</Badge>}
                      </TableCell>
                      <TableCell className="text-right">
                        {claim.status === "pending" ? (
                          <div className="flex items-center justify-end gap-1">
                            <Button size="sm" className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700" onClick={() => approveClaim(claim.id)}>
                              <Check className="h-3 w-3 mr-1" /> Approve
                            </Button>
                            <Button variant="outline" size="sm" className="h-7 text-xs text-red-600 border-red-200 hover:bg-red-50" onClick={() => rejectClaim(claim.id)}>
                              <X className="h-3 w-3 mr-1" /> Reject
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Schema Detail Dialog */}
      {schemaDetailCat && (
        <Dialog open={!!schemaDetailCat} onOpenChange={o => { if (!o) setSchemaDetailCat(null) }}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileCode className="h-4 w-4" /> {schemaDetailCat.cat_name} — Spec Schema
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-2 py-2">
              <p className="text-xs text-muted-foreground">{schemaDetailCat.path_string}</p>
              <div className="rounded-md border divide-y text-sm">
                {[
                  { key: "brand", label: "Brand", type: "select", required: true, source: "inherited" },
                  { key: "color", label: "Color", type: "multi-select", required: false, source: "inherited" },
                  { key: "warranty_months", label: "Warranty (months)", type: "number", required: false, source: "own" },
                  ...Array.from({ length: Math.max(0, schemaDetailCat.field_count - 3) }, (_, i) => ({
                    key: `field_${i}`, label: `Spec Field ${i + 4}`, type: "text", required: false, source: "own" as const,
                  })),
                ].map(field => (
                  <div key={field.key} className="flex items-center justify-between px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{field.label}</span>
                      {field.required && <Badge className="text-[10px] h-4 px-1 bg-blue-500/10 text-blue-700 border-blue-200" variant="outline">required</Badge>}
                      {field.source === "inherited" && <Badge variant="outline" className="text-[10px] h-4 px-1 text-muted-foreground">inherited</Badge>}
                    </div>
                    <span className="text-xs text-muted-foreground font-mono">{field.type}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground pt-1">
                Tenant override is <strong>{schemaDetailCat.tenant_override ? "enabled" : "disabled"}</strong> for this category.
              </p>
            </div>
            <DialogFooter>
              <DialogClose asChild><Button variant="outline">Close</Button></DialogClose>
              <Button>Edit Schema</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
