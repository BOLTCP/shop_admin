"use client"

import { useState, useEffect, useCallback, useTransition } from "react"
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
import { Pencil, Trash2, ChevronRight, Loader2 } from "lucide-react"
import { createCategory, updateCategory, deleteCategory } from "../actions"
import { SpecSchemaBuilder, type SpecNode } from "./spec-schema-builder"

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
}

interface BrandCategoryLink {
  brand_id: string
  category_id: string
}

export function CategoriesSection() {
  const [categories, setCategories] = useState<Category[]>([])
  const [brands, setBrands] = useState<Brand[]>([])
  const [brandLinks, setBrandLinks] = useState<BrandCategoryLink[]>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<Category | null>(null)

  const fetchData = useCallback(async () => {
    const supabase = createClient()
    const [catRes, brandRes, linkRes] = await Promise.all([
      supabase.from("categories").select("*").order("path"),
      supabase.from("brands").select("uuid, brand_name").order("brand_name"),
      supabase.from("brand_categories").select("brand_id, category_id"),
    ])
    setCategories(catRes.data ?? [])
    setBrands(brandRes.data ?? [])
    setBrandLinks(linkRes.data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  const brandsForCategory = useCallback(
    (catUuid: string) =>
      brandLinks
        .filter((l) => l.category_id === catUuid)
        .map((l) => brands.find((b) => b.uuid === l.brand_id))
        .filter(Boolean) as Brand[],
    [brandLinks, brands]
  )

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Categories ({categories.length})</CardTitle>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm">+ Add Category</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Category</DialogTitle>
            </DialogHeader>
            <CategoryForm
              categories={categories}
              brands={brands}
              linkedBrandIds={[]}
              onDone={() => { setCreateOpen(false); fetchData() }}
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
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Path</TableHead>
                <TableHead>Level</TableHead>
                <TableHead>Brands</TableHead>
                <TableHead>Spec</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                    No categories yet.
                  </TableCell>
                </TableRow>
              ) : (
                categories.map((cat) => {
                  const catBrands = brandsForCategory(cat.uuid)
                  return (
                    <TableRow key={cat.uuid}>
                      <TableCell>
                        <div className="flex items-center gap-1" style={{ paddingLeft: (cat.level ?? 0) * 16 }}>
                          {(cat.level ?? 0) > 0 && <ChevronRight className="h-3 w-3 text-muted-foreground" />}
                          <span className="font-medium">{cat.cat_name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono">
                        {cat.path_string ?? cat.path}
                      </TableCell>
                      <TableCell>{cat.level ?? 0}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {catBrands.map((b) => (
                            <Badge key={b.uuid} variant="secondary" className="text-xs">
                              {b.brand_name}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        {cat.spec_schema && Array.isArray(cat.spec_schema) && cat.spec_schema.length > 0 ? (
                          <Badge variant="outline" className="text-xs">
                            {cat.spec_schema.length} field{cat.spec_schema.length > 1 ? "s" : ""}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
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
                categories={categories}
                brands={brands}
                linkedBrandIds={brandLinks.filter((l) => l.category_id === editingCat.uuid).map((l) => l.brand_id)}
                existing={editingCat}
                onDone={() => { setEditingCat(null); fetchData() }}
              />
            </DialogContent>
          </Dialog>
        )}
      </CardContent>
    </Card>
  )
}

// ─── Category Form (Create / Edit) ──────────────────────────────────────────
function CategoryForm({
  categories,
  brands,
  linkedBrandIds,
  existing,
  onDone,
}: {
  categories: Category[]
  brands: Brand[]
  linkedBrandIds: string[]
  existing?: Category
  onDone: () => void
}) {
  const [isPending, startTransition] = useTransition()
  const [catName, setCatName] = useState(existing?.cat_name ?? "")
  const [slug, setSlug] = useState(existing?.slug ?? "")
  const [parentUuid, setParentUuid] = useState(() => {
    if (!existing?.path) return ""
    const parts = existing.path.split(".")
    if (parts.length < 2) return ""
    const parentSlug = parts[parts.length - 2]
    return categories.find((c) => c.slug === parentSlug)?.uuid ?? ""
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
    if (!existing) setSlug(autoSlug(val))
  }

  const toggleBrand = (brandId: string) => {
    setSelectedBrands((prev) =>
      prev.includes(brandId)
        ? prev.filter((id) => id !== brandId)
        : [...prev, brandId]
    )
  }

  const parentOptions = categories.filter((c) => c.uuid !== existing?.uuid)

  const handleSubmit = () => {
    const fd = new FormData()
    if (existing) fd.set("uuid", existing.uuid)
    fd.set("cat_name", catName)
    fd.set("slug", slug)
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
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-muted-foreground">Category Name *</label>
          <Input value={catName} onChange={(e) => handleNameChange(e.target.value)} placeholder="e.g. Gaming Laptop" required />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground">Slug *</label>
          <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="gaming_laptop" required />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-muted-foreground">Parent Category</label>
          <select
            value={parentUuid}
            onChange={(e) => setParentUuid(e.target.value)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">-- Root (no parent) --</option>
            {parentOptions.map((c) => (
              <option key={c.uuid} value={c.uuid}>
                {"  ".repeat(c.level ?? 0)}{c.path_string ?? c.cat_name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground">Icon URL</label>
          <Input value={iconUrl} onChange={(e) => setIconUrl(e.target.value)} placeholder="https://..." />
        </div>
      </div>

      {/* Brand connections */}
      <div>
        <label className="text-xs font-medium text-muted-foreground">
          Link Brands ({selectedBrands.length} selected)
        </label>
        {brands.length === 0 ? (
          <p className="text-xs text-muted-foreground mt-1">No brands exist yet.</p>
        ) : (
          <div className="mt-1 max-h-36 overflow-y-auto border rounded-md p-2 grid grid-cols-2 gap-1">
            {brands.map((b) => (
              <label key={b.uuid} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-muted/50 rounded px-1 py-0.5">
                <input
                  type="checkbox"
                  checked={selectedBrands.includes(b.uuid)}
                  onChange={() => toggleBrand(b.uuid)}
                  className="rounded"
                />
                {b.brand_name}
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Spec Schema Builder */}
      <div className="border rounded-md p-3">
        <SpecSchemaBuilder value={specSchema} onChange={setSpecSchema} />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <DialogClose asChild>
          <Button variant="outline">Cancel</Button>
        </DialogClose>
        <Button onClick={handleSubmit} disabled={isPending || !catName || !slug}>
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
