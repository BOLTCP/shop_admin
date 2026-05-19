'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

// ─── Products ────────────────────────────────────────────────────────────────
export async function fetchProducts(selectedCategory?: string) {
  const supabase = await createClient()
  
  if (!selectedCategory) {
    return { category: null, catProducts: null };
  }

  const cat = await supabase.from('categories')
    .select('cat_name, path_string')
    .eq('uuid', selectedCategory)
    .single()
  
  const products = await supabase.from('products')
    .select(`
      *,
      brands!inner (
        brand_name,
        slug,
        logo_url
      )
    `)
    .eq('category_path_string', cat.data?.path_string)
  
  return { category: cat, catProducts: products };
}

export async function createProduct(formData: FormData) {
  // TODO: implement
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
    const fileName = `${productId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`
    const filePath = `products/${fileName}`
    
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
      .from('products')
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

export async function updateProduct(formData: FormData) {
  // TODO: implement
}

export async function deleteProduct(formData: FormData) {
  // TODO: implement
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
        ? `${parent.path_string}.${cat_name}`
        : cat_name
      level = (parent.level ?? 0) + 1
    }
  }

  const spec_schema = spec_schema_raw ? JSON.parse(spec_schema_raw) : null

  const { data: category, error } = await supabase
    .from('categories')
    .insert({
      cat_name,
      slug,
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
        ? `${parent.path_string}.${cat_name}`
        : cat_name
      level = (parent.level ?? 0) + 1
    }
  }

  const spec_schema = spec_schema_raw ? JSON.parse(spec_schema_raw) : null

  const { error } = await supabase
    .from('categories')
    .update({
      cat_name,
      slug,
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

