'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { Database } from '@/types/supabase'

type DeliveryStatus = Database['public']['Enums']['delivery_status']
type StorefrontStatus = Database['public']['Enums']['storefront_status']

export type GrantFlags = {
  can_create_products: boolean
  can_extend_categories: boolean
  can_use_custom_specs: boolean
  can_manage_brands: boolean
  can_export_products: boolean
  requires_moderation: boolean
}

export type StorefrontRow = {
  uuid: string
  store_name: string | null
  business_name: string | null
  slug: string | null
  contact: string | null
  thumbnail_url: string | null
  membership_type: string | null
  status: StorefrontStatus
  created_at: string
  listings_count: number
  orders_count: number
  members_count: number
  grant: GrantFlags | null
}

async function logAudit(
  supabase: Awaited<ReturnType<typeof createClient>>,
  entry: { action: string; entity_type: string; entity_name?: string | null; entity_uuid?: string | null; storefront_uuid?: string | null; reason?: string | null; metadata?: Record<string, unknown> },
) {
  const { data: { user } } = await supabase.auth.getUser()
  await supabase.from('platform_audit_log').insert({
    action: entry.action,
    entity_type: entry.entity_type,
    entity_name: entry.entity_name ?? null,
    entity_uuid: entry.entity_uuid ?? null,
    storefront_uuid: entry.storefront_uuid ?? null,
    actor_uuid: user?.id ?? null,
    reason: entry.reason ?? null,
    metadata: (entry.metadata ?? {}) as never,
  })
}

// ─── Storefront governance ─────────────────────────────────────────────────
export async function fetchStorefronts(): Promise<StorefrontRow[]> {
  const supabase = await createClient()

  const [sfRes, listRes, itemRes, memRes, grantRes] = await Promise.all([
    supabase.from('store_front').select('uuid, store_name, business_name, slug, contact, thumbnail_url, membership_type, status, created_at').order('created_at', { ascending: false }),
    supabase.from('listings').select('storefront_uuid').not('storefront_uuid', 'is', null),
    supabase.from('order_items').select('seller_storefront_uuid, order_uuid').not('seller_storefront_uuid', 'is', null),
    supabase.from('storefront_members').select('storefront_uuid'),
    supabase.from('storefront_pim_grants').select('*').is('category_path', null).eq('is_active', true),
  ])

  const listingsBy = new Map<string, number>()
  for (const l of listRes.data ?? []) if (l.storefront_uuid) listingsBy.set(l.storefront_uuid, (listingsBy.get(l.storefront_uuid) ?? 0) + 1)

  const ordersBy = new Map<string, Set<string>>()
  for (const it of itemRes.data ?? []) {
    if (!it.seller_storefront_uuid) continue
    if (!ordersBy.has(it.seller_storefront_uuid)) ordersBy.set(it.seller_storefront_uuid, new Set())
    ordersBy.get(it.seller_storefront_uuid)!.add(it.order_uuid)
  }

  const membersBy = new Map<string, number>()
  for (const m of memRes.data ?? []) if (m.storefront_uuid) membersBy.set(m.storefront_uuid, (membersBy.get(m.storefront_uuid) ?? 0) + 1)

  const grantBy = new Map<string, GrantFlags>()
  for (const g of grantRes.data ?? []) {
    grantBy.set(g.storefront_uuid, {
      can_create_products: g.can_create_products,
      can_extend_categories: g.can_extend_categories,
      can_use_custom_specs: g.can_use_custom_specs,
      can_manage_brands: g.can_manage_brands,
      can_export_products: g.can_export_products,
      requires_moderation: g.requires_moderation,
    })
  }

  return (sfRes.data ?? []).map(s => ({
    uuid: s.uuid,
    store_name: s.store_name,
    business_name: s.business_name,
    slug: s.slug,
    contact: s.contact,
    thumbnail_url: s.thumbnail_url,
    membership_type: s.membership_type as string | null,
    status: s.status,
    created_at: s.created_at,
    listings_count: listingsBy.get(s.uuid) ?? 0,
    orders_count: ordersBy.get(s.uuid)?.size ?? 0,
    members_count: membersBy.get(s.uuid) ?? 0,
    grant: grantBy.get(s.uuid) ?? null,
  }))
}

export async function setStorefrontStatus(uuid: string, status: StorefrontStatus, name?: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('store_front').update({ status }).eq('uuid', uuid)
  if (error) throw new Error(error.message)
  await logAudit(supabase, { action: status === 'suspended' ? 'SUSPEND' : 'ACTIVATE', entity_type: 'Storefront', entity_name: name, entity_uuid: uuid, storefront_uuid: uuid })
  revalidatePath('/dashboard')
}

/** Create/replace the storefront's global PIM grant (inheritance). */
export async function setGlobalGrant(storefrontUuid: string, flags: GrantFlags, name?: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: existing } = await supabase
    .from('storefront_pim_grants')
    .select('uuid')
    .eq('storefront_uuid', storefrontUuid)
    .is('category_path', null)
    .maybeSingle()

  const payload = {
    storefront_uuid: storefrontUuid,
    category_path: null,
    ...flags,
    is_active: true,
    granted_by: user?.id ?? null,
  }

  if (existing) {
    const { error } = await supabase.from('storefront_pim_grants').update(payload).eq('uuid', existing.uuid)
    if (error) throw new Error(error.message)
  } else {
    const { error } = await supabase.from('storefront_pim_grants').insert(payload)
    if (error) throw new Error(error.message)
  }
  await logAudit(supabase, { action: 'UPDATE', entity_type: 'PIM Grant', entity_name: name, entity_uuid: storefrontUuid, storefront_uuid: storefrontUuid, metadata: flags })
  revalidatePath('/dashboard')
}

/** Grant a storefront inheritance over a specific category subtree. */
export async function grantCategorySubtree(storefrontUuid: string, categoryPath: string, flags: Partial<GrantFlags>) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { error } = await supabase.from('storefront_pim_grants').insert({
    storefront_uuid: storefrontUuid,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    category_path: categoryPath as any,
    can_create_products: flags.can_create_products ?? true,
    can_extend_categories: flags.can_extend_categories ?? true,
    can_use_custom_specs: flags.can_use_custom_specs ?? false,
    can_manage_brands: flags.can_manage_brands ?? false,
    can_export_products: flags.can_export_products ?? false,
    requires_moderation: flags.requires_moderation ?? false,
    is_active: true,
    granted_by: user?.id ?? null,
  })
  if (error) throw new Error(error.message)
  await logAudit(supabase, { action: 'CREATE', entity_type: 'PIM Grant', entity_name: categoryPath, storefront_uuid: storefrontUuid })
  revalidatePath('/dashboard')
}

export async function fetchStorefrontGrants(storefrontUuid: string) {
  const supabase = await createClient()
  const { data } = await supabase
    .from('storefront_pim_grants')
    .select('*')
    .eq('storefront_uuid', storefrontUuid)
    .order('created_at', { ascending: true })
  return data ?? []
}

export async function revokeGrant(uuid: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('storefront_pim_grants').update({ is_active: false }).eq('uuid', uuid)
  if (error) throw new Error(error.message)
  revalidatePath('/dashboard')
}

export async function fetchAuditLog(limit = 50) {
  const supabase = await createClient()
  const { data } = await supabase
    .from('platform_audit_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)
  return data ?? []
}

// ─── Central delivery module ───────────────────────────────────────────────
export type DeliveryRow = {
  uuid: string
  order_uuid: string
  status: DeliveryStatus
  seller_entity_type: string
  seller_storefront_uuid: string | null
  seller_name: string
  tracking_number: string | null
  recipient_name: string | null
  recipient_phone: string | null
  fee: number
  driver_uuid: string | null
  driver_name: string | null
  scheduled_for: string | null
  delivered_at: string | null
  created_at: string
}

export async function fetchDeliveries(): Promise<DeliveryRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('deliveries')
    .select(`
      uuid, order_uuid, status, seller_entity_type, seller_storefront_uuid,
      tracking_number, recipient_name, recipient_phone, fee, driver_uuid, scheduled_for, delivered_at, created_at,
      store_front:seller_storefront_uuid ( store_name, business_name ),
      delivery_drivers:driver_uuid ( full_name )
    `)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []).map(d => {
    const sf = Array.isArray(d.store_front) ? d.store_front[0] : d.store_front
    const dr = Array.isArray(d.delivery_drivers) ? d.delivery_drivers[0] : d.delivery_drivers
    return {
      uuid: d.uuid, order_uuid: d.order_uuid, status: d.status,
      seller_entity_type: d.seller_entity_type,
      seller_storefront_uuid: d.seller_storefront_uuid,
      seller_name: d.seller_entity_type === 'platform' ? 'Platform' : (sf?.store_name ?? sf?.business_name ?? 'Storefront'),
      tracking_number: d.tracking_number, recipient_name: d.recipient_name, recipient_phone: d.recipient_phone,
      fee: Number(d.fee), driver_uuid: d.driver_uuid, driver_name: dr?.full_name ?? null,
      scheduled_for: d.scheduled_for, delivered_at: d.delivered_at, created_at: d.created_at,
    }
  })
}

/** Orders that have no delivery yet (per seller split) — candidates to dispatch. */
export async function fetchDispatchableOrders() {
  const supabase = await createClient()
  const [ordersRes, itemsRes, delRes] = await Promise.all([
    supabase.from('orders').select('uuid, status, grand_total, currency, shipping_address, created_at').order('created_at', { ascending: false }).limit(100),
    supabase.from('order_items').select('order_uuid, seller_entity_type, seller_storefront_uuid'),
    supabase.from('deliveries').select('order_uuid, seller_storefront_uuid, seller_entity_type'),
  ])
  const existing = new Set((delRes.data ?? []).map(d => `${d.order_uuid}|${d.seller_entity_type}|${d.seller_storefront_uuid ?? ''}`))
  const orderMap = new Map((ordersRes.data ?? []).map(o => [o.uuid, o]))
  // unique seller segments per order
  const segs = new Map<string, { order_uuid: string; seller_entity_type: string; seller_storefront_uuid: string | null }>()
  for (const it of itemsRes.data ?? []) {
    const key = `${it.order_uuid}|${it.seller_entity_type}|${it.seller_storefront_uuid ?? ''}`
    if (!existing.has(key) && orderMap.has(it.order_uuid)) {
      segs.set(key, { order_uuid: it.order_uuid, seller_entity_type: it.seller_entity_type, seller_storefront_uuid: it.seller_storefront_uuid })
    }
  }
  return Array.from(segs.values()).map(s => ({ ...s, order: orderMap.get(s.order_uuid)! }))
}

export async function createDelivery(input: {
  order_uuid: string
  seller_entity_type: string
  seller_storefront_uuid: string | null
  fee?: number
  recipient_name?: string
  recipient_phone?: string
}) {
  const supabase = await createClient()
  const tracking = 'SPD-' + Math.random().toString(36).slice(2, 8).toUpperCase()
  const { data, error } = await supabase.from('deliveries').insert({
    order_uuid: input.order_uuid,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    seller_entity_type: input.seller_entity_type as any,
    seller_storefront_uuid: input.seller_storefront_uuid,
    fee: input.fee ?? 0,
    recipient_name: input.recipient_name ?? null,
    recipient_phone: input.recipient_phone ?? null,
    tracking_number: tracking,
    status: 'pending',
  }).select('uuid').single()
  if (error) throw new Error(error.message)
  await supabase.from('delivery_events').insert({ delivery_uuid: data.uuid, status: 'pending', note: 'Delivery created' })
  revalidatePath('/dashboard')
  return data
}

export async function updateDeliveryStatus(uuid: string, status: DeliveryStatus, note?: string) {
  const supabase = await createClient()
  const patch: Database['public']['Tables']['deliveries']['Update'] = { status }
  if (status === 'assigned') patch.assigned_at = new Date().toISOString()
  if (status === 'picked_up') patch.picked_up_at = new Date().toISOString()
  if (status === 'delivered') patch.delivered_at = new Date().toISOString()
  const { error } = await supabase.from('deliveries').update(patch).eq('uuid', uuid)
  if (error) throw new Error(error.message)
  const { data: { user } } = await supabase.auth.getUser()
  await supabase.from('delivery_events').insert({ delivery_uuid: uuid, status, note: note ?? null, created_by: user?.id ?? null })
  revalidatePath('/dashboard')
}

export async function fetchDrivers() {
  const supabase = await createClient()
  const { data } = await supabase.from('delivery_drivers').select('*').order('created_at', { ascending: false })
  return data ?? []
}

export async function createDriver(input: { full_name: string; phone?: string; vehicle_type?: string; vehicle_plate?: string }) {
  const supabase = await createClient()
  const { error } = await supabase.from('delivery_drivers').insert({
    full_name: input.full_name, phone: input.phone ?? null,
    vehicle_type: input.vehicle_type ?? null, vehicle_plate: input.vehicle_plate ?? null,
  })
  if (error) throw new Error(error.message)
  revalidatePath('/dashboard')
}

export async function assignDriver(deliveryUuid: string, driverUuid: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('deliveries').update({ driver_uuid: driverUuid, status: 'assigned', assigned_at: new Date().toISOString() }).eq('uuid', deliveryUuid)
  if (error) throw new Error(error.message)
  await supabase.from('delivery_events').insert({ delivery_uuid: deliveryUuid, status: 'assigned', note: 'Driver assigned' })
  revalidatePath('/dashboard')
}

// ─── Platform dashboard (bird's-eye) ───────────────────────────────────────
export async function fetchPlatformDashboard() {
  const supabase = await createClient()
  const [ordersRes, itemsRes, sfRes, listingsRes, productsRes, delRes] = await Promise.all([
    supabase.from('orders').select('grand_total, status, created_at'),
    supabase.from('order_items').select('line_total, seller_entity_type'),
    supabase.from('store_front').select('status'),
    supabase.from('listings').select('entity_type, status'),
    supabase.from('products').select('uuid', { count: 'exact', head: true }),
    supabase.from('deliveries').select('status'),
  ])

  const orders = ordersRes.data ?? []
  const items = itemsRes.data ?? []
  const sfs = sfRes.data ?? []
  const listings = listingsRes.data ?? []
  const dels = delRes.data ?? []

  const gmv = orders.reduce((s, o) => s + Number(o.grand_total || 0), 0)
  const platformRevenue = items.filter(i => i.seller_entity_type === 'platform').reduce((s, i) => s + Number(i.line_total || 0), 0)
  const storefrontRevenue = items.filter(i => i.seller_entity_type === 'store_front').reduce((s, i) => s + Number(i.line_total || 0), 0)

  // weekly GMV (last 8 weeks)
  const now = Date.now()
  const weeks = Array.from({ length: 8 }, (_, i) => ({ label: `W${8 - i}`, gmv: 0, start: now - (i + 1) * 7 * 864e5, end: now - i * 7 * 864e5 })).reverse()
  for (const o of orders) {
    const t = new Date(o.created_at).getTime()
    const w = weeks.find(w => t >= w.start && t < w.end)
    if (w) w.gmv += Number(o.grand_total || 0)
  }

  return {
    gmv,
    orders: orders.length,
    platformRevenue,
    storefrontRevenue,
    storefronts: { total: sfs.length, active: sfs.filter(s => s.status === 'active').length, suspended: sfs.filter(s => s.status === 'suspended').length },
    listings: { total: listings.length, platform: listings.filter(l => l.entity_type === 'platform').length, storefront: listings.filter(l => l.entity_type === 'store_front').length },
    products: productsRes.count ?? 0,
    deliveries: {
      total: dels.length,
      pending: dels.filter(d => !['delivered', 'cancelled', 'returned'].includes(d.status)).length,
      delivered: dels.filter(d => d.status === 'delivered').length,
    },
    weekly: weeks.map(w => ({ label: w.label, gmv: w.gmv })),
  }
}

export async function fetchDeliveryAnalytics() {
  const supabase = await createClient()
  const { data } = await supabase.from('deliveries').select('status, seller_entity_type, seller_storefront_uuid, fee')
  const rows = data ?? []
  const byStatus: Record<string, number> = {}
  for (const r of rows) byStatus[r.status] = (byStatus[r.status] ?? 0) + 1
  const platform = rows.filter(r => r.seller_entity_type === 'platform').length
  const storefront = rows.filter(r => r.seller_entity_type === 'store_front').length
  const totalFees = rows.reduce((s, r) => s + Number(r.fee || 0), 0)
  return { byStatus, platform, storefront, totalFees, total: rows.length }
}

// ─── Storefront CRUD ─────────────────────────────────────────────────────────
//
// Relational chain:
//   auth.users (Supabase auth)
//     └─ profiles          (profiles.uuid = auth.users.id)
//          └─ storefront_members  (role_key='owner', is_active=true)
//               └─ store_front    (the tenant storefront record)
//
// NOTE: To add banner_url / description / tagline / is_featured / images_url
// columns to store_front (required by Task 6 mobile), run the following SQL:
//
//   ALTER TABLE store_front
//     ADD COLUMN IF NOT EXISTS banner_url        text,
//     ADD COLUMN IF NOT EXISTS description       text,
//     ADD COLUMN IF NOT EXISTS tagline           text,
//     ADD COLUMN IF NOT EXISTS is_featured       boolean DEFAULT false,
//     ADD COLUMN IF NOT EXISTS images_url        text[];
//
// Until then these fields are stored in `docs` as JSON.
// ─────────────────────────────────────────────────────────────────────────────

export type StorefrontAdminProfile = {
  uuid: string
  name: string | null
  surname: string | null
  login_name: string
  phone_number: string | null
  account_type: string | null
}

export type StorefrontFullRow = StorefrontRow & {
  admin: StorefrontAdminProfile | null
  admin_member_uuid: string | null
}

/** Fetch storefronts with their owner profile pulled via storefront_members. */
export async function fetchStorefrontsFull(): Promise<StorefrontFullRow[]> {
  const supabase = await createClient()

  const [sfBase, membersRes] = await Promise.all([
    fetchStorefronts(),
    supabase
      .from('storefront_members')
      .select('uuid, storefront_uuid, user_uuid, role_key, is_active')
      .eq('role_key', 'owner')
      .eq('is_active', true),
  ])

  // owner map: storefront_uuid → { memberUuid, userUuid }
  const ownerMap = new Map<string, { memberUuid: string; userUuid: string }>()
  for (const m of membersRes.data ?? []) {
    if (m.storefront_uuid && m.user_uuid && !ownerMap.has(m.storefront_uuid)) {
      ownerMap.set(m.storefront_uuid, { memberUuid: m.uuid, userUuid: m.user_uuid })
    }
  }

  const allUserUuids = Array.from(new Set(Array.from(ownerMap.values()).map(v => v.userUuid)))
  const profileMap = new Map<string, StorefrontAdminProfile>()
  if (allUserUuids.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('uuid, name, surname, login_name, phone_number, account_type')
      .in('uuid', allUserUuids)
    for (const p of profiles ?? []) profileMap.set(p.uuid, p as StorefrontAdminProfile)
  }

  return sfBase.map(s => {
    const ownerInfo = ownerMap.get(s.uuid)
    const profile = ownerInfo ? (profileMap.get(ownerInfo.userUuid) ?? null) : null
    return { ...s, admin: profile, admin_member_uuid: ownerInfo?.memberUuid ?? null }
  })
}

/**
 * Create a new storefront and register the given profile user as its owner.
 * The admin_user_uuid must correspond to an existing auth.user / profile record.
 */
export async function createStorefront(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const store_name       = formData.get('store_name') as string
  const business_name    = (formData.get('business_name') as string) || null
  const slug             = formData.get('slug') as string
  const contact          = (formData.get('contact') as string) || null
  const membership_type  = ((formData.get('membership_type') as string) || 'starter') as 'starter' | 'pro'
  const admin_user_uuid  = (formData.get('admin_user_uuid') as string) || null

  if (admin_user_uuid) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('uuid, account_type')
      .eq('uuid', admin_user_uuid)
      .maybeSingle()
    if (!profile) throw new Error('Admin profile not found — the user must have a profiles record (uuid = auth.user.id).')
  }

  const { data: sf, error: sfErr } = await supabase
    .from('store_front')
    .insert({ store_name, business_name, slug, contact, membership_type, status: 'pending' })
    .select('uuid')
    .single()
  if (sfErr) throw new Error(sfErr.message)

  if (admin_user_uuid && sf) {
    const { error: memErr } = await supabase.from('storefront_members').insert({
      uuid: crypto.randomUUID(),
      storefront_uuid: sf.uuid,
      user_uuid: admin_user_uuid,
      role_key: 'owner',
      is_active: true,
      invited_by: null,
    })
    if (memErr) throw new Error(`Storefront created but failed to register owner: ${memErr.message}`)

    // Promote profile account_type → store_front_member if still 'customer'
    await supabase
      .from('profiles')
      .update({ account_type: 'store_front_member' })
      .eq('uuid', admin_user_uuid)
      .eq('account_type', 'customer')
  }

  await logAudit(supabase, {
    action: 'CREATE', entity_type: 'Storefront',
    entity_name: store_name, entity_uuid: sf.uuid, storefront_uuid: sf.uuid,
  })
  revalidatePath('/dashboard')
  return sf
}

/** Update storefront core metadata. */
export async function updateStorefront(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const uuid             = formData.get('uuid') as string
  const store_name       = (formData.get('store_name') as string) || null
  const business_name    = (formData.get('business_name') as string) || null
  const slug             = (formData.get('slug') as string) || null
  const contact          = (formData.get('contact') as string) || null
  const membership_type  = formData.get('membership_type') as 'starter' | 'pro' | null
  const thumbnail_url    = (formData.get('thumbnail_url') as string) || null

  const { error } = await supabase.from('store_front').update({
    store_name, business_name, slug, contact, thumbnail_url,
    ...(membership_type ? { membership_type } : {}),
  }).eq('uuid', uuid)
  if (error) throw new Error(error.message)

  await logAudit(supabase, {
    action: 'UPDATE', entity_type: 'Storefront',
    entity_name: store_name, entity_uuid: uuid, storefront_uuid: uuid,
  })
  revalidatePath('/dashboard')
}

/**
 * Hard-delete a storefront. Deactivates all members & grants first.
 * In production prefer setStorefrontStatus(uuid, 'suspended') instead.
 */
export async function deleteStorefront(uuid: string, name?: string) {
  const supabase = await createClient()
  await supabase.from('storefront_members').update({ is_active: false }).eq('storefront_uuid', uuid)
  await supabase.from('storefront_pim_grants').update({ is_active: false }).eq('storefront_uuid', uuid)
  const { error } = await supabase.from('store_front').delete().eq('uuid', uuid)
  if (error) throw new Error(error.message)
  await logAudit(supabase, { action: 'DELETE', entity_type: 'Storefront', entity_name: name, entity_uuid: uuid, storefront_uuid: uuid })
  revalidatePath('/dashboard')
}

// ─── Storefront member management ────────────────────────────────────────────

export type StorefrontMemberRow = {
  uuid: string
  user_uuid: string | null
  role_key: string | null
  is_active: boolean | null
  created_at: string | null
  profile: StorefrontAdminProfile | null
}

export async function fetchStorefrontMembers(storefrontUuid: string): Promise<StorefrontMemberRow[]> {
  const supabase = await createClient()
  const { data: members } = await supabase
    .from('storefront_members')
    .select('uuid, user_uuid, role_key, is_active, created_at')
    .eq('storefront_uuid', storefrontUuid)
    .order('created_at', { ascending: true })
  if (!members || members.length === 0) return []

  const userUuids = members.map(m => m.user_uuid).filter(Boolean) as string[]
  const { data: profiles } = await supabase
    .from('profiles')
    .select('uuid, name, surname, login_name, phone_number, account_type')
    .in('uuid', userUuids)
  const profileMap = new Map((profiles ?? []).map(p => [p.uuid, p as StorefrontAdminProfile]))

  return members.map(m => ({
    ...m,
    profile: m.user_uuid ? (profileMap.get(m.user_uuid) ?? null) : null,
  }))
}

/** Add a user (by profile.uuid = auth.user.id) as a storefront member. */
export async function addStorefrontMember(storefrontUuid: string, userUuid: string, roleKey: string) {
  const supabase = await createClient()
  const { data: profile } = await supabase.from('profiles').select('uuid').eq('uuid', userUuid).maybeSingle()
  if (!profile) throw new Error('No profile found for that user UUID. The user must exist in auth.users and have a profiles record.')

  const { data: existing } = await supabase
    .from('storefront_members')
    .select('uuid, is_active')
    .eq('storefront_uuid', storefrontUuid)
    .eq('user_uuid', userUuid)
    .maybeSingle()

  if (existing) {
    await supabase.from('storefront_members').update({ is_active: true, role_key: roleKey }).eq('uuid', existing.uuid)
  } else {
    const { error } = await supabase.from('storefront_members').insert({
      uuid: crypto.randomUUID(),
      storefront_uuid: storefrontUuid,
      user_uuid: userUuid,
      role_key: roleKey,
      is_active: true,
      invited_by: null,
    })
    if (error) throw new Error(error.message)
  }
  revalidatePath('/dashboard')
}

export async function removeStorefrontMember(memberUuid: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('storefront_members').update({ is_active: false }).eq('uuid', memberUuid)
  if (error) throw new Error(error.message)
  revalidatePath('/dashboard')
}

// ─── Catalog governance state ─────────────────────────────────────────────────
//
// "Inherited" catalog  = platform categories (is_platform=true) the storefront
//   can access via its PIM grants (global or per-category grants).
//
// "Own" catalog        = categories the storefront created themselves
//   (created_by_storefront_uuid = storefront.uuid, is_platform=false).
//
// "Modified/referenced" = own categories whose path prefix matches an existing
//   platform category path, meaning they extended or forked it.
// ──────────────────────────────────────────────────────────────────────────────

export type CatalogCategoryBrief = {
  uuid: string
  cat_name: string | null
  path_string: string | null
  level: number | null
  is_platform: boolean
  spec_field_count: number
}

export type StorefrontCatalogState = {
  storefront_uuid: string
  platform_total: number
  inherited_count: number
  own_total: number
  own_extended: number
  own_root: number
  categories_own: CatalogCategoryBrief[]
  grant: GrantFlags | null
}

export async function fetchStorefrontCatalogState(storefrontUuid: string): Promise<StorefrontCatalogState> {
  const supabase = await createClient()

  const [platformRes, ownRes, grantRes] = await Promise.all([
    supabase
      .from('categories')
      .select('uuid, path', { count: 'exact' })
      .eq('is_platform', true),
    supabase
      .from('categories')
      .select('uuid, cat_name, path_string, level, is_platform, spec_schema, path')
      .eq('created_by_storefront_uuid', storefrontUuid),
    supabase
      .from('storefront_pim_grants')
      .select('*')
      .eq('storefront_uuid', storefrontUuid)
      .is('category_path', null)
      .eq('is_active', true)
      .maybeSingle(),
  ])

  const platformPaths = new Set((platformRes.data ?? []).map(c => String(c.path ?? '')))
  const ownCats = ownRes.data ?? []

  // "extended" = own cat whose path starts with a platform path prefix
  const ownExtended = ownCats.filter(c => {
    const p = String(c.path ?? '')
    return Array.from(platformPaths).some(pp => pp && (p === pp || p.startsWith(pp + '.')))
  }).length

  const grant: GrantFlags | null = grantRes.data ? {
    can_create_products:   grantRes.data.can_create_products,
    can_extend_categories: grantRes.data.can_extend_categories,
    can_use_custom_specs:  grantRes.data.can_use_custom_specs,
    can_manage_brands:     grantRes.data.can_manage_brands,
    can_export_products:   grantRes.data.can_export_products,
    requires_moderation:   grantRes.data.requires_moderation,
  } : null

  // inherited_count: if global grant exists, they inherit all platform cats;
  // otherwise count category-specific grants
  let inheritedCount = 0
  if (grant) {
    inheritedCount = platformRes.count ?? 0
  } else {
    const { count } = await supabase
      .from('storefront_pim_grants')
      .select('*', { count: 'exact', head: true })
      .eq('storefront_uuid', storefrontUuid)
      .not('category_path', 'is', null)
      .eq('is_active', true)
    inheritedCount = count ?? 0
  }

  return {
    storefront_uuid: storefrontUuid,
    platform_total: platformRes.count ?? 0,
    inherited_count: inheritedCount,
    own_total: ownCats.length,
    own_extended: ownExtended,
    own_root: ownCats.length - ownExtended,
    categories_own: ownCats.map(c => ({
      uuid: c.uuid,
      cat_name: c.cat_name,
      path_string: c.path_string,
      level: c.level,
      is_platform: c.is_platform,
      spec_field_count: Array.isArray(c.spec_schema) ? (c.spec_schema as unknown[]).length : 0,
    })),
    grant,
  }
}

/** Fetch catalog states for all storefronts in one pass (used by governance table). */
export async function fetchAllStorefrontCatalogStates(): Promise<StorefrontCatalogState[]> {
  const supabase = await createClient()
  const { data: sfs } = await supabase.from('store_front').select('uuid').order('created_at', { ascending: false })
  if (!sfs || sfs.length === 0) return []
  return Promise.all(sfs.map(s => fetchStorefrontCatalogState(s.uuid)))
}

/** Search profiles by login_name/name for the storefront admin picker. */
export async function searchProfiles(query: string) {
  const supabase = await createClient()
  const { data } = await supabase
    .from('profiles')
    .select('uuid, name, surname, login_name, phone_number, account_type')
    .or(`login_name.ilike.%${query}%,name.ilike.%${query}%,phone_number.ilike.%${query}%`)
    .limit(20)
  return data ?? []
}
