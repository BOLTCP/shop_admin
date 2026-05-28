"use client"

import { useState, useEffect, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose,
} from "@/components/ui/dialog"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { ChevronUp, ChevronDown, Search, X, ClipboardList, History, ShoppingCart } from "lucide-react"
import {
  fetchOrdersWithProfiles,
  updateOrderWithAudit,
  fetchOrderAuditLog,
  fetchOrders,
} from "../actions"

type OrderWithProfile = {
  uuid: string
  user_uuid: string
  status: string
  total_amount: number
  grand_total: number
  delivery_fee: number
  currency: string
  shipping_address: Record<string, unknown>
  billing_address: Record<string, unknown>
  delivery_notes: string | null
  shipping_zone_uuid: string | null
  refundable: boolean
  refund_reason: string | null
  refund_requested_at: string | null
  refunded_at: string | null
  payment_method_type: string | null
  payment_method_snapshot: Record<string, unknown>
  created_at: string
  updated_at: string
  profiles: { name: string | null; surname: string | null; phone_number: string | null } | null
}

type AuditEntry = {
  uuid: string
  action_type: string
  reason: string
  metadata: Record<string, unknown>
  previous_snapshot: Record<string, unknown>
  new_snapshot: Record<string, unknown>
  created_at: string
  changed_by: string
}

const STATUS_COLORS: Record<string, string> = {
  pending:          "bg-yellow-100 text-yellow-800",
  confirmed:        "bg-blue-100 text-blue-800",
  shipped:          "bg-purple-100 text-purple-800",
  delivered:        "bg-green-100 text-green-800",
  cancelled:        "bg-red-100 text-red-800",
  refund_requested: "bg-orange-100 text-orange-800",
  refunded:         "bg-gray-100 text-gray-800",
}

const ALL_STATUSES = ["pending","confirmed","shipped","delivered","cancelled","refund_requested","refunded"]

const ACTION_TYPES = [
  { value: "status_update",          label: "Status Update" },
  { value: "delivery_note_updated",  label: "Update Delivery Note" },
  { value: "address_corrected",      label: "Correct Shipping Address" },
  { value: "shipping_zone_changed",  label: "Change Shipping Zone" },
  { value: "refund_requested",       label: "Request Refund" },
  { value: "refund_approved",        label: "Approve Refund" },
  { value: "refund_rejected",        label: "Reject Refund" },
  { value: "refunded",               label: "Mark as Refunded" },
  { value: "note_added",             label: "Add Internal Note" },
]

function SortBtn({ col, sortingFns, onToggle }: { col: string; sortingFns: Record<string, "asc"|"desc">; onToggle: (col: string) => void }) {
  return (
    <Button variant="ghost" size="sm" className="ml-1 h-8 w-8 border-gray-200" onClick={() => onToggle(col)}>
      <ChevronUp className="h-3 w-3 pl-1" />
      <ChevronDown className="h-3 w-3 pr-1 -mt-2" />
    </Button>
  )
}

export function OrdersSection({ onSelectOrder }: { onSelectOrder?: (orderUuid: string) => void }) {
  const [allOrders, setAllOrders] = useState<OrderWithProfile[] | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [sortingFns, setSortingFns] = useState<Record<string, "asc"|"desc">>({}
  )
  const [editingOrder, setEditingOrder] = useState<OrderWithProfile | null>(null)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [auditOrder, setAuditOrder] = useState<OrderWithProfile | null>(null)
  const [isAuditOpen, setIsAuditOpen] = useState(false)
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([])

  useEffect(() => {
    fetchOrdersWithProfiles().then(data => setAllOrders(data as OrderWithProfile[]))
  }, [])

  useEffect(() => {
    const fetchOrdersData = async () => {
      const ordersData = await fetchOrders()
      console.log(ordersData)
    }
    fetchOrdersData()
  }, []);

  const toggleSort = (col: string) =>
    setSortingFns({ [col]: sortingFns[col] === "asc" ? "desc" : "asc" })

  const filteredOrders = useMemo(() => {
    let list = allOrders ?? []

    const q = searchQuery.trim().toLowerCase()
    if (q) {
      list = list.filter(order => {
        const name = `${order.profiles?.name ?? ""} ${order.profiles?.surname ?? ""}`.toLowerCase()
        return (
          order.uuid.toLowerCase().includes(q) ||
          order.status.toLowerCase().includes(q) ||
          name.includes(q) ||
          order.created_at.includes(q) ||
          String(order.total_amount).includes(q) ||
          String(order.grand_total).includes(q)
        )
      })
    }

    const entries = Object.entries(sortingFns)
    if (entries.length > 0) {
      list = [...list].sort((a, b) => {
        for (const [col, dir] of entries) {
          const aVal = a[col as keyof OrderWithProfile]
          const bVal = b[col as keyof OrderWithProfile]
          if (aVal === bVal) continue
          if (aVal == null) return dir === "asc" ? 1 : -1
          if (bVal == null) return dir === "asc" ? -1 : 1
          if (typeof aVal === "number" && typeof bVal === "number")
            return dir === "asc" ? aVal - bVal : bVal - aVal
          if (typeof aVal === "string" && typeof bVal === "string")
            return dir === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal)
        }
        return 0
      })
    }

    return list
  }, [allOrders, searchQuery, sortingFns])

  const openAuditLog = async (order: OrderWithProfile) => {
    setAuditOrder(order)
    setIsAuditOpen(true)
    const entries = await fetchOrderAuditLog(order.uuid)
    setAuditEntries(entries as AuditEntry[])
  }

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between bg-gradient-to-r from-green-50 to-teal-50 border-b rounded-t-lg">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-green-500 to-teal-600 flex items-center justify-center shadow">
            <ShoppingCart className="h-4 w-4 text-white" />
          </div>
          <CardTitle className="text-green-900">Orders</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-4 mt-4 relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            className="pl-8 pr-8"
            placeholder="Search by UUID, customer name, status, date, amount…"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/80">
              <TableHead className="font-semibold">
                UUID
                <SortBtn col="uuid" sortingFns={sortingFns} onToggle={toggleSort} />
              </TableHead>
              <TableHead className="font-semibold">Customer</TableHead>
              <TableHead className="font-semibold">
                Status
                <SortBtn col="status" sortingFns={sortingFns} onToggle={toggleSort} />
              </TableHead>
              <TableHead className="font-semibold">
                Total
                <SortBtn col="total_amount" sortingFns={sortingFns} onToggle={toggleSort} />
              </TableHead>
              <TableHead className="font-semibold">
                Grand Total
                <SortBtn col="grand_total" sortingFns={sortingFns} onToggle={toggleSort} />
              </TableHead>
              <TableHead className="font-semibold">
                Created
                <SortBtn col="created_at" sortingFns={sortingFns} onToggle={toggleSort} />
              </TableHead>
              <TableHead className="text-right font-semibold">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredOrders.length > 0 ? filteredOrders.map((order: OrderWithProfile, idx: number) => {
              const customerName = order.profiles
                ? `${order.profiles.name ?? ""} ${order.profiles.surname ?? ""}`.trim() || null
                : null
              const initials = customerName
                ? customerName.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase()
                : "?"
              return (
              <TableRow key={order.uuid} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50/40"}>
                <TableCell className="font-mono text-xs text-slate-500" title={order.uuid}>
                  {order.uuid.slice(0, 8)}…
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-full bg-gradient-to-br from-teal-400 to-green-500 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                      {initials}
                    </div>
                    <span className="text-sm font-medium text-slate-700">{customerName || "—"}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS_COLORS[order.status] ?? "bg-muted text-muted-foreground"}`}>
                    {order.status}
                  </span>
                </TableCell>
                <TableCell>
                  <span className="text-sm font-semibold text-slate-700">{Number(order.total_amount).toLocaleString()} {order.currency}</span>
                </TableCell>
                <TableCell>
                  <span className="text-sm font-bold text-teal-700">{Number(order.grand_total).toLocaleString()} {order.currency}</span>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {new Date(order.created_at).toLocaleDateString()}
                </TableCell>
                <TableCell className="text-right space-x-1">
                  <Button variant="ghost" size="sm" className="hover:bg-green-50 hover:text-green-700" onClick={() => { setEditingOrder(order); setIsEditOpen(true) }}>
                    Edit
                  </Button>
                  <Button variant="ghost" size="sm" className="hover:bg-amber-50 hover:text-amber-700" onClick={() => openAuditLog(order)} title="Audit history">
                    <History className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" className="hover:bg-teal-50 hover:text-teal-700" onClick={() => onSelectOrder?.(order.uuid)} title="View order items">
                    <ClipboardList className="h-4 w-4 mr-1" />Items
                  </Button>
                </TableCell>
              </TableRow>
            )}) : (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                  {allOrders === null ? "Loading orders…" : "No orders found."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>

        {editingOrder && (
          <OrderEditDialog
            order={editingOrder}
            open={isEditOpen}
            onOpenChange={open => { setIsEditOpen(open); if (!open) setEditingOrder(null) }}
            onUpdated={updated => {
              setAllOrders(prev => prev?.map(o => o.uuid === updated.uuid ? { ...o, ...updated } : o) ?? null)
            }}
          />
        )}

        <AuditLogDialog
          order={auditOrder}
          open={isAuditOpen}
          onOpenChange={open => { setIsAuditOpen(open); if (!open) setAuditOrder(null) }}
          entries={auditEntries}
        />
      </CardContent>
    </Card>
  )
}

function OrderEditDialog({
  order,
  open,
  onOpenChange,
  onUpdated,
}: {
  order: OrderWithProfile
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdated: (order: OrderWithProfile) => void
}) {
  const [actionType, setActionType] = useState("")
  const [reason, setReason] = useState("")
  const [newStatus, setNewStatus] = useState(order.status)
  const [deliveryNotes, setDeliveryNotes] = useState(order.delivery_notes ?? "")
  const [shippingAddress, setShippingAddress] = useState(
    JSON.stringify(order.shipping_address ?? {}, null, 2)
  )
  const [trackingNumber, setTrackingNumber] = useState("")
  const [refundAmount, setRefundAmount] = useState("")
  const [refundedVia, setRefundedVia] = useState("")
  const [rejectionReason, setRejectionReason] = useState("")
  const [internalNote, setInternalNote] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setActionType("")
      setReason("")
      setNewStatus(order.status)
      setDeliveryNotes(order.delivery_notes ?? "")
      setShippingAddress(JSON.stringify(order.shipping_address ?? {}, null, 2))
      setTrackingNumber("")
      setRefundAmount("")
      setRefundedVia("")
      setRejectionReason("")
      setInternalNote("")
      setError(null)
    }
  }, [open, order])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!actionType || !reason.trim()) return
    setIsSubmitting(true)
    setError(null)

    try {
      let changes: Record<string, unknown> = {}
      let metadata: Record<string, unknown> = {}

      switch (actionType) {
        case "status_update":
          changes = { status: newStatus }
          metadata = {
            from_status: order.status,
            to_status: newStatus,
            ...(trackingNumber ? { tracking_number: trackingNumber } : {}),
          }
          break
        case "delivery_note_updated":
          changes = { delivery_notes: deliveryNotes }
          break
        case "address_corrected":
          try {
            const parsed = JSON.parse(shippingAddress)
            changes = { shipping_address: parsed }
            metadata = { corrected_fields: Object.keys(parsed) }
          } catch {
            setError("Invalid JSON for shipping address")
            setIsSubmitting(false)
            return
          }
          break
        case "shipping_zone_changed":
          metadata = {}
          break
        case "refund_requested":
          changes = {
            status: "refund_requested",
            refund_reason: reason,
            refund_requested_at: new Date().toISOString(),
          }
          break
        case "refund_approved":
          metadata = {
            refund_amount: parseFloat(refundAmount) || 0,
            currency: order.currency,
            refunded_via: refundedVia,
          }
          break
        case "refund_rejected":
          metadata = { rejection_reason: rejectionReason }
          break
        case "refunded":
          changes = { status: "refunded", refunded_at: new Date().toISOString() }
          metadata = {
            refund_amount: parseFloat(refundAmount) || 0,
            currency: order.currency,
            refunded_via: refundedVia,
          }
          break
        case "note_added":
          metadata = { note: internalNote }
          break
      }

      const updated = await updateOrderWithAudit({
        orderUuid: order.uuid,
        actionType,
        reason,
        changes,
        metadata,
      })

      onUpdated(updated as OrderWithProfile)
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update order")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2.5 pb-1">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-green-500 to-teal-600 flex items-center justify-center shadow-sm">
              <ShoppingCart className="h-4 w-4 text-white" />
            </div>
            <div>
              <DialogTitle className="text-green-900 leading-tight">Edit Order</DialogTitle>
              <p className="text-xs text-muted-foreground font-mono">{order.uuid.slice(0, 8)}…</p>
            </div>
          </div>
        </DialogHeader>

        <div className="rounded-xl bg-gradient-to-r from-teal-50 to-green-50 border border-teal-100 p-3 text-xs">
          <p className="font-semibold text-teal-700 text-[11px] uppercase tracking-wide mb-2">Order Snapshot — read only</p>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
            <span className="text-teal-600/70">Total Amount</span>
            <span className="font-mono font-semibold text-slate-700">{Number(order.total_amount).toLocaleString()} {order.currency}</span>
            <span className="text-teal-600/70">Grand Total</span>
            <span className="font-mono font-bold text-teal-700">{Number(order.grand_total).toLocaleString()} {order.currency}</span>
            <span className="text-teal-600/70">Delivery Fee</span>
            <span className="font-mono text-slate-700">{Number(order.delivery_fee)} {order.currency}</span>
            <span className="text-teal-600/70">Payment Method</span>
            <span className="capitalize">{order.payment_method_type ?? "—"}</span>
            <span className="text-teal-600/70">Customer UUID</span>
            <span className="font-mono truncate text-slate-500">{order.user_uuid.slice(0, 12)}…</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Action Type</label>
            <Select value={actionType} onValueChange={setActionType}>
              <SelectTrigger className="w-full border-green-200 focus:ring-green-400">
                <SelectValue placeholder="Select action…" />
              </SelectTrigger>
              <SelectContent>
                {ACTION_TYPES.map(at => (
                  <SelectItem key={at.value} value={at.value}>{at.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {actionType === "status_update" && (
            <>
              <div className="space-y-1">
                <label className="text-sm font-medium">New Status</label>
                <Select value={newStatus} onValueChange={setNewStatus}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ALL_STATUSES.map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Tracking Number <span className="text-muted-foreground">(optional)</span></label>
                <Input value={trackingNumber} onChange={e => setTrackingNumber(e.target.value)} placeholder="TRK123…" />
              </div>
            </>
          )}

          {actionType === "delivery_note_updated" && (
            <div className="space-y-1">
              <label className="text-sm font-medium">Delivery Notes</label>
              <Textarea
                value={deliveryNotes}
                onChange={e => setDeliveryNotes(e.target.value)}
                rows={3}
                placeholder="Leave at door…"
              />
            </div>
          )}

          {actionType === "address_corrected" && (
            <div className="space-y-1">
              <label className="text-sm font-medium">Shipping Address (JSON)</label>
              <Textarea
                value={shippingAddress}
                onChange={e => setShippingAddress(e.target.value)}
                rows={6}
                className="font-mono text-xs"
              />
            </div>
          )}

          {(actionType === "refund_approved" || actionType === "refunded") && (
            <>
              <div className="space-y-1">
                <label className="text-sm font-medium">Refund Amount ({order.currency})</label>
                <Input
                  type="number"
                  value={refundAmount}
                  onChange={e => setRefundAmount(e.target.value)}
                  placeholder="45000"
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Refunded Via</label>
                <Select value={refundedVia} onValueChange={setRefundedVia}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select method…" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="wallet">Wallet</SelectItem>
                    <SelectItem value="bank_card">Bank Card</SelectItem>
                    <SelectItem value="cash">Cash</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          {actionType === "refund_rejected" && (
            <div className="space-y-1">
              <label className="text-sm font-medium">Rejection Reason</label>
              <Input
                value={rejectionReason}
                onChange={e => setRejectionReason(e.target.value)}
                placeholder="Past refund window…"
              />
            </div>
          )}

          {actionType === "note_added" && (
            <div className="space-y-1">
              <label className="text-sm font-medium">Internal Note</label>
              <Textarea
                value={internalNote}
                onChange={e => setInternalNote(e.target.value)}
                rows={3}
                placeholder="Customer called, asked to leave at door…"
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="text-sm font-medium">
              Reason <span className="text-destructive">*</span>
            </label>
            <Textarea
              value={reason}
              onChange={e => setReason(e.target.value)}
              rows={2}
              placeholder="Why is this change being made?"
              required
            />
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" type="button">Cancel</Button>
            </DialogClose>
            <Button
              type="submit"
              disabled={!actionType || !reason.trim() || isSubmitting}
              className="bg-gradient-to-r from-green-600 to-teal-600 hover:from-green-700 hover:to-teal-700 text-white border-0 shadow"
            >
              {isSubmitting ? "Saving…" : "Save & Audit"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function AuditLogDialog({
  order,
  open,
  onOpenChange,
  entries,
}: {
  order: OrderWithProfile | null
  open: boolean
  onOpenChange: (open: boolean) => void
  entries: AuditEntry[]
}) {
  if (!order) return null
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-sm">
              <History className="h-4 w-4 text-white" />
            </div>
            <div>
              <DialogTitle className="text-amber-900 leading-tight">Audit History</DialogTitle>
              <p className="text-xs text-muted-foreground font-mono">{order.uuid.slice(0, 8)}…</p>
            </div>
          </div>
        </DialogHeader>

        {entries.length === 0 ? (
          <div className="text-center py-10">
            <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3">
              <History className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">No audit entries yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {entries.map((entry, i) => (
              <div key={entry.uuid} className="relative pl-5">
                <div className="absolute left-0 top-3 h-2.5 w-2.5 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 shadow-sm" />
                {i < entries.length - 1 && <div className="absolute left-[5px] top-5 bottom-0 w-px bg-amber-200" />}
                <div className="rounded-xl border border-amber-100 bg-gradient-to-r from-amber-50 to-orange-50 p-3 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 text-[11px] font-semibold">
                      {entry.action_type}
                    </span>
                    <span className="text-amber-600/70 text-[11px]">
                      {new Date(entry.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-slate-700"><span className="font-semibold text-amber-800">Reason:</span> {entry.reason}</p>
                  {Object.keys(entry.metadata ?? {}).length > 0 && (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-amber-600 hover:text-amber-800 font-medium">Metadata</summary>
                      <pre className="mt-1.5 bg-white/80 border border-amber-200 rounded-lg p-2 overflow-x-auto text-[11px] text-slate-600">
                        {JSON.stringify(entry.metadata, null, 2)}
                      </pre>
                    </details>
                  )}
                  <details>
                    <summary className="cursor-pointer text-amber-600 hover:text-amber-800 font-medium">Snapshot diff</summary>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      <div>
                        <p className="font-semibold text-red-600 mb-1 text-[11px]">Before</p>
                        <pre className="bg-red-50 border border-red-200 rounded-lg p-2 overflow-x-auto text-[10px] max-h-40 text-red-800">
                          {JSON.stringify(entry.previous_snapshot, null, 2)}
                        </pre>
                      </div>
                      <div>
                        <p className="font-semibold text-green-600 mb-1 text-[11px]">After</p>
                        <pre className="bg-green-50 border border-green-200 rounded-lg p-2 overflow-x-auto text-[10px] max-h-40 text-green-800">
                          {JSON.stringify(entry.new_snapshot, null, 2)}
                        </pre>
                      </div>
                    </div>
                  </details>
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
