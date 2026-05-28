"use client"

import { useState, useEffect, useCallback, useTransition, useMemo } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose,
} from "@/components/ui/dialog"
import {
  ChevronRight, ChevronDown, Pencil, Trash2, Loader2,
  ArrowUp, ArrowDown, FolderTree, Package,
} from "lucide-react"
import { createCategory, updateCategory, deleteCategory, moveCategoryParent, moveCategoryOrder } from "../actions"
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
  sort_order: number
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

interface TreeNodeData extends Category {
  children: TreeNodeData[]
  productCount: number
}

function buildTree(
  categories: Category[],
  productCounts: Map<string, number>
): TreeNodeData[] {
  const nodeMap = new Map<string, TreeNodeData>()

  // Create nodes
  for (const cat of categories) {
    nodeMap.set(cat.uuid, {
      ...cat,
      children: [],
      productCount: productCounts.get(cat.path ?? "") ?? 0,
    })
  }

  const roots: TreeNodeData[] = []

  // Build parent-child relationships using path
  for (const cat of categories) {
    const node = nodeMap.get(cat.uuid)!
    const path = cat.path ?? ""
    if (!path.includes(".")) {
      roots.push(node)
    } else {
      const parentPath = path.substring(0, path.lastIndexOf("."))
      const parent = categories.find((c) => c.path === parentPath)
      if (parent) {
        nodeMap.get(parent.uuid)!.children.push(node)
      } else {
        roots.push(node)
      }
    }
  }

  // Sort children by sort_order, then by name
  const sortNodes = (nodes: TreeNodeData[]) => {
    nodes.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || (a.cat_name ?? "").localeCompare(b.cat_name ?? ""))
    for (const n of nodes) sortNodes(n.children)
  }
  sortNodes(roots)

  return roots
}

export function CatalogueTreeSection({onSelectCategory}: { onSelectCategory: (category: string) => void }) {
  const [categories, setCategories] = useState<Category[]>([])
  const [brands, setBrands] = useState<Brand[]>([])
  const [brandLinks, setBrandLinks] = useState<BrandCategoryLink[]>([])
  const [productCounts, setProductCounts] = useState<Map<string, number>>(new Map())
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [createOpen, setCreateOpen] = useState(false)
  const [createParentUuid, setCreateParentUuid] = useState("")
  const [editingCat, setEditingCat] = useState<Category | null>(null)
  const [moveParentCat, setMoveParentCat] = useState<Category | null>(null)

  const fetchData = useCallback(async () => {
    const supabase = createClient()
    const [catRes, brandRes, linkRes, prodRes] = await Promise.all([
      supabase.from("categories").select("*").order("sort_order").order("path"),
      supabase.from("brands").select("uuid, brand_name").order("brand_name"),
      supabase.from("brand_categories").select("brand_id, category_id"),
      supabase.from("products").select("category_path"),
    ])
    setCategories(catRes.data ?? [])
    setBrands(brandRes.data ?? [])
    setBrandLinks(linkRes.data ?? [])

    // Count products per category_path
    const counts = new Map<string, number>()
    for (const p of prodRes.data ?? []) {
      const cp = p.category_path as string | null
      if (cp) {
        counts.set(cp, (counts.get(cp) || 0) + 1)
      }
    }
    setProductCounts(counts)
    setLoading(false)
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  const tree = useMemo(() => buildTree(categories, productCounts), [categories, productCounts])

  const toggleExpand = (uuid: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(uuid)) next.delete(uuid)
      else next.add(uuid)
      return next
    })
  }

  const expandAll = () => {
    setExpanded(new Set(categories.map((c) => c.uuid)))
  }

  const collapseAll = () => {
    setExpanded(new Set())
  }

  const handleAddChild = (parentUuid: string) => {
    setCreateParentUuid(parentUuid)
    setCreateOpen(true)
  }

  const handleAddRoot = () => {
    setCreateParentUuid("")
    setCreateOpen(true)
  }

  // Compute total product count recursively
  const getTotalProductCount = useCallback((node: TreeNodeData): number => {
    let total = node.productCount
    for (const child of node.children) {
      total += getTotalProductCount(child)
    }
    return total
  }, [])

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between bg-gradient-to-r from-cyan-50 to-sky-50 border-b rounded-t-lg">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-cyan-500 to-sky-600 flex items-center justify-center shadow">
            <FolderTree className="h-4 w-4 text-white" />
          </div>
          <CardTitle className="text-cyan-900">Catalogue Tree ({categories.length})</CardTitle>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={expandAll}>Expand All</Button>
          <Button size="sm" variant="outline" onClick={collapseAll}>Collapse All</Button>
          <Dialog open={createOpen} onOpenChange={(o) => { setCreateOpen(o); if (!o) setCreateParentUuid("") }}>
            <DialogTrigger asChild>
              <Button size="sm" onClick={handleAddRoot}>+ Add Category</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Category</DialogTitle>
              </DialogHeader>
              <TreeCategoryForm
                categories={categories}
                brands={brands}
                linkedBrandIds={[]}
                defaultParentUuid={createParentUuid}
                onDone={() => { setCreateOpen(false); setCreateParentUuid(""); fetchData() }}
              />
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center h-24">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : tree.length === 0 ? (
          <div className="flex items-center justify-center h-24 text-muted-foreground text-sm">
            No categories yet. Add one to get started.
          </div>
        ) : (
          <div className="space-y-0.5">
            {tree.map((node) => (
              <TreeRow
                key={node.uuid}
                node={node}
                depth={0}
                expanded={expanded}
                onToggle={toggleExpand}
                onEdit={setEditingCat}
                onDelete={fetchData}
                onAddChild={handleAddChild}
                onMoveParent={setMoveParentCat}
                onMoveOrder={fetchData}
                getTotalProductCount={getTotalProductCount}
                categories={categories}
                setSelectedCategory={onSelectCategory}
              />
            ))}
          </div>
        )}

        {editingCat && (
          <Dialog open={!!editingCat} onOpenChange={(o) => { if (!o) setEditingCat(null) }}>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Edit Category</DialogTitle>
              </DialogHeader>
              <TreeCategoryForm
                categories={categories}
                brands={brands}
                linkedBrandIds={brandLinks.filter((l) => l.category_id === editingCat.uuid).map((l) => l.brand_id)}
                existing={editingCat}
                onDone={() => { setEditingCat(null); fetchData() }}
              />
            </DialogContent>
          </Dialog>
        )}

        {moveParentCat && (
          <MoveParentDialog
            category={moveParentCat}
            categories={categories}
            open={!!moveParentCat}
            onOpenChange={(o) => { if (!o) setMoveParentCat(null) }}
            onDone={() => { setMoveParentCat(null); fetchData() }}
          />
        )}
      </CardContent>
    </Card>
  )
}

// ─── Tree Row (recursive) ────────────────────────────────────────────────────
function TreeRow({
  node,
  depth,
  expanded,
  onToggle,
  onEdit,
  onDelete,
  onAddChild,
  onMoveParent,
  onMoveOrder,
  getTotalProductCount,
  categories,
  setSelectedCategory,
}: {
  node: TreeNodeData
  depth: number
  expanded: Set<string>
  onToggle: (uuid: string) => void
  onEdit: (cat: Category) => void
  onDelete: () => void
  onAddChild: (parentUuid: string) => void
  onMoveParent: (cat: Category) => void
  onMoveOrder: () => void
  getTotalProductCount: (node: TreeNodeData) => number
  categories: Category[]
  setSelectedCategory: (category: string) => void
}) {
  const [isPending, startTransition] = useTransition()
  const isExpanded = expanded.has(node.uuid)
  const hasChildren = node.children.length > 0
  const totalProducts = getTotalProductCount(node)
  const [isHovered, setIsHovered] = useState(false)

  const handleDelete = () => {
    if (!confirm(`Delete category "${node.cat_name}"? This will also remove its brand links.`)) return
    const fd = new FormData()
    fd.set("uuid", node.uuid)
    startTransition(async () => {
      try {
        await deleteCategory(fd)
        onDelete()
      } catch (err) {
        console.error(err)
        alert(err instanceof Error ? err.message : "Delete failed")
      }
    })
  }

  const handleMoveOrder = (direction: "up" | "down") => {
    const fd = new FormData()
    fd.set("uuid", node.uuid)
    fd.set("direction", direction)
    startTransition(async () => {
      try {
        await moveCategoryOrder(fd)
        onMoveOrder()
      } catch (err) {
        console.error(err)
        alert(err instanceof Error ? err.message : "Move failed")
      }
    })
  }

  const handleSelectCategory = (nodeUuid: string) => {
    setSelectedCategory(nodeUuid)
  }

  // Find siblings to know if up/down is possible
  const path = node.path ?? ""
  const parentPath = path.includes(".") ? path.substring(0, path.lastIndexOf(".")) : null
  const siblings = categories
    .filter((c) => {
      const cp = c.path ?? ""
      const cpParent = cp.includes(".") ? cp.substring(0, cp.lastIndexOf(".")) : null
      return cpParent === parentPath && (c.level ?? 0) === (node.level ?? 0)
    })
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  const sibIndex = siblings.findIndex((s) => s.uuid === node.uuid)
  const canMoveUp = sibIndex > 0
  const canMoveDown = sibIndex < siblings.length - 1

  return (
    <>
      <div
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onClick={() => onToggle(node.uuid)}
        className={`flex items-center gap-1 py-1.5 px-2 rounded-md hover:bg-muted/50 group transition-colors
          ${
          depth === 0 ? "border-b" : ""
        }`}
        style={{ paddingLeft: depth * 20 + 8 }}
      >
        {/* Expand/Collapse toggle */}
        <button
          className="h-6 w-6 flex items-center justify-center shrink-0 rounded hover:bg-muted"
          onClick={() => hasChildren && onToggle(node.uuid)}
          disabled={!hasChildren}
        >
          {hasChildren ? (
            isExpanded ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )
          ) : (
            <span className="h-4 w-4 flex items-center justify-center text-muted-foreground/40">&#8226;</span>
          )}
        </button>

        {/* Category name */}
        <span className={`font-medium text-sm flex-1 truncate ${depth === 0 ? "text-base" : ""}`}>
          {node.cat_name} {isHovered && <span className="text-md text-muted-foreground">({node.path_string})</span>}
        </span>

        {/* Product count */}
        {totalProducts > 0 && (
          <Badge variant="secondary" className="text-xs gap-1 shrink-0">
            <Package className="h-3 w-3" />
            {totalProducts}
          </Badge>
        )}

        {/* Children count */}
        {hasChildren && (
          <Badge variant="outline" className="text-xs shrink-0">
            {node.children.length} sub
          </Badge>
        )}

        {/* Actions - visible on hover */}
        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
          <Button
            variant="ghost" size="icon" className="h-7 w-7"
            onClick={() => {handleSelectCategory(node.uuid)}}
            title="Category products"
          >
            <Package className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost" size="icon" className="h-7 w-7"
            onClick={() => handleMoveOrder("up")}
            disabled={!canMoveUp || isPending}
            title="Move up"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost" size="icon" className="h-7 w-7"
            onClick={() => handleMoveOrder("down")}
            disabled={!canMoveDown || isPending}
            title="Move down"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost" size="icon" className="h-7 w-7"
            onClick={() => onMoveParent(node)}
            disabled={isPending}
            title="Move to different parent"
          >
            <FolderTree className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost" size="icon" className="h-7 w-7"
            onClick={() => onAddChild(node.uuid)}
            title="Add child category"
          >
            <span className="text-xs font-bold">+</span>
          </Button>
          <Button
            variant="ghost" size="icon" className="h-7 w-7"
            onClick={() => onEdit(node)}
            title="Edit"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost" size="icon" className="h-7 w-7"
            onClick={handleDelete}
            disabled={isPending}
            title="Delete"
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            )}
          </Button>
        </div>
      </div>

      {/* Children */}
      {isExpanded &&
        node.children.map((child) => (
          <TreeRow
            key={child.uuid}
            node={child}
            depth={depth + 1}
            expanded={expanded}
            onToggle={onToggle}
            onEdit={onEdit}
            onDelete={onDelete}
            onAddChild={onAddChild}
            onMoveParent={onMoveParent}
            onMoveOrder={onMoveOrder}
            getTotalProductCount={getTotalProductCount}
            categories={categories}
            setSelectedCategory={setSelectedCategory}
          />
        ))}
    </>
  )
}

// ─── Move Parent Dialog ──────────────────────────────────────────────────────
function MoveParentDialog({
  category,
  categories,
  open,
  onOpenChange,
  onDone,
}: {
  category: Category
  categories: Category[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone: () => void
}) {
  const [isPending, startTransition] = useTransition()
  const [selectedParent, setSelectedParent] = useState("")

  // Exclude the category itself and its descendants from parent options
  const catPath = category.path ?? ""
  const validParents = categories.filter(
    (c) =>
      c.uuid !== category.uuid &&
      !(c.path ?? "").startsWith(catPath + ".")
  )

  const handleSubmit = () => {
    const fd = new FormData()
    fd.set("uuid", category.uuid)
    fd.set("new_parent_uuid", selectedParent)
    startTransition(async () => {
      try {
        await moveCategoryParent(fd)
        onDone()
      } catch (err) {
        console.error(err)
        alert(err instanceof Error ? err.message : "Move failed")
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Move &quot;{category.cat_name}&quot;</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Select a new parent for this category, or choose root to make it top-level.
          </p>
          <select
            value={selectedParent}
            onChange={(e) => setSelectedParent(e.target.value)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">-- Root (no parent) --</option>
            {validParents.map((c) => (
              <option key={c.uuid} value={c.uuid}>
                {"  ".repeat(c.level ?? 0)}{c.path_string ?? c.cat_name}
              </option>
            ))}
          </select>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button onClick={handleSubmit} disabled={isPending}>
              {isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Move Category
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ─── Category Form (Create / Edit) ──────────────────────────────────────────
function TreeCategoryForm({
  categories,
  brands,
  linkedBrandIds,
  existing,
  defaultParentUuid,
  onDone,
}: {
  categories: Category[]
  brands: Brand[]
  linkedBrandIds: string[]
  existing?: Category
  defaultParentUuid?: string
  onDone: () => void
}) {
  const [isPending, startTransition] = useTransition()
  const [catName, setCatName] = useState(existing?.cat_name ?? "")
  const [slug, setSlug] = useState(existing?.slug ?? "")
  const [parentUuid, setParentUuid] = useState(() => {
    if (defaultParentUuid) return defaultParentUuid
    if (!existing?.path) return ""
    const parts = (existing.path as string).split(".")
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
      prev.includes(brandId) ? prev.filter((id) => id !== brandId) : [...prev, brandId]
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
