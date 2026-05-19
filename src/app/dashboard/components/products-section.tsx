"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose,
} from "@/components/ui/dialog"
import { createProduct, updateProduct, deleteProduct, fetchProducts, createProductImage } from "../actions"
import { Database } from "@/types/supabase"

export function ProductsSection({ selectedCategory }: { selectedCategory: string | undefined }) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [recievedCategory, setRecievedCategory] = useState<Database['public']['Tables']['categories']['Row'] | null>(null)

  const [categoryFilter, setCategoryFilter] = useState<Database['public']['Tables']['categories']['Row'][] | null>(null)
  const [products, setProducts] = useState<Database['public']['Tables']['products']['Row'][] | null>(null)

  useEffect(() => {
    const categoryProducts = async () => {
      const result = await fetchProducts(selectedCategory);
      const productsData = [...(result.catProducts?.data || [])];
      const categoryData = result.category?.data ? [result.category.data] : [];
      setRecievedCategory(categoryData.length > 0 ? categoryData[0] as Database['public']['Tables']['categories']['Row'] : null)
      setProducts(productsData.map((product) => product as Database['public']['Tables']['products']['Row']))
    };
    categoryProducts();
  }, [selectedCategory]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Products: {recievedCategory && `(${recievedCategory.cat_name})`}</CardTitle>
        <Dialog>
          <DialogTrigger asChild>
            <Button size="sm">+ Add Product</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Product</DialogTitle>
            </DialogHeader>
            <form action={createProduct} className="space-y-3">
              <Input name="name" placeholder="Product name" required />
              <Input name="sku" placeholder="SKU" required />
              <Input name="price" type="number" step="0.01" placeholder="Price" required />
              <Input name="stock" type="number" placeholder="Stock quantity" required />
              <Input name="brand_id" placeholder="Brand ID" />
              <Input name="category_id" placeholder="Category ID" />
              <Input name="description" placeholder="Description" />
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <Button type="submit">Create</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
        
        {editingId && (
          <ProductEditDialog
            product={products?.find(p => p.uuid === editingId)}
            open={isEditDialogOpen}
            onOpenChange={(open) => {
              setIsEditDialogOpen(open)
              if (!open) setEditingId(null)
            }}
          />
        )}
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Base Price</TableHead>
              <TableHead>Discount Price</TableHead>
              <TableHead>Currency</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead>Brand UUID</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead>Thumbnail</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products && products.length > 0 ? (
              products.map((product) => (
                <TableRow key={product.uuid}>
                  <TableCell>{product.name}</TableCell>
                  <TableCell>{product.sku}</TableCell>
                  <TableCell>{product.base_price}</TableCell>
                  <TableCell>{product.discount_price}</TableCell>
                  <TableCell>{product.currency_text}</TableCell>
                  <TableCell>{product.stock_quantity}</TableCell>
                  <TableCell>{product.brands?.brand_name ?? 'Null'}</TableCell>
                  <TableCell>{product.slug}</TableCell>
                  <TableCell>
                    {product.thumbnail_url ? (
                      <img 
                        src={product.thumbnail_url} 
                        alt={product.name} 
                        className="w-12 h-12 object-cover rounded"
                      />
                    ) : (
                      <span className="text-muted-foreground">No image</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => {
                      setEditingId(product.uuid)
                      setIsEditDialogOpen(true)
                    }}>
                      Edit
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => {
                      //deleteProduct(product.uuid)
                      console.log('delete', product.uuid)
                    }}>
                      Delete
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={10} className="h-24 text-center text-muted-foreground">
                  No products loaded yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

export function ProductEditDialog({
  product,
  open,
  onOpenChange,
}: {
  product: Database['public']['Tables']['products']['Row'] | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [isImageDialogOpen, setIsImageDialogOpen] = useState(false)
  const [thumbnailUrl, setThumbnailUrl] = useState(product?.thumbnail_url || '')
  const [imagesUrl, setImagesUrl] = useState<string[]>(product?.images_url || [])

  if (!product) return null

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
      setThumbnailUrl(result.imageUrl)
    } else {
      setImagesUrl([...imagesUrl, result.imageUrl])
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Product</DialogTitle>
        </DialogHeader>
        <form action={updateProduct} className="space-y-3">
          <input type="hidden" name="id" value={product.uuid} />
          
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
            <Input name="brand_uuid" defaultValue={product.brand_uuid || ''} placeholder="Brand UUID" />
          </div>

          <div className="space-y-3">
            <label className="text-sm font-medium">Images</label>
            
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Thumbnail:</span>
                {thumbnailUrl && (
                  <img src={thumbnailUrl} alt="Thumbnail" className="w-16 h-16 object-cover rounded" />
                )}
                <Button type="button" size="sm" variant="outline" onClick={() => setIsImageDialogOpen(true)}>
                  {thumbnailUrl ? 'Change' : 'Upload'} Thumbnail
                </Button>
              </div>
              
              <div className="space-y-2">
                <span className="text-sm text-muted-foreground">Gallery Images:</span>
                {imagesUrl.length > 0 && (
                  <div className="flex gap-2 flex-wrap">
                    {imagesUrl.map((url, idx) => (
                      <img key={idx} src={url} alt={`Gallery ${idx}`} className="w-16 h-16 object-cover rounded" />
                    ))}
                  </div>
                )}
                <Button type="button" size="sm" variant="outline" onClick={() => setIsImageDialogOpen(true)}>
                  Add Gallery Image
                </Button>
              </div>
            </div>

            <input type="hidden" name="thumbnail_url" value={thumbnailUrl} />
            <input type="hidden" name="images_url" value={JSON.stringify(imagesUrl)} />
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>

        <ImageUploadDialog
          open={isImageDialogOpen}
          onOpenChange={setIsImageDialogOpen}
          onUpload={handleImageUpload}
        />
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
            <label className="text-sm font-medium">Image Type</label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={uploadType === 'thumbnail' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setUploadType('thumbnail')}
              >
                Thumbnail
              </Button>
              <Button
                type="button"
                variant={uploadType === 'gallery' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setUploadType('gallery')}
              >
                Gallery
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Upload Method</label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={uploadMethod === 'url' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setUploadMethod('url')
                  setSelectedFiles([])
                  setPreviewUrls([])
                }}
              >
                URL
              </Button>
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

export function ProductDeleteForm({ id }: { id: string }) {
  return (
    <form action={deleteProduct} className="inline">
      <input type="hidden" name="id" value={id} />
      <Button variant="destructive" size="sm" type="submit">
        Delete
      </Button>
    </form>
  )
}
