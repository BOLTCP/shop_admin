"use client"

import { useState, useEffect, useCallback, useTransition, useMemo } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose,
} from "@/components/ui/dialog"
import { Pencil, Trash2, ChevronRight, Loader2, Tag, FolderOpen, Link2, Plus, Package } from "lucide-react"
import { BrandLogo } from "@/components/brand-logo"
import { createCategory, updateCategory, deleteCategory } from "../actions"
import { SpecSchemaBuilder, type SpecNode } from "./spec-schema-builder"
import { exit } from "process"

interface Category {
  uuid: string
  cat_name: string | null
  slug: string | null
  level: number | null
  icon_url: string | null
  spec_schema: SpecNode[] | null
  path: string | null
  path_string: string | null
  created_at: string
}

interface Brand {
  uuid: string
  brand_name: string | null
  slug: string | null
  logo_url: string | null
}

interface BrandCategoryLink {
  brand_id: string
  category_id: string
}

export function CategoriesSection({ onSelectCategory }: { onSelectCategory?: (uuid: string) => void } = {}) {
  const [categories, setCategories] = useState<Category[]>([])
  const [brands, setBrands] = useState<Brand[]>([])
  const [brandLinks, setBrandLinks] = useState<BrandCategoryLink[]>([])
  const [productCounts, setProductCounts] = useState<Map<string, number>>(new Map())
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<Category | null>(null)
  const [collapsedSet, setCollapsedSet] = useState<Set<string>>(new Set())
  const [parentCategory, setParentCategory] = useState<Category | null>(null)

  const toggleCollapse = useCallback((uuid: string) => {
    setCollapsedSet((prev) => {
      const next = new Set(prev)
      if (next.has(uuid)) next.delete(uuid)
      else next.add(uuid)
      return next
    })
  }, [])

  const hasChildrenSet = useMemo(() => {
    const s = new Set<string>()
    categories.forEach((cat) => {
      if (!cat.path) return
      const parts = cat.path.split(".")
      if (parts.length < 2) return
      const parentPath = parts.slice(0, -1).join(".")
      const parent = categories.find((c) => c.path === parentPath)
      if (parent) s.add(parent.uuid)
    })
    return s
  }, [categories])

  const visibleCategories = useMemo(() => {
    return categories.filter((cat) => {
      if (!cat.path) return true
      const parts = cat.path.split(".")
      for (let i = 1; i < parts.length; i++) {
        const ancestorPath = parts.slice(0, i).join(".")
        const ancestor = categories.find((c) => c.path === ancestorPath)
        if (ancestor && collapsedSet.has(ancestor.uuid)) return false
      }
      return true
    })
  }, [categories, collapsedSet])

  const fetchData = useCallback(async () => {
    const supabase = createClient()
    const [catRes, brandRes, linkRes, prodRes] = await Promise.all([
      supabase.from("categories").select("*").order("path"),
      supabase.from("brands").select("uuid, brand_name, slug, logo_url").order("brand_name"),
      supabase.from("brand_categories").select("brand_id, category_id"),
      supabase.from("products").select("category_path"),
    ])
    const counts = new Map<string, number>()
    for (const p of prodRes.data ?? []) {
      const cp = p.category_path as string | null
      if (cp) counts.set(cp, (counts.get(cp) || 0) + 1)
    }
    setProductCounts(counts)
    setCollapsedSet(new Set(catRes.data?.map((cat) => cat.uuid) || []))
    setCategories(catRes.data ?? [])
    setBrands(brandRes.data ?? [])
    setBrandLinks(linkRes.data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    let mounted = true
    fetchData().then(() => {
      if (!mounted) setLoading(false)
    })
    return () => { mounted = false }
  }, [fetchData])

  const brandsForCategory = useCallback(
    (catUuid: string) =>
      brandLinks
        .filter((l) => l.category_id === catUuid)
        .map((l) => brands.find((b) => b.uuid === l.brand_id))
        .filter(Boolean) as Brand[],
    [brandLinks, brands]
  )

  const getProductCountForCategory = useCallback((cat: Category): number => {
    const catPath = cat.path ?? ""
    let total = 0
    for (const [path, count] of productCounts.entries()) {
      if (path === catPath || path.startsWith(catPath + ".")) total += count
    }
    return total
  }, [productCounts])

  const LEVEL_COLORS = [
    "bg-violet-600 text-white border-violet-600",
    "bg-violet-400 text-white border-violet-400",
    "bg-violet-200 text-violet-700 border-violet-200",
    "bg-violet-100 text-violet-500 border-violet-100",
    "bg-violet-50 text-violet-400 border-violet-100",
  ]

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between bg-gradient-to-r from-violet-50 to-fuchsia-50 border-b rounded-t-lg">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center shadow">
            <span className="text-white text-sm font-bold">{categories.length}</span>
          </div>
          <CardTitle className="text-violet-900">Categories</CardTitle>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm">+ Add Category</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Category</DialogTitle>
            </DialogHeader>
            <CategoryForm
              formMode="create"
              parentCategory={parentCategory}
              categories={categories}
              brands={brands}
              linkedBrandIds={[]}
              onDone={() => { setCreateOpen(false); fetchData(); setParentCategory(null) }}
            />
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center h-24">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80">
                <TableHead className="font-semibold">Name</TableHead>
                <TableHead className="font-semibold">Path</TableHead>
                <TableHead className="font-semibold">Level</TableHead>
                <TableHead className="font-semibold">Products</TableHead>
                <TableHead className="font-semibold">Brands</TableHead>
                <TableHead className="font-semibold">Spec</TableHead>
                <TableHead className="text-right font-semibold">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                    No categories yet.
                  </TableCell>
                </TableRow>
              ) : (
                visibleCategories.map((cat, idx) => {
                  const catBrands = brandsForCategory(cat.uuid)
                  const level = cat.level ?? 0
                  const levelColor = LEVEL_COLORS[Math.min(level, LEVEL_COLORS.length - 1)]
                  const hasChildren = hasChildrenSet.has(cat.uuid)
                  const isCollapsed = collapsedSet.has(cat.uuid)
                  return (
                    <TableRow key={cat.uuid} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50/50"}>
                      <TableCell>
                        <div className="flex items-center gap-2" style={{ paddingLeft: level * 14 }}>
                          {hasChildren ? (
                            <button
                              onClick={() => toggleCollapse(cat.uuid)}
                              className="h-4 w-4 flex items-center justify-center rounded hover:bg-slate-200 transition-colors shrink-0"
                            >
                              <ChevronRight className={`h-3 w-3 text-muted-foreground transition-transform duration-150 ${isCollapsed ? "" : "rotate-90"}`} />
                            </button>
                          ) : (
                            <span className="h-4 w-4 shrink-0" />
                          )}
                          {cat.icon_url ? (
                            <img
                              src={cat.icon_url}
                              alt=""
                              className="h-6 w-6 rounded object-contain bg-white border border-border p-0.5 shrink-0"
                              onError={(e) => { (e.target as HTMLImageElement).style.display = "none" }}
                            />
                          ) : (
                            <div className={`h-6 w-6 rounded flex items-center justify-center text-[10px] font-bold shrink-0 ${levelColor}`}>
                              {(cat.cat_name ?? "?").slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <span className="font-medium text-slate-800">{cat.cat_name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono">
                        {cat.path_string?.split('.')[(cat.level as number) - 1]}
                      </TableCell>
                      <TableCell>
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${levelColor}`}>
                          L{level}
                        </span>
                      </TableCell>
                      <TableCell>
                        {(() => {
                          const count = getProductCountForCategory(cat)
                          return count > 0 ? (
                            <Badge variant="secondary" className="text-xs gap-1">
                              <Package className="h-3 w-3" />
                              {count}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )
                        })()}
                      </TableCell>
                      <TableCell>
                        <BrandsDialog brands={catBrands} />
                      </TableCell>
                      <TableCell>
                        {cat.spec_schema && Array.isArray(cat.spec_schema) && cat.spec_schema.length > 0 ? (
                          <Badge className="text-xs bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-100">
                            {cat.spec_schema.length} field{cat.spec_schema.length > 1 ? "s" : ""}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          {onSelectCategory && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 hover:bg-violet-50 hover:text-violet-600"
                              onClick={() => onSelectCategory(cat.uuid)}
                              title="View category products"
                            >
                              <Package className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 hover:bg-violet-50 hover:text-violet-600"
                            onClick={() => { setParentCategory(cat); setCreateOpen(true)}}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 hover:bg-violet-50 hover:text-violet-600"
                            onClick={() => setEditingCat(cat)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <CategoryDeleteButton
                            uuid={cat.uuid}
                            name={cat.cat_name ?? ""}
                            onDone={fetchData}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        )}

        {editingCat && (
          <Dialog open={!!editingCat} onOpenChange={(o) => { if (!o) setEditingCat(null) }}>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Edit Category</DialogTitle>
              </DialogHeader>
              <CategoryForm
                formMode="edit"
                parentCategory={editingCat}
                categories={categories}
                brands={brands}
                linkedBrandIds={brandLinks.filter((l) => l.category_id === editingCat.uuid).map((l) => l.brand_id)}
                existing={editingCat}
                onDone={() => { setEditingCat(null); fetchData(); setParentCategory(null) }}
              />
            </DialogContent>
          </Dialog>
        )}
      </CardContent>
    </Card>
  )
}

// ─── Brands Dialog ──────────────────────────────────────────────────────────
function BrandsDialog({ brands }: { brands: Brand[] }) {
  const [open, setOpen] = useState(false)
  if (brands.length === 0) return <span className="text-xs text-muted-foreground">—</span>
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-6 text-xs gap-1.5 px-2 border-indigo-200 text-indigo-700 hover:bg-indigo-50">
          <Link2 className="h-3 w-3" />
          {brands.length} brand{brands.length !== 1 ? "s" : ""}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Linked Brands ({brands.length})</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {brands.map((b) => (
            <div key={b.uuid} className="flex items-center gap-2.5 p-2 rounded-lg bg-indigo-50 border border-indigo-100">
              <BrandLogo slug={b.slug} name={b.brand_name} logoUrl={b.logo_url} size="sm" />
              <span className="text-sm font-medium text-indigo-800">{b.brand_name}</span>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ─── Category Form (Create / Edit) ──────────────────────────────────────────
function CategoryForm({
  formMode,
  parentCategory,
  categories,
  brands,
  linkedBrandIds,
  existing,
  onDone,
}: {
  formMode: "create" | "edit"
  parentCategory?: Category | null
  categories: Category[]
  brands: Brand[]
  linkedBrandIds: string[]
  existing?: Category
  onDone: () => void
}) {

  const [isPending, startTransition] = useTransition()
  const [catName, setCatName] = useState(existing?.cat_name ?? "")
  const [slug, setSlug] = useState(existing?.slug ?? "")
  const [childSlug, setChildSlug] = useState<string>(() => {
    if (formMode === "edit") {
      return existing!.slug!.split('-')[existing!.level! - 1] ?? ""
    }
    if (!existing?.path) return ""
    const parts = existing.path.split(".")
    if (parts.length < 2) return ""
    const pSlug = parts[parts.length - 2]
    const prefix = pSlug + "-"
    const existingSlug = existing.slug ?? ""
    return existingSlug.startsWith(prefix) ? existingSlug.slice(prefix.length) : existingSlug
  });

  const [parentUuid, setParentUuid] = useState(() => {
    if (parentCategory) {
      return parentCategory.uuid
    }
    if (!existing?.path) return ""
    const parts = existing.path.split(".")
    if (parts.length < 2) return ""
    const parentSlug = parts[parts.length - 2]
    return categories.find((c) => c.slug === parentSlug)?.uuid ?? ""
  })
  const [parentSlug, setParentSlug] = useState(() => {
    if (parentCategory && formMode !== "edit") {
      return parentCategory.slug;
    } else if (formMode === "edit") {
      return existing?.slug?.split("-").slice(0, 3).join("-") ?? ""
    }
    return ""
  })

  const [iconUrl, setIconUrl] = useState(existing?.icon_url ?? "")
  const [selectedBrands, setSelectedBrands] = useState<string[]>(linkedBrandIds)
  const [specSchema, setSpecSchema] = useState<SpecNode[]>(
    (existing?.spec_schema as SpecNode[] | null) ?? []
  )

  const autoSlug = useCallback((name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
  }, [])

  const handleNameChange = (val: string) => {
    setCatName(val)
    if (!existing) {
      if (parentUuid) {
        setChildSlug(autoSlug(val))
      } else {
        setSlug(autoSlug(val))
      }
    }
  }

  const toggleBrand = (brandId: string) => {
    setSelectedBrands((prev) =>
      prev.includes(brandId)
        ? prev.filter((id) => id !== brandId)
        : [...prev, brandId]
    )
  }

  const handleSubmit = () => {

    const fd = new FormData()
    if (existing) fd.set("uuid", existing.uuid)
    fd.set("cat_name", catName)
    fd.set("slug", childSlug)
    fd.set("full_slug", parentUuid ? parentSlug + "-" + childSlug : childSlug)
    fd.set("parent_uuid", parentUuid)
    fd.set("icon_url", iconUrl)
    fd.set("spec_schema", specSchema.length > 0 ? JSON.stringify(specSchema) : "")
    fd.set("brand_uuids", JSON.stringify(selectedBrands))

    startTransition(async () => {
      try {
        if (existing) {
          await updateCategory(fd)
        } else {
          await createCategory(fd)
        }
        onDone()
      } catch (err) {
        console.error(err)
        alert(err instanceof Error ? err.message : "Failed")
      }
    })
  }

  return (
    <div className="space-y-0">
      {/* Section: Identity */}
      <div className="rounded-xl bg-gradient-to-r from-violet-50 to-fuchsia-50 border border-violet-100 p-4 mb-4">
        <div className="flex items-center gap-2 mb-3">
          <Tag className="h-3.5 w-3.5 text-violet-600" />
          <span className="text-xs font-semibold text-violet-700 uppercase tracking-wide">Identity</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-violet-800/70 block mb-1">Category Name <span className="text-destructive">*</span></label>
            <Input value={catName} onChange={(e) => handleNameChange(e.target.value)} placeholder="e.g. Gaming Laptop" required className="bg-white/80 w-80" />
          </div>
        </div>
      </div>

      {/* Section: Structure */}
      <div className="rounded-xl bg-gradient-to-r from-blue-50 to-cyan-50 border border-blue-100 p-4 mb-4">
        <div className="flex items-center gap-2 mb-3">
          <FolderOpen className="h-3.5 w-3.5 text-blue-600" />
          <span className="text-xs font-semibold text-blue-700 uppercase tracking-wide">Structure</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-blue-800/70 block mb-1">Parent Category</label>
            <select
              value={parentUuid}
              onChange={(e) => {
                if (formMode === 'create') {
                  const newParentUuid = e.target.value
                  const newParent = categories.find((c) => c.uuid === newParentUuid)
                  setParentSlug(newParent?.slug ?? "")
                  setParentUuid(newParentUuid)
                } else {
                  const newParentUuid = e.target.value
                  const newParent = categories.find((c) => c.uuid === newParentUuid)
                  setParentSlug(newParent?.slug ?? "")
                  setParentUuid(newParentUuid)
                }
              }}
              className="flex h-9 w-full rounded-md border border-blue-200 bg-white/80 px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-400"
            >
              <option value="">— Root (no parent) —</option>
              {categories.map((c) => (
                <option key={c.uuid} value={c.uuid}>
                  {"  ".repeat(c.level ?? 0)}{c.path_string ?? c.cat_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-blue-800/70 block mb-1">Icon URL</label>
            <div className="flex items-center gap-2">
              {iconUrl && (
                <img src={iconUrl} alt="" className="h-8 w-8 rounded object-contain border border-blue-200 bg-white p-0.5 shrink-0"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none" }} />
              )}
              <Input value={iconUrl} onChange={(e) => setIconUrl(e.target.value)} placeholder="https://..." className="bg-white/80" />
            </div>
          </div>
        </div>
        <div className="mt-3">
          <label className="text-xs font-medium text-blue-800/70 block mb-1">Slug <span className="text-destructive">*</span></label>
          {parentUuid ? (
            <div className="flex flex-col gap-1">
              <div className="px-3 py-2 rounded-md border border-input bg-muted/60 text-sm font-mono text-muted-foreground select-none break-all min-h-9 h-auto">
                {parentSlug}
              </div>
              <div className="flex items-center justify-center text-muted-foreground text-xs font-semibold">+</div>
              <textarea
                value={childSlug}
                onChange={(e) => setChildSlug(e.target.value)}
                placeholder="child_slug"
                required
                rows={1}
                className="flex w-full rounded-md border border-input bg-white/80 px-3 py-2 text-sm font-mono shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none overflow-hidden"
                style={{ fieldSizing: "content" } as React.CSSProperties}
              />
            </div>
          ) : (
            <textarea
              value={childSlug}
              onChange={(e) => setChildSlug(e.target.value)}
              placeholder="gaming_laptop"
              required
              rows={1}
              className="flex w-full rounded-md border border-input bg-white/80 px-3 py-2 text-sm font-mono shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none overflow-hidden"
              style={{ fieldSizing: "content" } as React.CSSProperties}
            />
          )}
        </div>
      </div>

      {/* Section: Brand connections */}
      <div className="rounded-xl bg-gradient-to-r from-indigo-50 to-violet-50 border border-indigo-100 p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Link2 className="h-3.5 w-3.5 text-indigo-600" />
            <span className="text-xs font-semibold text-indigo-700 uppercase tracking-wide">Linked Brands</span>
          </div>
          {selectedBrands.length > 0 && (
            <span className="text-xs bg-indigo-600 text-white font-bold px-2 py-0.5 rounded-full">{selectedBrands.length}</span>
          )}
        </div>
        {brands.length === 0 ? (
          <p className="text-xs text-muted-foreground">No brands exist yet.</p>
        ) : (
          <div className="max-h-40 overflow-y-auto grid grid-cols-2 gap-1.5">
            {brands.map((b) => {
              const checked = selectedBrands.includes(b.uuid)
              return (
                <label
                  key={b.uuid}
                  className={`flex items-center gap-2 cursor-pointer rounded-lg px-2 py-1.5 border transition-colors ${
                    checked
                      ? "bg-indigo-100 border-indigo-300 text-indigo-800"
                      : "bg-white/70 border-transparent hover:bg-white hover:border-indigo-200"
                  }`}
                >
                  <input type="checkbox" checked={checked} onChange={() => toggleBrand(b.uuid)} className="hidden" />
                  <BrandLogo slug={b.slug} name={b.brand_name} logoUrl={b.logo_url} size="sm" />
                  <span className="text-xs font-medium truncate">{b.brand_name}</span>
                  {checked && <span className="ml-auto text-indigo-600">✓</span>}
                </label>
              )
            })}
          </div>
        )}
      </div>

      {/* Spec Schema Builder */}
      <div className="rounded-xl border border-emerald-100 bg-gradient-to-r from-emerald-50 to-teal-50 p-4 mb-4">
        <SpecSchemaBuilder value={specSchema} onChange={setSpecSchema} />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <DialogClose asChild>
          <Button variant="outline">Cancel</Button>
        </DialogClose>
        <Button
          onClick={handleSubmit}
          disabled={isPending || !catName && (!childSlug || !slug)}
          className="bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 text-white border-0 shadow"
        >
          {isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
          {existing ? "Save Changes" : "Create Category"}
        </Button>
      </div>
    </div>
  )
}

// ─── Delete Button ───────────────────────────────────────────────────────────
function CategoryDeleteButton({
  uuid,
  name,
  onDone,
}: {
  uuid: string
  name: string
  onDone: () => void
}) {
  const [isPending, startTransition] = useTransition()

  const handleDelete = () => {
    if (!confirm(`Delete category "${name}"? This will also remove its brand links.`)) return
    const fd = new FormData()
    fd.set("uuid", uuid)
    startTransition(async () => {
      try {
        await deleteCategory(fd)
        onDone()
      } catch (err) {
        console.error(err)
        alert(err instanceof Error ? err.message : "Delete failed")
      }
    })
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-7 w-7"
      onClick={handleDelete}
      disabled={isPending}
    >
      {isPending ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Trash2 className="h-3.5 w-3.5 text-destructive" />
      )}
    </Button>
  )
}
