'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@/types/supabase';

// ─── Products ────────────────────────────────────────────────────────────────
export async function fetchProducts(selectedCategory?: string, page = 0, pageSize = 30) {
  const supabase = await createClient()

  if (!selectedCategory) {
    return { category: null, catProducts: null, hasMore: false, totalCount: 0 };
  }

  const cat = await supabase.from('categories')
    .select('*')
    .eq('uuid', selectedCategory)
    .single()

  if (!cat.data) return { category: null, catProducts: null, hasMore: false, totalCount: 0 };

  const catPath = cat.data.path as string | null
  const from = page * pageSize

  let query = supabase.from('products')
    .select('*, brands(brand_name, slug, logo_url)', { count: 'exact' })

  if (catPath) {
    query = query.or(`category_path.eq.${catPath},category_path.like.${catPath}.%`)
  }

  const products = await query.range(from, from + pageSize - 1)

  const totalCount = products.count ?? 0
  return {
    category: cat,
    catProducts: products,
    hasMore: from + pageSize < totalCount,
    totalCount,
  };
}

export async function fetchCategoryLineageSpecs(categoryUuid: string) {
  const supabase = await createClient()

  const { data: cat } = await supabase
    .from('categories')
    .select('path, spec_schema')
    .eq('uuid', categoryUuid)
    .single()

  if (!cat?.path) return []

  const pathStr = cat.path as string
  const pathParts = pathStr.split('.')
  const ancestorPaths = pathParts.map((_, i) => pathParts.slice(0, i + 1).join('.'))

  const { data: ancestors } = await supabase
    .from('categories')
    .select('spec_schema, level, cat_name')
    .in('path', ancestorPaths)
    .order('level')

  return ancestors || []
}

type SpecNodeLike = {
  key: string
  label: string
  type: string
  required: boolean
  options?: string[]
  children?: SpecNodeLike[]
}

function normalizeSchemaForServer(raw: unknown): SpecNodeLike[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw as SpecNodeLike[]
  const obj = raw as Record<string, unknown>
  if (!Array.isArray(obj.attribute_groups)) return []
  return (obj.attribute_groups as Array<{ group_name?: string; attributes?: SpecNodeLike[] }>)
    .flatMap(g => g.attributes ?? [])
}

function generateDescription(
  schema: SpecNodeLike[],
  specs: Record<string, unknown>,
  prefix = ''
): string {
  const parts: string[] = []
  for (const node of schema) {
    const fullKey = prefix ? `${prefix}.${node.key}` : node.key
    if (node.type === 'group' && node.children?.length) {
      const child = generateDescription(node.children, specs, fullKey)
      if (child) parts.push(child)
    } else {
      const val = specs[fullKey]
      if (val === undefined || val === null || val === '' || val === false) continue
      parts.push(val === true ? `${node.label}: ✓` : `${node.label}: ${val}`)
    }
  }
  return parts.join(' • ')
}

export async function createProduct(formData: FormData) {
  const supabase = await createClient()

  const name = formData.get('name') as string
  const slug = formData.get('slug') as string
  const sku = (formData.get('sku') as string) || null
  const base_price = parseFloat(formData.get('base_price') as string)
  const discount_price = formData.get('discount_price')
    ? parseFloat(formData.get('discount_price') as string)
    : null
  const currency_text = (formData.get('currency_text') as string) || ''
  const stock_quantity = parseInt(formData.get('stock_quantity') as string) || 0
  const brand_uuid = (formData.get('brand_uuid') as string) || null
  const category_uuid = (formData.get('category_uuid') as string) || null
  const tags_raw = formData.get('tags') as string | null
  const specs_raw = formData.get('specs') as string | null
  const thumbnail_index_raw = formData.get('thumbnail_index') as string | null

  const tags: string[] = tags_raw ? JSON.parse(tags_raw) : []
  const specs: Record<string, unknown> = specs_raw ? JSON.parse(specs_raw) : {}

  let category_path: string | null = null
  let category_path_string: string | null = null

  if (category_uuid) {
    const { data: cat } = await supabase
      .from('categories')
      .select('path, path_string')
      .eq('uuid', category_uuid)
      .single()
    category_path = (cat?.path as string) || null
    category_path_string = cat?.path_string || null
  }

  // Build description from inherited spec schema + filled specs
  let description: string | null = null
  if (category_uuid) {
    const ancestors = await fetchCategoryLineageSpecs(category_uuid)
    const mergedSchema = ancestors
      .flatMap(a => normalizeSchemaForServer(a.spec_schema))
      .reduce((acc: SpecNodeLike[], node) => {
        if (!acc.find(n => n.key === node.key)) acc.push(node)
        return acc
      }, [])
    const desc = generateDescription(mergedSchema, specs)
    if (desc) description = desc
  }

  const productUuid = crypto.randomUUID()
  const imageFiles = formData.getAll('images') as File[]
  const uploadedUrls: string[] = []

  for (const file of imageFiles) {
    if (!file || file.size === 0) continue
    const ext = file.name.split('.').pop() || 'jpg'
    const filePath = `products/${productUuid}/${Date.now()}-${Math.random().toString(36).slice(7)}.${ext}`
    const { error: uploadErr } = await supabase.storage
      .from('product_images')
      .upload(filePath, file, { upsert: true })
    if (!uploadErr) {
      const { data: { publicUrl } } = supabase.storage
        .from('product_images')
        .getPublicUrl(filePath)
      uploadedUrls.push(publicUrl)
    }
  }

  const thumbnailUrl =
    thumbnail_index_raw !== null
      ? (uploadedUrls[parseInt(thumbnail_index_raw)] ?? null)
      : null

  const { data, error } = await supabase
    .from('products')
    .insert({
      uuid: productUuid,
      name,
      slug,
      sku,
      base_price,
      discount_price,
      currency_text,
      stock_quantity,
      brand_uuid,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      category_path: category_path as any,
      category_path_string,
      specs,
      description,
      tags: tags.length > 0 ? tags : null,
      thumbnail_url: thumbnailUrl,
      images_url: uploadedUrls.length > 0 ? uploadedUrls : null,
    })
    .select(`*, brands(brand_name, slug, logo_url)`)
    .single()

  if (error) throw new Error(error.message)

  revalidatePath('/dashboard')
  return data
}

export async function createProductImage(formData: FormData) {

  const supabase = await createClient()

  // Extract image data from FormData
  const imageType = formData.get('imageType') as 'thumbnail' | 'gallery'
  const productId = formData.get('productId') as string
  const imageUrl = formData.get('imageUrl') as string | null
  const imageFile = formData.get('imageFile') as File | null
  
  let finalImageUrl: string | null = null
  
    // If file is provided, upload to Supabase Storage
    const fileExt = imageFile?.name.split('.').pop()
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`
    const filePath = `products/${productId}/${fileName}`
    
    // Upload file to Supabase Storage bucket 'products'
    try {

      const { data: uploadData, error: uploadError } = await supabase.storage
      .from('product_images')
      .upload(filePath, imageFile!, { 
        upsert: true
      })
    
      if (uploadError) {
        console.error('Error uploading image:', uploadError)
        throw new Error(`Failed to upload image: ${uploadError.message}`)
      }
    } catch (error) {
      console.error('Error uploading image:', error)
      throw new Error(`Failed to upload image: ${error}`)
    }
    
    // Get public URL for the uploaded file
    const { data: { publicUrl } } = supabase.storage
      .from('product_images')
      .getPublicUrl(filePath)
    
    finalImageUrl = publicUrl
  
  if (!finalImageUrl) {
    throw new Error('No image URL or file provided')
  }
  
  // Update product record with the new image URL
  if (imageType === 'thumbnail') {
    const { error: updateError } = await supabase
      .from('products')
      .update({ thumbnail_url: finalImageUrl })
      .eq('uuid', productId)
    
    if (updateError) {
      console.error('Error updating product thumbnail:', updateError)
      throw new Error(`Failed to update product thumbnail: ${updateError.message}`)
    }
  } else {
    // For gallery images, append to existing images_url array
    const { data: product } = await supabase
      .from('products')
      .select('images_url')
      .eq('uuid', productId)
      .single()
    
    const currentImages = product?.images_url || []
    const updatedImages = [...currentImages, finalImageUrl]
    
    const { error: updateError } = await supabase
      .from('products')
      .update({ images_url: updatedImages })
      .eq('uuid', productId)
    
    if (updateError) {
      console.error('Error updating product gallery:', updateError)
      throw new Error(`Failed to update product gallery: ${updateError.message}`)
    }
  }
  
  revalidatePath('/dashboard')
  return { success: true, imageUrl: finalImageUrl }
}

export async function getProductImages(productId: string) {

  const supabase = await createClient()

  const { data: files } = await supabase.storage
    .from('product_images')
    .list(`products/${productId}`)
  
  if (!files || files.length === 0) {
    return []
  }

  // Convert file metadata to public URLs
  const urls = files.map(file => {
    const { data: { publicUrl } } = supabase.storage
      .from('product_images')
      .getPublicUrl(`products/${productId}/${file.name}`)
    return publicUrl
  })
  
  return urls
}

export async function selectThumbnail(formData: FormData) {

  const imageType = formData.get('imageType') as 'thumbnail' | 'gallery'
  const productId = formData.get('productId') as string
  const imageUrl = formData.get('imageUrl') as string | null
  const imageFile = formData.get('imageFile') as File | null
  const supabase = await createClient()

  try {
    const { data: product } = await supabase
    .from('products')
    .update({
      thumbnail_url: imageUrl,
    })
    .eq('uuid', productId)
    .select('*')
    .single()

    return { status: true, product: product }
  } catch (e) {
    return { status: false }
  }
}

export async function updateProduct(formData: FormData) {
  const supabase = await createClient()

  const productBefore = JSON.parse(formData.get('productBefore') as string) as Database['public']['Tables']['products']['Row']

  const id = formData.get('id') as string
  const name = formData.get('name') as string
  const sku = formData.get('sku') as string
  const slug = formData.get('slug') as string
  const base_price = formData.get('base_price') as string
  const discount_price = formData.get('discount_price') as string | null
  const currency_text = formData.get('currency_text') as string | null
  const stock_quantity = formData.get('stock_quantity') as string
  const brand_uuid = (formData.get('brand_uuid') as string) || null
  const brand_uuidChange = (formData.get('brand_uuidChange') as string) || null
  const remove_brand = (formData.get('remove_brand') as string) || null

  // Check if any values changed
  const hasChanges = 
    name !== productBefore.name ||
    sku !== productBefore.sku ||
    slug !== productBefore.slug ||
    parseFloat(base_price) !== productBefore.base_price ||
    (discount_price ? parseFloat(discount_price) : null) !== productBefore.discount_price ||
    currency_text !== productBefore.currency_text ||
    parseInt(stock_quantity) !== productBefore.stock_quantity ||
    brand_uuid !== productBefore.brand_uuid ||
    brand_uuidChange !== brand_uuid

    if (!hasChanges) {
    return 
  }

  const { data, error } = await supabase
    .from('products')
    .update({
      name: name,
      sku: sku,
      slug: slug,
      base_price: parseFloat(base_price),
      discount_price: discount_price ? parseFloat(discount_price) : null,
      currency_text: currency_text,
      stock_quantity: parseInt(stock_quantity),
      brand_uuid: remove_brand === 'true' ? null : brand_uuidChange !== null ? brand_uuidChange : brand_uuid,
    })
    .eq('uuid', id)
    .select(`
      *,
      brands!inner (
        brand_name,
        slug,
        logo_url
      )
    `)
    .maybeSingle()

  if (error) throw new Error(error.message)
  revalidatePath('/dashboard')
  return data
  
}

export async function fetchOrders() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .order('created_at', { ascending: true })

  if (error) throw new Error(error.message)
  return data
}

export async function fetchOrdersWithProfiles() {
  const supabase = await createClient()

  const { data: orders, error: ordersErr } = await supabase
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false })

  if (ordersErr) throw new Error(ordersErr.message)
  if (!orders || orders.length === 0) return []

  const userUuids = [...new Set(orders.map(o => o.user_uuid))]
  const { data: profiles } = await supabase
    .from('profiles')
    .select('uuid, name, surname, phone_number')
    .in('uuid', userUuids)

  const profileMap = Object.fromEntries((profiles ?? []).map(p => [p.uuid, p]))

  return orders.map(order => ({
    ...order,
    profiles: profileMap[order.user_uuid] ?? null,
  }))
}

export async function fetchOrderItemsByOrder(orderUuid: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('order_items')
    .select(`
      *,
      products (
        name,
        sku,
        thumbnail_url
      )
    `)
    .eq('order_uuid', orderUuid)
    .order('created_at', { ascending: true })

  if (error) throw new Error(error.message)
  return data ?? []
}

export async function updateOrderWithAudit({
  orderUuid,
  actionType,
  reason,
  changes,
  metadata = {},
}: {
  orderUuid: string
  actionType: string
  reason: string
  changes: Record<string, unknown>
  metadata?: Record<string, unknown>
}) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: currentOrder, error: fetchErr } = await supabase
    .from('orders')
    .select('*')
    .eq('uuid', orderUuid)
    .single()

  if (fetchErr || !currentOrder) throw new Error('Order not found')

  let updatedOrder = currentOrder

  if (Object.keys(changes).length > 0) {
    const { data: updated, error: updateErr } = await supabase
      .from('orders')
      .update(changes)
      .eq('uuid', orderUuid)
      .select('*')
      .single()

    if (updateErr) throw new Error(updateErr.message)
    updatedOrder = updated!
  }

  const { error: auditErr } = await supabase
    .from('order_audit_log')
    .insert({
      order_uuid: orderUuid,
      changed_by: user.id,
      action_type: actionType,
      reason,
      previous_snapshot: currentOrder,
      new_snapshot: updatedOrder,
      metadata,
    })

  if (auditErr) throw new Error(auditErr.message)

  revalidatePath('/dashboard')
  return updatedOrder
}

export async function createOrderItemAuditEntry({
  orderItemUuid,
  orderUuid,
  actionType,
  reason,
  metadata = {},
}: {
  orderItemUuid: string
  orderUuid: string
  actionType: string
  reason: string
  metadata?: Record<string, unknown>
}) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: currentItem, error: fetchErr } = await supabase
    .from('order_items')
    .select('*')
    .eq('uuid', orderItemUuid)
    .single()

  if (fetchErr || !currentItem) throw new Error('Order item not found')

  const { error } = await supabase
    .from('order_items_audit_log')
    .insert({
      order_item_uuid: orderItemUuid,
      order_uuid: orderUuid,
      changed_by: user.id,
      action_type: actionType,
      previous_snapshot: currentItem,
      reason,
      metadata,
    })

  if (error) throw new Error(error.message)

  revalidatePath('/dashboard')
}

export async function fetchOrderAuditLog(orderUuid: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('order_audit_log')
    .select('*')
    .eq('order_uuid', orderUuid)
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  return data ?? []
}

export async function fetchOrderItemAuditLog(orderItemUuid: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('order_items_audit_log')
    .select('*')
    .eq('order_item_uuid', orderItemUuid)
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  return data ?? []
}

export async function deleteProduct(formData: FormData) {
  const id = formData.get('id') as string
  if (!id) throw new Error('Product UUID required')

  const supabase = await createClient()

  const { error } = await supabase
    .from('products')
    .delete()
    .eq('uuid', id)

  if (error) throw new Error(error.message)
  revalidatePath('/dashboard')
}

// ─── Orders ──────────────────────────────────────────────────────────────────
export async function createOrder(formData: FormData) {
  // TODO: implement
}

export async function updateOrder(formData: FormData) {
  // TODO: implement
}

export async function deleteOrder(formData: FormData) {
  // TODO: implement
}

// ─── Order Items ─────────────────────────────────────────────────────────────
export async function createOrderItem(formData: FormData) {
  // TODO: implement
}

export async function updateOrderItem(formData: FormData) {
  // TODO: implement
}

export async function deleteOrderItem(formData: FormData) {
  // TODO: implement
}

// ─── Categories ──────────────────────────────────────────────────────────────
export async function createCategory(formData: FormData) {
  const supabase = await createClient()

  const cat_name = formData.get('cat_name') as string
  const full_slug = formData.get('full_slug') as string || null
  const slug = formData.get('slug') as string
  const parent_uuid = (formData.get('parent_uuid') as string) || null
  const icon_url = (formData.get('icon_url') as string) || null
  const spec_schema_raw = formData.get('spec_schema') as string | null
  const brand_uuids_raw = formData.get('brand_uuids') as string | null

  let path = slug
  let path_string = cat_name
  let level = 0

  if (parent_uuid) {
    const { data: parent } = await supabase
      .from('categories')
      .select('path, path_string, level')
      .eq('uuid', parent_uuid)
      .single()

    if (parent) {
      path = parent.path ? `${parent.path}.${slug}` : slug
      path_string = parent.path_string
        ? `${parent.path_string}.${slug}`
        : slug
      level = (parent.level ?? 0) + 1
    } 
  } else {
    path = slug
    path_string = slug
    level = 1
  }

  console.log(full_slug, cat_name, path, path_string, level)

  const spec_schema = spec_schema_raw ? JSON.parse(spec_schema_raw) : null

  const { data: category, error } = await supabase
    .from('categories')
    .insert({
      cat_name,
      slug: parent_uuid ? full_slug : slug,
      path,
      path_string,
      level,
      icon_url,
      spec_schema,
    })
    .select('uuid')
    .single()

  if (error) throw new Error(error.message)

  if (brand_uuids_raw && category) {
    const brand_uuids: string[] = JSON.parse(brand_uuids_raw)
    if (brand_uuids.length > 0) {
      const links = brand_uuids.map((brand_id) => ({
        brand_id,
        category_id: category.uuid,
      }))
      const { error: linkErr } = await supabase
        .from('brand_categories')
        .insert(links)
      if (linkErr) throw new Error(linkErr.message)
    }
  }

  revalidatePath('/dashboard')
}

export async function updateCategory(formData: FormData) {
  const supabase = await createClient()

  const uuid = formData.get('uuid') as string
  const cat_name = formData.get('cat_name') as string
  const slug = formData.get('slug') as string
  const fullSlug = formData.get('full_slug') as string
  const parent_uuid = (formData.get('parent_uuid') as string) || null
  const icon_url = (formData.get('icon_url') as string) || null
  const spec_schema_raw = formData.get('spec_schema') as string | null
  const brand_uuids_raw = formData.get('brand_uuids') as string | null

  let path = slug
  let path_string = cat_name
  let level = 0

  if (parent_uuid) {
    const { data: parent } = await supabase
      .from('categories')
      .select('path, path_string, level')
      .eq('uuid', parent_uuid)
      .single()

    if (parent) {
      path = parent.path ? `${parent.path}.${slug}` : slug
      path_string = parent.path_string
        ? `${parent.path_string}.${slug}`
        : slug
      level = (parent.level ?? 0) + 1
    }
  } else {
    path = slug
    path_string = slug
    level = 1
  }

  const spec_schema = spec_schema_raw ? JSON.parse(spec_schema_raw) : null
  
  const { error } = await supabase
    .from('categories')
    .update({
      cat_name,
      slug: fullSlug,
      path,
      path_string,
      level,
      icon_url,
      spec_schema,
    })
    .eq('uuid', uuid)

  if (error) throw new Error(error.message)

  // Rebuild brand_categories links
  await supabase.from('brand_categories').delete().eq('category_id', uuid)

  if (brand_uuids_raw) {
    const brand_uuids: string[] = JSON.parse(brand_uuids_raw)
    if (brand_uuids.length > 0) {
      const links = brand_uuids.map((brand_id) => ({
        brand_id,
        category_id: uuid,
      }))
      const { error: linkErr } = await supabase
        .from('brand_categories')
        .insert(links)
      if (linkErr) throw new Error(linkErr.message)
    }
  }

  // Update children paths if this category is a parent
  const { data: children } = await supabase
    .from('categories')
    .select('uuid, slug, cat_name, path, level')
    .like('path', `${path}.%`)

  if (children && children.length > 0) {
    for (const child of children) {
      const oldParentPath = child.path?.substring(
        0,
        child.path.lastIndexOf('.')
      )
      if (oldParentPath !== undefined) {
        const newChildPath = child.path?.replace(oldParentPath, path) ?? null
        const newChildPathString = newChildPath
          ? newChildPath
              .split('.')
              .map(
                (seg: string) =>
                  children.find((c) => c.slug === seg)?.cat_name ?? seg
              )
              .join('.')
          : null
        await supabase
          .from('categories')
          .update({
            path: newChildPath,
            path_string: newChildPathString,
          })
          .eq('uuid', child.uuid)
      }
    }
  }

  revalidatePath('/dashboard')
}

export async function deleteCategory(formData: FormData) {
  const supabase = await createClient()
  const uuid = formData.get('uuid') as string

  await supabase.from('brand_categories').delete().eq('category_id', uuid)

  const { error } = await supabase.from('categories').delete().eq('uuid', uuid)
  if (error) throw new Error(error.message)

  revalidatePath('/dashboard')
}

// ─── Brands ──────────────────────────────────────────────────────────────────
export async function fetchBrands() {
  const supabase = await createClient()

  try {
    const [brandRes, linkRes] = await Promise.all([
      supabase.from("brands").select("*").order("brand_name"),
      supabase.from("brand_categories").select("brand_id, category_id"),
    ])
    return { data: brandRes.data || [], links: linkRes.data || [] }
  } catch (e) {
    if (e) throw new Error(e as string)
  }

  revalidatePath('/dashboard')
}

export async function createBrand(formData: FormData) {
  const supabase = await createClient()

  const brand_name = formData.get('brand_name') as string
  const slug = formData.get('slug') as string
  const logo_url = (formData.get('logo_url') as string) || null
  const is_featured = formData.get('is_featured') === 'true'
  const metadata_raw = formData.get('metadata') as string | null
  const brand_website = (formData.get('brand_website') as string) || null

  const { error } = await supabase.from('brands').insert({
    brand_name,
    slug,
    logo_url,
    is_featured,
    metadata: metadata_raw ? JSON.parse(metadata_raw) : null,
    brand_website,
  })

  if (error) throw new Error(error.message)
  revalidatePath('/dashboard')
}

export async function updateBrand(formData: FormData) {
  const supabase = await createClient()

  const uuid = formData.get('uuid') as string
  const brand_name = formData.get('brand_name') as string
  const slug = formData.get('slug') as string
  const logo_url = (formData.get('logo_url') as string) || null
  const is_featured = formData.get('is_featured') === 'true'
  const metadata_raw = formData.get('metadata') as string | null
  const brand_website = (formData.get('brand_website') as string) || null

  const { error } = await supabase
    .from('brands')
    .update({
      brand_name,
      slug,
      logo_url,
      is_featured,
      metadata: metadata_raw ? JSON.parse(metadata_raw) : null,
      brand_website,
    })
    .eq('uuid', uuid)

  if (error) throw new Error(error.message)
  revalidatePath('/dashboard')
}

export async function deleteBrand(formData: FormData) {
  const supabase = await createClient()
  const uuid = formData.get('uuid') as string

  await supabase.from('brand_categories').delete().eq('brand_id', uuid)

  const { error } = await supabase.from('brands').delete().eq('uuid', uuid)
  if (error) throw new Error(error.message)
  revalidatePath('/dashboard')
}

// ─── Catalogue Tree ──────────────────────────────────────────────────────────

export async function moveCategoryParent(formData: FormData) {
  const supabase = await createClient()
  const uuid = formData.get('uuid') as string
  const new_parent_uuid = (formData.get('new_parent_uuid') as string) || null

  const { data: cat } = await supabase
    .from('categories')
    .select('uuid, cat_name, slug, path, level')
    .eq('uuid', uuid)
    .single()
  if (!cat) throw new Error('Category not found')

  const oldPath = cat.path as string

  let newPath = cat.slug!
  let newPathString = cat.slug!
  let newLevel = 0

  if (new_parent_uuid) {
    const { data: parent } = await supabase
      .from('categories')
      .select('path, path_string, level')
      .eq('uuid', new_parent_uuid)
      .single()
    if (!parent) throw new Error('Parent not found')
    newPath = parent.path ? `${parent.path}.${cat.slug}` : cat.slug!
    newPathString = parent.path_string
      ? `${parent.path_string}.${cat.slug}`
      : cat.slug!
    newLevel = (parent.level ?? 0) + 1
  }

  // Update the category itself
  const { error } = await supabase
    .from('categories')
    .update({ path: newPath, path_string: newPathString, level: newLevel })
    .eq('uuid', uuid)
  if (error) throw new Error(error.message)

  // Update all descendants
  const { data: descendants } = await supabase
    .from('categories')
    .select('uuid, slug, cat_name, path, path_string, level')
    .like('path', `${oldPath}.%`)

  if (descendants && descendants.length > 0) {
    for (const desc of descendants) {
      const descPath = desc.path as string
      const suffix = descPath.substring(oldPath.length) // e.g. ".child.grandchild"
      const updatedPath = newPath + suffix
      const depthDiff = newLevel - (cat.level ?? 0)
      await supabase
        .from('categories')
        .update({
          path: updatedPath,
          path_string: updatedPath
            .split('.')
            .map((seg: string) => {
              const found = descendants.find((d) => d.slug === seg)
              if (found) return found.cat_name
              if (seg === cat.slug) return cat.cat_name
              return seg
            })
            .join('.'),
          level: (desc.level ?? 0) + depthDiff,
        })
        .eq('uuid', desc.uuid)
    }
  }

  revalidatePath('/dashboard')
}

// ─── Product Reviews ─────────────────────────────────────────────────────────

export type ReviewRow = {
  uuid: string
  rating: number
  title: string | null
  body: string | null
  is_verified_purchase: boolean
  created_at: string
  updated_at: string
  product_uuid: string
  product_name: string
  product_base_price: number
  product_discount_price: number | null
  product_category_path_string: string | null
  brand_name: string | null
  brand_uuid: string | null
  customer_name: string | null
  customer_surname: string | null
  payment_method_type: string | null
  order_total: number | null
  order_date: string | null
  order_quantity: number | null
  order_unit_price: number | null
}

export async function fetchProductReviewsAnalytics(): Promise<ReviewRow[]> {
  const supabase = await createClient()

  const { data: reviews, error } = await supabase
    .from('product_reviews')
    .select(`
      uuid,
      rating,
      title,
      body,
      is_verified_purchase,
      created_at,
      updated_at,
      product_uuid,
      products (
        name,
        base_price,
        discount_price,
        category_path_string,
        brand_uuid,
        brands ( brand_name )
      ),
      user_uuid
    `)
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  if (!reviews) return []

  // Build review→user map directly from the fetched reviews
  const reviewUserMap: Record<string, string> = {}
  for (const r of reviews) {
    reviewUserMap[r.uuid] = (r as unknown as { user_uuid: string }).user_uuid
  }

  const productUuids = [...new Set(reviews.map((r) => r.product_uuid))]
  const userUuids = [...new Set(Object.values(reviewUserMap))]

  // Fetch profiles separately (product_reviews FK points to auth.users, not profiles)
  const { data: profileRows } = await supabase
    .from('profiles')
    .select('uuid, name, surname')
    .in('uuid', userUuids)

  const profileMap: Record<string, { name: string | null; surname: string | null }> = {}
  if (profileRows) {
    for (const p of profileRows) {
      profileMap[p.uuid] = { name: p.name, surname: p.surname }
    }
  }

  const { data: orderItems } = await supabase
    .from('order_items')
    .select(`
      product_uuid,
      quantity,
      unit_price,
      orders (
        user_uuid,
        payment_method_type,
        total_amount,
        created_at
      )
    `)
    .in('product_uuid', productUuids)

  return reviews.map((r) => {
    const p = r.products as unknown as {
      name: string
      base_price: number
      discount_price: number | null
      category_path_string: string | null
      brand_uuid: string | null
      brands: { brand_name: string | null } | null
    } | null
    const reviewUserUuid = reviewUserMap[r.uuid]
    const prof = profileMap[reviewUserUuid] ?? null

    const matchedItem = orderItems?.find((oi) => {
      const ord = oi.orders as unknown as { user_uuid: string } | null
      return oi.product_uuid === r.product_uuid && ord?.user_uuid === reviewUserUuid
    })
    const matchedOrder = matchedItem?.orders as unknown as {
      payment_method_type: string | null
      total_amount: number | null
      created_at: string | null
    } | null

    return {
      uuid: r.uuid,
      rating: r.rating,
      title: r.title,
      body: r.body,
      is_verified_purchase: r.is_verified_purchase,
      created_at: r.created_at,
      updated_at: r.updated_at,
      product_uuid: r.product_uuid,
      product_name: p?.name ?? '',
      product_base_price: p?.base_price ?? 0,
      product_discount_price: p?.discount_price ?? null,
      product_category_path_string: p?.category_path_string ?? null,
      brand_name: p?.brands?.brand_name ?? null,
      brand_uuid: p?.brand_uuid ?? null,
      customer_name: prof?.name ?? null,
      customer_surname: prof?.surname ?? null,
      payment_method_type: matchedOrder?.payment_method_type ?? null,
      order_total: matchedOrder?.total_amount ?? null,
      order_date: matchedOrder?.created_at ?? null,
      order_quantity: matchedItem?.quantity ?? null,
      order_unit_price: matchedItem ? Number(matchedItem.unit_price) : null,
    }
  })
}

export async function deleteProductReview(uuid: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('product_reviews').delete().eq('uuid', uuid)
  if (error) throw new Error(error.message)
  revalidatePath('/dashboard')
}

export async function moveCategoryOrder(formData: FormData) {
  const supabase = await createClient()
  const uuid = formData.get('uuid') as string
  const direction = formData.get('direction') as 'up' | 'down'

  // Get the category
  const { data: cat } = await supabase
    .from('categories')
    .select('uuid, path, level, sort_order')
    .eq('uuid', uuid)
    .single()
  if (!cat) throw new Error('Category not found')

  const catPath = cat.path as string
  const parentPath = catPath.includes('.')
    ? catPath.substring(0, catPath.lastIndexOf('.'))
    : null

  // Get siblings (same parent, same level)
  let query = supabase
    .from('categories')
    .select('uuid, sort_order, path')
    .eq('level', cat.level ?? 0)
    .order('sort_order')

  const { data: allSameLevel } = await query
  if (!allSameLevel) return

  // Filter to actual siblings (same parent path)
  const siblings = allSameLevel.filter((s) => {
    const sPath = s.path as string
    const sParent = sPath.includes('.')
      ? sPath.substring(0, sPath.lastIndexOf('.'))
      : null
    return sParent === parentPath
  })

  const currentIndex = siblings.findIndex((s) => s.uuid === uuid)
  if (currentIndex === -1) return

  const swapIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1
  if (swapIndex < 0 || swapIndex >= siblings.length) return

  const sibling = siblings[swapIndex]

  // Swap sort_order values
  const tempOrder = cat.sort_order ?? 0
  const siblingOrder = sibling.sort_order ?? 0

  // If they have the same sort_order, assign sequential values
  if (tempOrder === siblingOrder) {
    // Re-index all siblings
    for (let i = 0; i < siblings.length; i++) {
      await supabase
        .from('categories')
        .update({ sort_order: i })
        .eq('uuid', siblings[i].uuid)
    }
    // Then swap the two
    await supabase
      .from('categories')
      .update({ sort_order: swapIndex })
      .eq('uuid', uuid)
    await supabase
      .from('categories')
      .update({ sort_order: currentIndex })
      .eq('uuid', sibling.uuid)
  } else {
    await supabase
      .from('categories')
      .update({ sort_order: siblingOrder })
      .eq('uuid', uuid)
    await supabase
      .from('categories')
      .update({ sort_order: tempOrder })
      .eq('uuid', sibling.uuid)
  }

  revalidatePath('/dashboard')
}

