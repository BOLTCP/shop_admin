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
import { Pencil, Trash2, Loader2, Star, ExternalLink } from "lucide-react"
import { createBrand, updateBrand, deleteBrand } from "../actions"

interface Brand {
  uuid: string
  brand_name: string | null
  slug: string | null
  logo_url: string | null
  is_featured: boolean | null
  metadata: Record<string, unknown> | null
  brand_website: string | null
  created_at: string
}

interface BrandCategoryLink {
  brand_id: string
  category_id: string
}

export function BrandsSection() {
  const [brands, setBrands] = useState<Brand[]>([])
  const [brandLinks, setBrandLinks] = useState<BrandCategoryLink[]>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [editingBrand, setEditingBrand] = useState<Brand | null>(null)

  const fetchData = useCallback(async () => {
    const supabase = createClient()
    const [brandRes, linkRes] = await Promise.all([
      supabase.from("brands").select("*").order("brand_name"),
      supabase.from("brand_categories").select("brand_id, category_id"),
    ])
    setBrands(brandRes.data ?? [])
    setBrandLinks(linkRes.data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  const categoryCountForBrand = useCallback(
    (brandUuid: string) => brandLinks.filter((l) => l.brand_id === brandUuid).length,
    [brandLinks]
  )

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Brands ({brands.length})</CardTitle>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm">+ Add Brand</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Create Brand</DialogTitle>
            </DialogHeader>
            <BrandForm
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
                <TableHead>Slug</TableHead>
                <TableHead>Website</TableHead>
                <TableHead>Featured</TableHead>
                <TableHead>Categories</TableHead>
                <TableHead>Logo</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {brands.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                    No brands yet.
                  </TableCell>
                </TableRow>
              ) : (
                brands.map((brand) => {
                  const catCount = categoryCountForBrand(brand.uuid)
                  return (
                    <TableRow key={brand.uuid}>
                      <TableCell className="font-medium">{brand.brand_name}</TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono">
                        {brand.slug}
                      </TableCell>
                      <TableCell>
                        {brand.brand_website ? (
                          <a
                            href={brand.brand_website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Link
                          </a>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {brand.is_featured ? (
                          <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {catCount > 0 ? (
                          <Badge variant="secondary" className="text-xs">
                            {catCount}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">0</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {brand.logo_url ? (
                          <img
                            src={brand.logo_url}
                            alt=""
                            className="h-6 w-6 rounded object-contain"
                            onError={(e) => { (e.target as HTMLImageElement).style.display = "none" }}
                          />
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
                            onClick={() => setEditingBrand(brand)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <BrandDeleteButton
                            uuid={brand.uuid}
                            name={brand.brand_name ?? ""}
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

        {editingBrand && (
          <Dialog open={!!editingBrand} onOpenChange={(o) => { if (!o) setEditingBrand(null) }}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Edit Brand</DialogTitle>
              </DialogHeader>
              <BrandForm
                existing={editingBrand}
                onDone={() => { setEditingBrand(null); fetchData() }}
              />
            </DialogContent>
          </Dialog>
        )}
      </CardContent>
    </Card>
  )
}

// ─── Brand Form (Create / Edit) ─────────────────────────────────────────────
function BrandForm({
  existing,
  onDone,
}: {
  existing?: Brand
  onDone: () => void
}) {
  const [isPending, startTransition] = useTransition()
  const [brandName, setBrandName] = useState(existing?.brand_name ?? "")
  const [slug, setSlug] = useState(existing?.slug ?? "")
  const [logoUrl, setLogoUrl] = useState(existing?.logo_url ?? "")
  const [isFeatured, setIsFeatured] = useState(existing?.is_featured ?? false)
  const [brandWebsite, setBrandWebsite] = useState(existing?.brand_website ?? "")
  const [metadataStr, setMetadataStr] = useState(
    existing?.metadata ? JSON.stringify(existing.metadata, null, 2) : ""
  )

  const autoSlug = useCallback((name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
  }, [])

  const handleNameChange = (val: string) => {
    setBrandName(val)
    if (!existing) setSlug(autoSlug(val))
  }

  const handleSubmit = () => {
    const fd = new FormData()
    if (existing) fd.set("uuid", existing.uuid)
    fd.set("brand_name", brandName)
    fd.set("slug", slug)
    fd.set("logo_url", logoUrl)
    fd.set("is_featured", isFeatured ? "true" : "false")
    fd.set("brand_website", brandWebsite)
    fd.set("metadata", metadataStr || "")

    startTransition(async () => {
      try {
        if (existing) {
          await updateBrand(fd)
        } else {
          await createBrand(fd)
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
          <label className="text-xs font-medium text-muted-foreground">Brand Name *</label>
          <Input value={brandName} onChange={(e) => handleNameChange(e.target.value)} placeholder="e.g. Samsung" required />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground">Slug *</label>
          <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="samsung" required />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-muted-foreground">Logo URL</label>
          <Input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://..." />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground">Website</label>
          <Input value={brandWebsite} onChange={(e) => setBrandWebsite(e.target.value)} placeholder="https://samsung.com" />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id="is_featured"
          checked={isFeatured}
          onChange={(e) => setIsFeatured(e.target.checked)}
          className="rounded"
        />
        <label htmlFor="is_featured" className="text-sm cursor-pointer">
          Featured Brand
        </label>
      </div>

      <div>
        <label className="text-xs font-medium text-muted-foreground">
          Metadata (JSON, optional)
        </label>
        <textarea
          value={metadataStr}
          onChange={(e) => setMetadataStr(e.target.value)}
          placeholder='{"country": "South Korea", "founded": 1938}'
          rows={3}
          className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring font-mono"
        />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <DialogClose asChild>
          <Button variant="outline">Cancel</Button>
        </DialogClose>
        <Button onClick={handleSubmit} disabled={isPending || !brandName || !slug}>
          {isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
          {existing ? "Save Changes" : "Create Brand"}
        </Button>
      </div>
    </div>
  )
}

// ─── Delete Button ───────────────────────────────────────────────────────────
function BrandDeleteButton({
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
    if (!confirm(`Delete brand "${name}"? This will also remove its category links.`)) return
    const fd = new FormData()
    fd.set("uuid", uuid)
    startTransition(async () => {
      try {
        await deleteBrand(fd)
        onDone()
      } catch (err) {
        console.error(err)
        alert(err instanceof Error ? err.message : "Delete failed")
      }
    })
  }


  function ImageUploadDialog({
    open,
    onOpenChange,
    onUpload,
  }: {
    open: boolean
    onOpenChange: (open: boolean) => void
    onUpload: (url: string, type: 'thumbnail' | 'gallery', file?: File) => void
  }) {
    const [imageUrl, setImageUrl] = useState('')
    const [uploadType, setUploadType] = useState<'thumbnail' | 'gallery'>('thumbnail')
    const [uploadMethod, setUploadMethod] = useState<'url' | 'file'>('url')
    const [selectedFiles, setSelectedFiles] = useState<File[]>([])
    const [previewUrls, setPreviewUrls] = useState<string[]>([])
    
    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || [])
      setSelectedFiles(files)
      
      const readers = files.map(file => {
        return new Promise<string>((resolve) => {
          const reader = new FileReader()
          reader.onloadend = () => {
            resolve(reader.result as string)
          }
          reader.readAsDataURL(file)
        })
      })

      Promise.all(readers).then(urls => {
        setPreviewUrls(urls)
      })
    }

    const handleProductImageSubmit = (e: React.FormEvent) => {
      e.preventDefault()
      
      if (uploadMethod === 'url' && imageUrl) {
        onUpload(imageUrl, uploadType)
      } else if (uploadMethod === 'file' && selectedFiles.length > 0) {
        selectedFiles.forEach((file, index) => {
          onUpload(previewUrls[index] || '', uploadType, file)
        })
      }
      
      setImageUrl('')
      setSelectedFiles([])
      setPreviewUrls([])
      onOpenChange(false)
    }

    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Upload Image</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleProductImageSubmit} className="space-y-4">

            <div className="space-y-2">
              <label className="text-sm font-medium">Upload Method</label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={uploadMethod === 'file' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => {
                    setUploadMethod('file')
                    setImageUrl('')
                    setPreviewUrls([])
                  }}
                >
                  Local File
                </Button>
              </div>
            </div>

            {uploadMethod === 'url' ? (
              <div className="space-y-1">
                <label className="text-sm font-medium">Image URL</label>
                <Input
                  value={imageUrl}
                  onChange={(e) => {
                    setImageUrl(e.target.value)
                    setPreviewUrls([e.target.value])
                  }}
                  placeholder="https://example.com/image.jpg"
                  required
                />
              </div>
            ) : (
              <div className="space-y-1">
                <label className="text-sm font-medium">Select File</label>
                <Input
                  key={uploadMethod}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileSelect}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Supports: JPG, PNG, GIF, WebP, SVG (macOS & Windows) - Multiple files allowed
                </p>
              </div>
            )}

            {previewUrls.length > 0 && (
              <div className="space-y-1">
                <label className="text-sm font-medium">Preview</label>
                <div className="flex gap-2 flex-wrap">
                  {previewUrls.map((url, idx) => (
                    <img key={idx} src={url} alt={`Preview ${idx}`} className="w-32 h-32 object-cover rounded border" />
                  ))}
                </div>
              </div>
            )}

            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <Button type="submit">Upload</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    )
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
