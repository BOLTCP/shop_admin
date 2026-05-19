'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

// ─── Products ────────────────────────────────────────────────────────────────
export async function createProduct(formData: FormData) {
  // TODO: implement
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
export async function createCatalogueNode(formData: FormData) {
  // TODO: implement
}

export async function updateCatalogueNode(formData: FormData) {
  // TODO: implement
}

export async function deleteCatalogueNode(formData: FormData) {
  // TODO: implement
}
