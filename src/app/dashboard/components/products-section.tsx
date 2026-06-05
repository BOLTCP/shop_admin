"use client"

import { useState, useEffect, useRef, useCallback, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose,
} from "@/components/ui/dialog"
import { ChevronUp, ChevronDown, Search, X, Package, Loader2 } from "lucide-react"
import { BrandLogo } from "@/components/brand-logo"
import { createProduct, updateProduct, deleteProduct, fetchProducts, createProductImage, getProductImages, selectThumbnail, fetchBrands, fetchCategoryLineageSpecs } from "../actions"
import { createClient } from "@/lib/supabase/client"
import { Database } from "@/types/supabase"
import { SpecFieldsEditor, mergeSpecSchemas, validateSpecs } from "./spec-fields-editor"
import { type SpecNode } from "./spec-schema-builder"

interface CategorySearchItem {
  uuid: string
  cat_name: string | null
  slug: string | null
  path: string | null
  path_string: string | null
  level: number | null
}

export function ProductsSection({
  selectedCategory,
  onCategoryChange,
}: {
  selectedCategory: string | undefined
  onCategoryChange?: (uuid: string) => void
}) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [recievedCategory, setRecievedCategory] = useState<Database['public']['Tables']['categories']['Row'] | null>(null)
  const [sortingFns, setSortingFns] = useState<Record<string, 'asc' | 'desc'>>({})

  const [categoryFilter, setCategoryFilter] = useState<Database['public']['Tables']['categories']['Row'][] | null>(null)
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [products, setProducts] = useState<Database['public']['Tables']['products']['Row'][] | null>(null)
  const [refetchProduct, setRefetchProduct] = useState<Database['public']['Tables']['products']['Row'] | null>(null)

  const [effectiveCategory, setEffectiveCategory] = useState<string | undefined>(selectedCategory)
  const [allCategories, setAllCategories] = useState<CategorySearchItem[]>([])
  const [catSearchQuery, setCatSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<CategorySearchItem[]>([])
  const [searchOpen, setSearchOpen] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)
  const PAGE_SIZE = 30
  const [hasMore, setHasMore] = useState(false)
  const [totalCount, setTotalCount] = useState(0)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const loadedPagesRef = useRef(0)

  useEffect(() => {
    setEffectiveCategory(selectedCategory)
  }, [selectedCategory])

  useEffect(() => {
    const supabase = createClient()
    supabase
      .from('categories')
      .select('uuid, cat_name, slug, path, path_string, level')
      .order('path')
      .then(({ data }) => {
        if (data) setAllCategories(data as CategorySearchItem[])
      })
  }, [])

  useEffect(() => {
    const q = catSearchQuery.trim().toLowerCase()
    if (!q) { setSearchResults([]); return }
    setSearchResults(
      allCategories
        .filter(c =>
          c.cat_name?.toLowerCase().includes(q) ||
          c.slug?.toLowerCase().includes(q)
        )
        .slice(0, 12)
    )
  }, [catSearchQuery, allCategories])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleSelectCategory = (uuid: string) => {
    setEffectiveCategory(uuid)
    onCategoryChange?.(uuid)
    setCatSearchQuery('')
    setSearchOpen(false)
  }

  const loadProducts = useCallback(async (catId: string | undefined, reset: boolean) => {
    if (!catId) {
      if (reset) { setProducts(null); setRecievedCategory(null); setHasMore(false); setTotalCount(0); loadedPagesRef.current = 0 }
      return
    }
    const pageNum = reset ? 0 : loadedPagesRef.current
    const result = await fetchProducts(catId, pageNum, PAGE_SIZE)
    const newData = (result.catProducts?.data ?? []) as Database['public']['Tables']['products']['Row'][]
    if (reset) {
      setRecievedCategory((result.category?.data ?? null) as Database['public']['Tables']['categories']['Row'] | null)
      setProducts(newData)
      loadedPagesRef.current = 1
    } else {
      setProducts(prev => [...(prev ?? []), ...newData])
      loadedPagesRef.current = pageNum + 1
    }
    setHasMore(result.hasMore ?? false)
    setTotalCount(result.totalCount ?? 0)
  }, [])

  useEffect(() => {
    loadProducts(effectiveCategory, true)
  }, [effectiveCategory, loadProducts])

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasMore && !isLoadingMore) {
          setIsLoadingMore(true)
          loadProducts(effectiveCategory, false).finally(() => setIsLoadingMore(false))
        }
      },
      { threshold: 0 }
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [hasMore, isLoadingMore, effectiveCategory, loadProducts])

  useEffect(() => {
    if (refetchProduct) {
      setProducts([...(products?.map((product) => product.uuid === refetchProduct.uuid ? refetchProduct : product) || [])])
    }
  },[refetchProduct])

  useEffect(() => {
    if (!products) return;
    
    const sortedProducts = [...products].sort((a, b) => {
      for (const [column, direction] of Object.entries(sortingFns)) {
        const aVal = a[column as keyof typeof a];
        const bVal = b[column as keyof typeof b];
        
        if (aVal === bVal) continue;
        
        if (aVal == null) return direction === 'asc' ? 1 : -1;
        if (bVal == null) return direction === 'asc' ? -1 : 1;
        
        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return direction === 'asc' ? aVal - bVal : bVal - aVal;
        }
        
        if (typeof aVal === 'string' && typeof bVal === 'string') {
          return direction === 'asc' 
            ? aVal.localeCompare(bVal) 
            : bVal.localeCompare(aVal);
        }
      }
      return 0;
    });
    
    // Only update if sorting actually changed the order
    const JSONsorted = JSON.stringify(sortedProducts)
    const JSONcurrent = JSON.stringify(products)
    if (JSONsorted !== JSONcurrent) {
      setProducts(sortedProducts);
    }
  }, [sortingFns, products])

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between bg-gradient-to-r from-blue-50 to-indigo-50 border-b rounded-t-lg">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow">
            <Package className="h-4 w-4 text-white" />
          </div>
          <CardTitle className="text-blue-900">
            Products{recievedCategory ? `: ${recievedCategory.cat_name}` : ""}
            {totalCount > 0 && <span className="text-sm font-normal text-blue-500 ml-2">({totalCount} items)</span>}
          </CardTitle>
        </div>
        <AddProductDialog
          categoryUuid={effectiveCategory}
          onCreated={(product) =>
            setProducts(prev => [...(prev || []), product as Database['public']['Tables']['products']['Row']])
          }
        />
        
        {editingId && (
          <ProductEditDialog
            product={products?.find(p => p.uuid === editingId)}
            open={isEditDialogOpen}
            onOpenChange={(open) => {
              setIsEditDialogOpen(open)
              if (!open) setEditingId(null)
            }}
            onUpdateProduct={(product) => {setRefetchProduct(product)}}
          />
        )}

        <Dialog open={!!deletingProductId} onOpenChange={open => { if (!open) { setDeletingProductId(null); setDeleteError(null) } }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Product</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              This permanently removes the product from the catalogue. This cannot be undone.
            </p>
            {deleteError && <p className="text-sm text-destructive">{deleteError}</p>}
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline" type="button">Cancel</Button>
              </DialogClose>
              <Button
                variant="destructive"
                disabled={isDeleting}
                onClick={async () => {
                  if (!deletingProductId) return
                  setIsDeleting(true)
                  setDeleteError(null)
                  try {
                    const fd = new FormData()
                    fd.append('id', deletingProductId)
                    await deleteProduct(fd)
                    setProducts(prev => prev?.filter(p => p.uuid !== deletingProductId) ?? null)
                    setDeletingProductId(null)
                  } catch (err) {
                    setDeleteError(err instanceof Error ? err.message : 'Delete failed')
                  } finally {
                    setIsDeleting(false)
                  }
                }}
              >
                {isDeleting ? 'Deleting…' : 'Delete'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        <div className="mb-4 relative" ref={searchRef}>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              className="pl-8 pr-8"
              placeholder="Search categories…"
              value={catSearchQuery}
              onChange={e => { setCatSearchQuery(e.target.value); setSearchOpen(true) }}
              onFocus={() => { if (catSearchQuery.trim()) setSearchOpen(true) }}
            />
            {catSearchQuery && (
              <button
                type="button"
                onClick={() => { setCatSearchQuery(''); setSearchOpen(false) }}
                className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {searchOpen && searchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-background border rounded-lg shadow-lg max-h-80 overflow-y-auto">
              {searchResults.map(cat => {
                const parentPath = cat.path?.includes('.')
                  ? cat.path.split('.').slice(0, -1).join('.')
                  : null
                const parent = parentPath
                  ? allCategories.find(c => c.path === parentPath)
                  : null
                const descendants = allCategories.filter(
                  c => c.path?.startsWith(cat.path + '.')
                )
                return (
                  <div
                    key={cat.uuid}
                    className="px-3 py-2.5 hover:bg-muted/50 cursor-pointer border-b last:border-b-0"
                    onClick={() => handleSelectCategory(cat.uuid)}
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">{cat.cat_name}</span>
                      {parent && (
                        <span className="text-[11px] text-muted-foreground">
                          ↳ {parent.cat_name}
                        </span>
                      )}
                    </div>
                    {descendants.length > 0 && (
                      <div
                        className="flex gap-1 mt-1.5 overflow-x-auto pb-0.5"
                        style={{ scrollbarWidth: 'none' }}
                        onClick={e => e.stopPropagation()}
                      >
                        {descendants.map(d => (
                          <button
                            key={d.uuid}
                            type="button"
                            onClick={e => { e.stopPropagation(); handleSelectCategory(d.uuid) }}
                            className="shrink-0 text-[11px] bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full border border-border hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors whitespace-nowrap"
                          >
                            {d.cat_name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
          {searchOpen && catSearchQuery.trim() && searchResults.length === 0 && (
            <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-background border rounded-lg shadow-sm px-3 py-2.5 text-sm text-muted-foreground">
              No categories found
            </div>
          )}
        </div>
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/80">
              <TableHead className="font-semibold">Product</TableHead>
              <TableHead className="font-semibold">SKU</TableHead>
              <TableHead className="font-semibold">
                Price
                <Button variant="ghost" size="sm" className="ml-1 h-6 w-6"
                        onClick={() => {setSortingFns({ 'base_price': sortingFns['base_price'] === 'asc' ? 'desc' : 'asc' })}}
                >
                  <ChevronUp className="h-3 w-3" />
                </Button>
              </TableHead>
              <TableHead className="font-semibold">
                Sale
                <Button variant="ghost" size="sm" className="ml-1 h-6 w-6"
                        onClick={() => {setSortingFns({ 'discount_price': sortingFns['discount_price'] === 'asc' ? 'desc' : 'asc' })}}
                >
                  <ChevronUp className="h-3 w-3" />
                </Button>
              </TableHead>
              <TableHead className="font-semibold">
                Stock
                <Button variant="ghost" size="sm" className="ml-1 h-6 w-6"
                         onClick={() => {setSortingFns({ 'stock_quantity': sortingFns['stock_quantity'] === 'asc' ? 'desc' : 'asc' })}}
                >
                  <ChevronUp className="h-3 w-3" />
                </Button>
              </TableHead>
              <TableHead className="font-semibold">Brand</TableHead>
              <TableHead className="font-semibold">Slug</TableHead>
              <TableHead className="text-right font-semibold">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products && products.length > 0 ? (
              products.map((product, idx) => {
                const stock = product.stock_quantity ?? 0
                const stockColor = stock === 0
                  ? "bg-red-100 text-red-700 border-red-200"
                  : stock <= 5
                  ? "bg-orange-100 text-orange-700 border-orange-200"
                  : "bg-emerald-100 text-emerald-700 border-emerald-200"
                return (
                  <TableRow key={product.uuid} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50/40"}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {product.thumbnail_url ? (
                          <ZoomableImage
                            src={product.thumbnail_url}
                            alt={product.name}
                            className="w-12 h-12 object-cover rounded-lg border border-border shadow-sm shrink-0"
                            fallback={
                              <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-blue-100 to-indigo-100 border border-blue-200 flex items-center justify-center shrink-0">
                                <Package className="h-5 w-5 text-indigo-400" />
                              </div>
                            }
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-blue-100 to-indigo-100 border border-blue-200 flex items-center justify-center shrink-0">
                            <Package className="h-5 w-5 text-indigo-400" />
                          </div>
                        )}
                        <div>
                          <p className="font-medium text-slate-800 text-sm leading-tight">{product.name}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{product.currency_text}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded">{product.sku}</span>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm font-semibold text-blue-700">{product.base_price}{product.currency_text}</span>
                    </TableCell>
                    <TableCell>
                      {product.discount_price ? (
                        <span className="text-sm font-semibold text-emerald-600">{product.discount_price}{product.currency_text}</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${stockColor}`}>
                        {stock}
                      </span>
                    </TableCell>
                    <TableCell>
                      {product.brands ? (
                        <div className="flex items-center gap-2">
                          <BrandLogo slug={(product.brands as any).slug} name={(product.brands as any).brand_name} logoUrl={(product.brands as any).logo_url} size="sm" />
                          <span className="text-sm text-slate-700 font-medium">{(product.brands as any).brand_name}</span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-mono text-slate-500">{product.slug}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" className="hover:bg-indigo-50 hover:text-indigo-600" onClick={() => {
                        setEditingId(product.uuid)
                        setIsEditDialogOpen(true)
                      }}>
                        Edit
                      </Button>
                      <Button variant="ghost" size="sm" className="hover:bg-red-50 hover:text-red-600" onClick={() => {
                        setDeletingProductId(product.uuid)
                        setDeleteError(null)
                      }}>
                        Delete
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })
            ) : (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                  No products loaded yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <div ref={sentinelRef} className="h-2" />
        {isLoadingMore && (
          <div className="flex justify-center py-4">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        )}
        {!hasMore && (products?.length ?? 0) > 0 && (
          <p className="text-center text-xs text-muted-foreground py-3">All {totalCount} products loaded</p>
        )}
      </CardContent>
    </Card>
  )
}

export function ProductEditDialog({
  product,
  open,
  onOpenChange,
  onUpdateProduct,
}: {
  product: Database['public']['Tables']['products']['Row'] | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdateProduct: (product: Database['public']['Tables']['products']['Row']) => void
}) {
  const [isImageDialogOpen, setIsImageDialogOpen] = useState(false)
  const [isBrandDialogOpen, setIsBrandDialogOpen] = useState(false)
  const [productImages, setProductImages] = useState<any[]>([])
  const [thumbnail, setThumbnail] = useState<any>(null)
  const [showProductImages, setShowProductImages] = useState(false)
  const [thumbnailUrl, setThumbnailUrl] = useState<any>()
  const [imagesUrl, setImagesUrl] = useState<string[]>(product?.images_url || [])
  const [brandChange, setBrandChange] = useState<string | null>(null)
  const [removeBrand, setRemoveBrand] = useState<boolean>(false)

  if (!product) return null

  const fetchProductImagesFromDb = async (product: Database['public']['Tables']['products']['Row']) => {
    const images = await getProductImages(product.uuid)
    if (images.length != 0) {
      setProductImages(images)
    } else {
      setProductImages([])
    }
  }

  useEffect(() => {
    if (open) {
      fetchProductImagesFromDb(product)
    }
  }, [open])

  const handleImageUpload = async (url: string, type: 'thumbnail' | 'gallery', file?: File) => {
    const formData = new FormData()
    formData.append('imageType', type)
    formData.append('productId', product?.uuid)
    formData.append('imageUrl', url)
    if (file) {
      formData.append('imageFile', file)
    }
    
    const result = await createProductImage(formData)
    if (type === 'thumbnail') {
      setThumbnailUrl([])
    } else {
      setImagesUrl([...imagesUrl, result.imageUrl])
      setProductImages([...productImages, result.imageUrl])
    }
  }

  const handleThumbnailSubmit = async (file: string) => {
    const formData = new FormData()
    formData.append('imageType', 'thumbnail')
    formData.append('productId', product?.uuid)
    formData.append('imageUrl', file)
    if (typeof file !== 'string') {
      formData.append('imageFile', file)
    }
    
    const result = await selectThumbnail(formData)

    if (result.status == true && result.product) {
      setThumbnailUrl(file)
      onUpdateProduct(result.product)
    }
  }

  const handleUpdateProduct = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const updatedProduct = await updateProduct(formData)
    console.log(updatedProduct)
    onOpenChange(false)
    onUpdateProduct(updatedProduct!)
  }

  const fetchProductImages = async (product: Database['public']['Tables']['products']['Row']) => {
    const images = await getProductImages(product.uuid)

    if (images.length == 0) {
      setIsImageDialogOpen(true)
    } else {
      setShowProductImages(true)
    }

    setProductImages(images)
  }

  const handleBrandSubmit = async (brandUuid: string, _brandName: string) => {
    setBrandChange(brandUuid ?? '')
    setRemoveBrand(brandUuid === '' ? true : false)
    setIsBrandDialogOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Product</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleUpdateProduct} className="space-y-3">
          <input type="hidden" name="id" value={product.uuid} />
          <input type="hidden" name="productBefore" value={JSON.stringify(product)} />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-sm font-medium">Name</label>
              <Input name="name" defaultValue={product.name} placeholder="Product name" required />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">SKU</label>
              <Input name="sku" defaultValue={product.sku || ''} placeholder="SKU" required />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium">Slug</label>
            <Input name="slug" defaultValue={product.slug} placeholder="Slug" required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-sm font-medium">Base Price</label>
              <Input name="base_price" type="number" step="0.01" defaultValue={product.base_price} required />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Discount Price</label>
              <Input name="discount_price" type="number" step="0.01" defaultValue={product.discount_price || ''} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-sm font-medium">Currency</label>
              <Input name="currency_text" defaultValue={product.currency_text || ''} placeholder="e.g., ₮" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Stock Quantity</label>
              <Input name="stock_quantity" type="number" defaultValue={product.stock_quantity || 0} />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium">Brand UUID</label>
            <div className="border rounded-md p-2 flex items-center justify-between">
              {product.brands?.brand_name || ''}
              <Button type="button" size="sm" variant="outline" onClick={() => setIsBrandDialogOpen(true)/* setIsImageDialogOpen(true) */}>
                Change Brand
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-sm font-medium">Images</label>
            
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Thumbnail:</span>
                {product.thumbnail_url && (
                  <ZoomableImage src={product.thumbnail_url} alt="Thumbnail" className="w-16 h-16 object-cover rounded" />
                )}
                <Button type="button" size="sm" variant="outline" onClick={() => fetchProductImages(product)/* setIsImageDialogOpen(true) */}>
                  {product.thumbnail_url ? 'Change' : 'Upload'} Thumbnail
                </Button>
              </div>
              
              <div className="space-y-2">
                <span className="text-sm text-muted-foreground">Product Images:</span>
                {productImages.length > 0 && (
                  <div className="flex gap-2 flex-wrap">
                    {productImages.map((url, idx) => (
                      <ZoomableImage key={idx} src={url} alt={`Gallery ${idx}`} className="w-16 h-16 object-cover rounded" />
                    ))}
                  </div>
                )}
                <Button type="button" size="sm" variant="outline" onClick={() => setIsImageDialogOpen(true)}>
                  Add Gallery Image
                </Button>
              </div>
            </div>

            <input type="hidden" name="remove_brand" value={removeBrand ? 'true' : 'false'} />
            <input type="hidden" name="brand_uuidChange" value={brandChange || ''} />  
            <input type="hidden" name="brand_uuid" value={product.brand_uuid || ''} />
            <input type="hidden" name="thumbnail_url" value={thumbnailUrl?String(thumbnailUrl):''} />
            <input type="hidden" name="images_url" value={JSON.stringify(imagesUrl)} />
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>

        <BrandDialog
          open={isBrandDialogOpen}
          onOpenChange={setIsBrandDialogOpen}
          onSelect={handleBrandSubmit}
          createProductEdgeCase={false}
        />

        <ImageUploadDialog
          open={isImageDialogOpen}
          onOpenChange={setIsImageDialogOpen}
          onUpload={handleImageUpload}
        />

        <ThumbnailDialog
          open={showProductImages}
          onOpenChange={setShowProductImages}
          onSelect={handleThumbnailSubmit}
          productImages={productImages}
        />

      </DialogContent>
    </Dialog>
  )
}

function ThumbnailDialog({
  open,
  onOpenChange,
  onSelect,
  productImages,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (file: string) => void
  productImages: string[]
}) {
  const [imageUrl, setImageUrl] = useState('')
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [previewUrls, setPreviewUrls] = useState<string[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  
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

  const fetchThumbnailFromURL = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (selected) {
      try {
        onSelect(selected)
      } catch (error) {
        console.error('Error fetching image:', error)
      }
    }
    
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Upload Image</DialogTitle>
        </DialogHeader>
        <form onSubmit={fetchThumbnailFromURL} className="space-y-4">

          {productImages.length > 0 && (
            <div className="space-y-1">
              <label className="text-sm font-medium">Preview</label>
              <div 
                className="flex gap-2 flex-wrap"
                onClick={() => console.log('click')}
              >
                {productImages.map((url, idx) => (
                  <img 
                    onClick={() => {setSelected(url)}} 
                    key={idx} 
                    src={url} 
                    alt={`Preview ${idx}`} 
                    className={`w-32 h-32 object-cover rounded border 
                                ${productImages.length > 0 ? 'cursor-pointer' : ''}
                                ${selected === url ? 'border-primary' : ''}`
                              } 
                  />
                ))}
              </div>
            </div>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button disabled={!selected} type="submit">Change Thumbnail</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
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

function BrandDialog({
  open,
  onOpenChange,
  onSelect,
  createProductEdgeCase,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (uuid: string, name: string) => void
  createProductEdgeCase: boolean
}) {
  const [brands, setBrands] = useState<Database['public']['Tables']['brands']['Row'][] | null>([])
  const [brandsLinks, setBrandsLinks] = useState<Database['public']['Tables']['brand_categories']['Row'][] | null>([])
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null)
  const [removeClicked, setRemoveClicked] = useState<boolean>(false)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const result = await fetchBrands()
        const brandsData = [...(result?.data || [])]
        const linksData = [...(result?.links || [])]
        setBrands(brandsData ? brandsData.map((brand) => brand as Database['public']['Tables']['brands']['Row']) : [])
        setBrandsLinks(linksData ? linksData.map((link) => link as Database['public']['Tables']['brand_categories']['Row']) : [])
      } catch (error) {
        console.error(error)
      }
    }
    fetchData()
  }, [])

  const submitProductBrand = async (e: React.FormEvent) => {
    e.preventDefault()

    if (selectedBrand) {
      try {
        const brand = brands?.find(b => b.uuid === selectedBrand)
        onSelect(selectedBrand, brand?.brand_name || '')
      } catch (error) {
        console.error('Error fetching image:', error)
      }
    } else {
      onSelect('', '')
    }
    
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{createProductEdgeCase ? 'Select a brand' : 'Change Brand'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submitProductBrand} className="space-y-4">

          <div>
            <label className="text-xs font-medium text-muted-foreground">
              Link Brands ({selectedBrand ? 1 : 0} selected)
            </label>
            {brands?.length === 0 ? (
              <p className="text-xs text-muted-foreground mt-1">No brands exist yet.</p>
            ) : (
              <div className="mt-1 max-h-36 overflow-y-auto border rounded-md p-2 grid grid-cols-2 gap-1">
                {brands?.map((b) => (
                  <label key={b.uuid} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-muted/50 rounded px-1 py-0.5">
                    <input
                      type="checkbox"
                      disabled={removeClicked}
                      checked={selectedBrand === b.uuid}
                      onChange={() => setSelectedBrand(prev => prev === b.uuid ? null : b.uuid)}
                      className="rounded"
                    />
                    {b.brand_name}
                  </label>
                ))}
                <label key={'RemoveKey'} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-muted/50 rounded px-1 py-0.5">
                  <input
                    type="checkbox"
                    onChange={() => {setSelectedBrand(null); setRemoveClicked(!removeClicked)}}
                    className="rounded"
                  />
                  Remove Brand
                </label>
              </div>
            )}
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button type="submit">Ok</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function buildDescriptionPreview(
  schema: SpecNode[],
  specs: Record<string, unknown>,
  prefix = ''
): string {
  const parts: string[] = []
  for (const node of schema) {
    const fullKey = prefix ? `${prefix}.${node.key}` : node.key
    if (node.type === 'group' && node.children?.length) {
      const child = buildDescriptionPreview(node.children, specs, fullKey)
      if (child) parts.push(child)
    } else {
      const val = specs[fullKey]
      if (val === undefined || val === null || val === '' || val === false) continue
      parts.push(val === true ? `${node.label}: ✓` : `${node.label}: ${val}`)
    }
  }
  return parts.join(' • ')
}

function normalizeSpecSchema(raw: unknown): SpecNode[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw as SpecNode[]
  const obj = raw as Record<string, unknown>
  if (!Array.isArray(obj.attribute_groups)) return []
  return (obj.attribute_groups as Array<{
    group_name?: string
    attributes?: Array<{ key: string; type: string; label: string; required?: boolean; options?: string[] }>
  }>).map(g => ({
    key: (g.group_name ?? 'group').toLowerCase().replace(/\s+/g, '_'),
    label: g.group_name ?? 'Group',
    type: 'group' as const,
    required: false,
    children: (g.attributes ?? []).map(a => ({
      key: a.key,
      label: a.label || a.key,
      type: (['text', 'number', 'boolean'].includes(a.type)
        ? a.type
        : ['dropdown', 'select', 'multi_select'].includes(a.type)
        ? 'select'
        : 'text') as SpecNode['type'],
      required: a.required ?? false,
      options: a.options,
    })),
  }))
}

function AddProductDialog({
  categoryUuid,
  onCreated,
}: {
  categoryUuid: string | undefined
  onCreated: (product: Database['public']['Tables']['products']['Row']) => void
}) {
  const [open, setOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [sku, setSku] = useState('')
  const [basePrice, setBasePrice] = useState('')
  const [discountPrice, setDiscountPrice] = useState('')
  const [currencyText, setCurrencyText] = useState('')
  const [stockQty, setStockQty] = useState('0')

  const [brandUuid, setBrandUuid] = useState<string | null>(null)
  const [brandName, setBrandName] = useState<string | null>(null)
  const [isBrandDialogOpen, setIsBrandDialogOpen] = useState(false)

  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [previewUrls, setPreviewUrls] = useState<string[]>([])
  const [thumbnailIndex, setThumbnailIndex] = useState<number | null>(null)

  const [specs, setSpecs] = useState<Record<string, unknown>>({})
  const [inheritedSchema, setInheritedSchema] = useState<SpecNode[]>([])
  const [specErrors, setSpecErrors] = useState<Record<string, string>>({})

  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')
  const [submitError, setSubmitError] = useState<string | null>(null)

  const toSlug = (n: string) =>
    n.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')

  const handleNameChange = (val: string) => {
    setName(val)
    setSlug(prev => (prev === toSlug(name) ? toSlug(val) : prev))
  }

  const resetForm = () => {
    setName(''); setSlug(''); setSku(''); setBasePrice(''); setDiscountPrice('')
    setCurrencyText(''); setStockQty('0')
    setBrandUuid(null); setBrandName(null)
    previewUrls.forEach(u => URL.revokeObjectURL(u))
    setSelectedFiles([]); setPreviewUrls([]); setThumbnailIndex(null)
    setSpecs({}); setInheritedSchema([]); setSpecErrors({})
    setTags([]); setTagInput(''); setSubmitError(null)
  }

  useEffect(() => {
    if (!open || !categoryUuid) return
    fetchCategoryLineageSpecs(categoryUuid).then(ancestors => {
      const merged = mergeSpecSchemas(ancestors.map(a => normalizeSpecSchema(a.spec_schema)))
      setInheritedSchema(merged)
      setSpecs({})
    })
  }, [open, categoryUuid])

  const descriptionPreview = buildDescriptionPreview(inheritedSchema, specs)

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    previewUrls.forEach(u => URL.revokeObjectURL(u))
    setSelectedFiles(files)
    setPreviewUrls(files.map(f => URL.createObjectURL(f)))
    setThumbnailIndex(null)
  }

  const addTag = (val: string) => {
    const t = val.trim().toLowerCase()
    if (t) setTags(prev => prev.includes(t) ? prev : [...prev, t])
    setTagInput('')
  }

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(tagInput) }
    else if (e.key === 'Backspace' && !tagInput) setTags(prev => prev.slice(0, -1))
  }

  const handleBrandSelect = (uuid: string, bName: string) => {
    setBrandUuid(uuid)
    setBrandName(bName)
    setIsBrandDialogOpen(false)
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const errors = validateSpecs(inheritedSchema, specs)
    if (Object.keys(errors).length > 0) { setSpecErrors(errors); return }

    const fd = new FormData()
    fd.set('name', name)
    fd.set('slug', slug)
    if (sku) fd.set('sku', sku)
    fd.set('base_price', basePrice)
    if (discountPrice) fd.set('discount_price', discountPrice)
    if (currencyText) fd.set('currency_text', currencyText)
    fd.set('stock_quantity', stockQty)
    if (brandUuid) fd.set('brand_uuid', brandUuid)
    if (categoryUuid) fd.set('category_uuid', categoryUuid)
    fd.set('tags', JSON.stringify(tags))
    fd.set('specs', JSON.stringify(specs))
    if (thumbnailIndex !== null) fd.set('thumbnail_index', String(thumbnailIndex))
    selectedFiles.forEach(f => fd.append('images', f))

    setIsLoading(true)
    setSubmitError(null)
    try {
      const product = await createProduct(fd)
      onCreated(product as Database['public']['Tables']['products']['Row'])
      setOpen(false)
      resetForm()
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to create product')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={o => { setOpen(o); if (!o) resetForm() }}>
        <DialogTrigger asChild>
          <Button size="sm">+ Add Product</Button>
        </DialogTrigger>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Product</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-5">

            <div className="space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Basic Info</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-sm font-medium">Name *</label>
                  <Input value={name} onChange={e => handleNameChange(e.target.value)} placeholder="Product name" required />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Slug *</label>
                  <Input value={slug} onChange={e => setSlug(e.target.value)} placeholder="product-slug" required />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-sm font-medium">SKU</label>
                  <Input value={sku} onChange={e => setSku(e.target.value)} placeholder="SKU-001" />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Stock</label>
                  <Input value={stockQty} onChange={e => setStockQty(e.target.value)} type="number" min="0" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-sm font-medium">Base Price *</label>
                  <Input value={basePrice} onChange={e => setBasePrice(e.target.value)} type="number" step="0.01" min="0" required />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Discount Price</label>
                  <Input value={discountPrice} onChange={e => setDiscountPrice(e.target.value)} type="number" step="0.01" min="0" />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Currency</label>
                  <Input value={currencyText} onChange={e => setCurrencyText(e.target.value)} placeholder="" />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Brand <span className="font-normal normal-case opacity-60">(optional)</span>
              </p>
              <div className="flex items-center gap-2 border rounded-md px-3 py-2">
                <span className="text-sm flex-1 text-muted-foreground">{brandName ?? 'No brand selected'}</span>
                <Button type="button" size="sm" variant="outline" onClick={() => setIsBrandDialogOpen(true)}>
                  {brandUuid ? 'Change' : 'Select'} Brand
                </Button>
                {brandUuid && (
                  <Button type="button" size="icon" variant="ghost" className="h-7 w-7"
                    onClick={() => { setBrandUuid(null); setBrandName(null) }}>✕</Button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Images <span className="font-normal normal-case opacity-60">(optional — click to set thumbnail)</span>
              </p>
              <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handleFileSelect} />
              <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                {selectedFiles.length > 0 ? `${selectedFiles.length} file(s) selected — Change` : 'Upload Images'}
              </Button>
              {previewUrls.length > 0 && (
                <div className="flex gap-2 flex-wrap mt-1">
                  {previewUrls.map((url, idx) => (
                    <div key={idx} className="relative cursor-pointer"
                      onClick={() => setThumbnailIndex(idx === thumbnailIndex ? null : idx)}>
                      <img src={url} alt={`Preview ${idx}`}
                        className={`w-20 h-20 object-cover rounded border-2 transition-colors ${
                          thumbnailIndex === idx ? 'border-primary' : 'border-border'
                        }`} />
                      {thumbnailIndex === idx && (
                        <span className="absolute bottom-0 inset-x-0 bg-primary/80 text-primary-foreground text-[9px] text-center py-0.5 rounded-b">
                          Thumbnail
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {inheritedSchema.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Specifications</p>
                <SpecFieldsEditor schema={inheritedSchema} value={specs} onChange={setSpecs} errors={specErrors} />
                {descriptionPreview && (
                  <div className="mt-2 rounded-md border border-dashed border-muted-foreground/30 bg-muted/30 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Description preview</p>
                    <p className="text-xs text-foreground/80 leading-relaxed">{descriptionPreview}</p>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tags *</p>
              <div
                className="flex flex-wrap gap-1 min-h-[36px] border rounded-md px-2 py-1.5 focus-within:ring-1 focus-within:ring-ring cursor-text"
                onClick={() => document.getElementById('add-product-tag-input')?.focus()}
              >
                {tags.map(tag => (
                  <span key={tag} className="flex items-center gap-1 bg-secondary text-secondary-foreground text-xs px-2 py-0.5 rounded-full">
                    {tag}
                    <button type="button" className="leading-none hover:text-destructive"
                      onClick={e => { e.stopPropagation(); setTags(prev => prev.filter(t => t !== tag)) }}>×</button>
                  </span>
                ))}
                <input
                  id="add-product-tag-input"
                  className="flex-1 min-w-[100px] bg-transparent text-sm outline-none"
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyDown={handleTagKeyDown}
                  onBlur={() => { if (tagInput.trim()) addTag(tagInput) }}
                  placeholder={tags.length === 0 ? 'Type and press Enter or comma…' : ''}
                />
              </div>
              <p className="text-xs text-muted-foreground">Contributes to search_vector — required for full-text search</p>
            </div>

            {submitError && (
              <p className="text-sm text-destructive rounded-md bg-destructive/10 px-3 py-2">{submitError}</p>
            )}

            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline" onClick={resetForm}>Cancel</Button>
              </DialogClose>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? 'Creating…' : 'Create Product'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <BrandDialog open={isBrandDialogOpen} onOpenChange={setIsBrandDialogOpen} onSelect={handleBrandSelect} createProductEdgeCase={true} />
    </>
  )
}

function ZoomableImage({
  src,
  alt,
  className,
  fallback,
}: {
  src: string
  alt: string
  className?: string
  fallback?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [hasError, setHasError] = useState(false)

  if (hasError) return <>{fallback ?? null}</>

  return (
    <>
      <img
        src={src}
        alt={alt}
        className={`${className ?? ""} cursor-zoom-in`}
        onClick={(e) => { e.stopPropagation(); setOpen(true) }}
        onError={() => setHasError(true)}
      />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl bg-black/90 border-slate-700 p-4 flex items-center justify-center [&>button]:text-white [&>button]:opacity-80 [&>button]:hover:opacity-100">
          <img
            src={src}
            alt={alt}
            className="max-w-full max-h-[85vh] object-contain rounded cursor-zoom-out"
            onClick={() => setOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}

function ProductDeleteForm({ id }: { id: string }) {
  return (
    <form action={deleteProduct} className="inline">
      <input type="hidden" name="id" value={id} />
      <Button variant="destructive" size="sm" type="submit">
        Delete
      </Button>
    </form>
  )
}
