"use client"

import { useState, useEffect, useRef } from "react"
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
import { ChevronUp, ChevronDown, Search, X, History, ListOrdered, Package } from "lucide-react"
import {
  fetchOrdersWithProfiles,
  fetchOrderItemsByOrder,
  createOrderItemAuditEntry,
  fetchOrderItemAuditLog,
} from "../actions"

type OrderSummary = {
  uuid: string
  status: string
  total_amount: number
  currency: string
  created_at: string
  profiles: { name: string | null; surname: string | null } | null
}

type OrderItem = {
  uuid: string
  order_uuid: string
  product_uuid: string | null
  quantity: number
  unit_price: number
  discount_price: number | null
  line_total: number
  snapshot_name: string
  snapshot_sku: string | null
  snapshot_thumbnail_url: string | null
  snapshot_brand_name: string | null
  created_at: string
  products: { name: string | null; sku: string | null; thumbnail_url: string | null } | null
}

type AuditEntry = {
  uuid: string
  action_type: string
  reason: string
  metadata: Record<string, unknown>
  previous_snapshot: Record<string, unknown>
  created_at: string
  changed_by: string
}

const ITEM_ACTION_TYPES = [
  { value: "refund_issued",    label: "Refund Issued" },
  { value: "return_processed", label: "Return Processed" },
  { value: "void",             label: "Void Item" },
  { value: "note_added",       label: "Add Internal Note" },
]

const STATUS_COLORS: Record<string, string> = {
  pending:          "bg-yellow-100 text-yellow-800",
  confirmed:        "bg-blue-100 text-blue-800",
  shipped:          "bg-purple-100 text-purple-800",
  delivered:        "bg-green-100 text-green-800",
  cancelled:        "bg-red-100 text-red-800",
  refund_requested: "bg-orange-100 text-orange-800",
  refunded:         "bg-gray-100 text-gray-800",
}

function SortBtn({
  col,
  sortingFns,
  onToggle,
}: {
  col: string
  sortingFns: Record<string, "asc" | "desc">
  onToggle: (col: string) => void
}) {
  return (
    <Button variant="ghost" size="sm" className="ml-1 h-8 w-8 border-gray-200" onClick={() => onToggle(col)}>
      <ChevronUp className="h-3 w-3 pl-1" />
      <ChevronDown className="h-3 w-3 pr-1 -mt-2" />
    </Button>
  )
}

export function OrderItemsSection({ selectedOrder }: { selectedOrder?: string }) {
  const [allOrders, setAllOrders] = useState<OrderSummary[]>([])
  const [activeOrderUuid, setActiveOrderUuid] = useState<string | undefined>(selectedOrder)
  const [activeOrder, setActiveOrder] = useState<OrderSummary | null>(null)

  const [orderSearchQuery, setOrderSearchQuery] = useState("")
  const [orderSearchResults, setOrderSearchResults] = useState<OrderSummary[]>([])
  const [orderSearchOpen, setOrderSearchOpen] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)

  const [items, setItems] = useState<OrderItem[] | null>(null)
  const [itemSearchQuery, setItemSearchQuery] = useState("")
  const [sortingFns, setSortingFns] = useState<Record<string, "asc" | "desc">>({})

  const [compensatingItem, setCompensatingItem] = useState<OrderItem | null>(null)
  const [isCompensateOpen, setIsCompensateOpen] = useState(false)
  const [auditItem, setAuditItem] = useState<OrderItem | null>(null)
  const [isAuditOpen, setIsAuditOpen] = useState(false)
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([])

  useEffect(() => {
    fetchOrdersWithProfiles().then(data => setAllOrders(data as OrderSummary[]))
  }, [])

  useEffect(() => {
    setActiveOrderUuid(selectedOrder)
  }, [selectedOrder])

  useEffect(() => {
    if (!activeOrderUuid) { setActiveOrder(null); setItems(null); return }
    const found = allOrders.find(o => o.uuid === activeOrderUuid)
    setActiveOrder(found ?? null)
    setItems(null)
    fetchOrderItemsByOrder(activeOrderUuid).then(data => setItems(data as OrderItem[]))
  }, [activeOrderUuid, allOrders])

  useEffect(() => {
    const q = orderSearchQuery.trim().toLowerCase()
    if (!q) { setOrderSearchResults([]); return }
    setOrderSearchResults(
      allOrders.filter(o => {
        const name = `${o.profiles?.name ?? ""} ${o.profiles?.surname ?? ""}`.toLowerCase()
        return (
          o.uuid.toLowerCase().includes(q) ||
          o.status.toLowerCase().includes(q) ||
          name.includes(q) ||
          o.created_at.includes(q) ||
          String(o.total_amount).includes(q)
        )
      }).slice(0, 10)
    )
  }, [orderSearchQuery, allOrders])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node))
        setOrderSearchOpen(false)
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  useEffect(() => {
    if (!items || Object.keys(sortingFns).length === 0) return
    const sorted = [...items].sort((a, b) => {
      for (const [col, dir] of Object.entries(sortingFns)) {
        const aVal = a[col as keyof OrderItem]
        const bVal = b[col as keyof OrderItem]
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
    // Only update if sorting actually changed the order
    const JSONsorted = JSON.stringify(sorted)
    const JSONcurrent = JSON.stringify(items)
    if (JSONsorted !== JSONcurrent) {
      setItems(sorted)
    }
  }, [sortingFns, items])

  const toggleSort = (col: string) =>
    setSortingFns({ [col]: sortingFns[col] === "asc" ? "desc" : "asc" })

  const filteredItems = (items ?? []).filter(item => {
    const q = itemSearchQuery.trim().toLowerCase()
    if (!q) return true
    return (
      item.uuid.toLowerCase().includes(q) ||
      (item.snapshot_name ?? "").toLowerCase().includes(q) ||
      (item.snapshot_sku ?? "").toLowerCase().includes(q) ||
      String(item.unit_price).includes(q) ||
      String(item.line_total).includes(q) ||
      item.created_at.includes(q)
    )
  })

  const handleSelectOrder = (uuid: string) => {
    setActiveOrderUuid(uuid)
    setOrderSearchQuery("")
    setOrderSearchOpen(false)
  }

  const openAuditLog = async (item: OrderItem) => {
    setAuditItem(item)
    setIsAuditOpen(true)
    const entries = await fetchOrderItemAuditLog(item.uuid)
    setAuditEntries(entries as AuditEntry[])
  }

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between bg-gradient-to-r from-orange-50 to-amber-50 border-b rounded-t-lg">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center shadow">
            <ListOrdered className="h-4 w-4 text-white" />
          </div>
          <div>
            <CardTitle className="text-orange-900">
              Order Items
              {activeOrder && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  — <span className="font-mono">{activeOrder.uuid.slice(0, 8)}…</span>
                  {" "}
                  <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[activeOrder.status] ?? ""}`}>
                    {activeOrder.status}
                  </span>
                </span>
              )}
            </CardTitle>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-4 relative" ref={searchRef}>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              className="pl-8 pr-8"
              placeholder="Search orders by UUID, customer name, status, date, amount…"
              value={orderSearchQuery}
              onChange={e => { setOrderSearchQuery(e.target.value); setOrderSearchOpen(true) }}
              onFocus={() => { if (orderSearchQuery.trim()) setOrderSearchOpen(true) }}
            />
            {orderSearchQuery && (
              <button type="button" onClick={() => { setOrderSearchQuery(""); setOrderSearchOpen(false) }}
                className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {orderSearchOpen && orderSearchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-background border rounded-lg shadow-lg max-h-80 overflow-y-auto">
              {orderSearchResults.map(order => (
                <div
                  key={order.uuid}
                  className="px-3 py-2.5 hover:bg-muted/50 cursor-pointer border-b last:border-b-0"
                  onClick={() => handleSelectOrder(order.uuid)}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs">{order.uuid.slice(0, 8)}…</span>
                    <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[11px] font-medium ${STATUS_COLORS[order.status] ?? ""}`}>
                      {order.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground">
                    <span>
                      {order.profiles
                        ? `${order.profiles.name ?? ""} ${order.profiles.surname ?? ""}`.trim() || "Unknown"
                        : "Unknown"}
                    </span>
                    <span className="font-mono">{Number(order.total_amount).toLocaleString()} {order.currency}</span>
                    <span>{new Date(order.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
          {orderSearchOpen && orderSearchQuery.trim() && orderSearchResults.length === 0 && (
            <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-background border rounded-lg shadow-sm px-3 py-2.5 text-sm text-muted-foreground">
              No orders found
            </div>
          )}
        </div>

        {activeOrderUuid && (
          <div className="mb-3 relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              className="pl-8 pr-8"
              placeholder="Filter items by UUID, product name, SKU, price, date…"
              value={itemSearchQuery}
              onChange={e => setItemSearchQuery(e.target.value)}
            />
            {itemSearchQuery && (
              <button type="button" onClick={() => setItemSearchQuery("")}
                className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}

        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/80">
              <TableHead className="font-semibold">Product</TableHead>
              <TableHead className="font-semibold">
                Name
                <SortBtn col="snapshot_name" sortingFns={sortingFns} onToggle={toggleSort} />
              </TableHead>
              <TableHead className="font-semibold">SKU</TableHead>
              <TableHead className="font-semibold">
                Qty
                <SortBtn col="quantity" sortingFns={sortingFns} onToggle={toggleSort} />
              </TableHead>
              <TableHead className="font-semibold">
                Unit Price
                <SortBtn col="unit_price" sortingFns={sortingFns} onToggle={toggleSort} />
              </TableHead>
              <TableHead className="font-semibold">
                Discount
                <SortBtn col="discount_price" sortingFns={sortingFns} onToggle={toggleSort} />
              </TableHead>
              <TableHead className="font-semibold">
                Line Total
                <SortBtn col="line_total" sortingFns={sortingFns} onToggle={toggleSort} />
              </TableHead>
              <TableHead className="font-semibold">
                Date
                <SortBtn col="created_at" sortingFns={sortingFns} onToggle={toggleSort} />
              </TableHead>
              <TableHead className="text-right font-semibold">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!activeOrderUuid ? (
              <TableRow>
                <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                  Search for an order above to view its items.
                </TableCell>
              </TableRow>
            ) : items === null ? (
              <TableRow>
                <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                  Loading items…
                </TableCell>
              </TableRow>
            ) : filteredItems.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                  No items found.
                </TableCell>
              </TableRow>
            ) : filteredItems.map((item, idx) => (
              <TableRow key={item.uuid} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50/40"}>
                <TableCell>
                  {item.snapshot_thumbnail_url ? (
                    <img
                      src={item.snapshot_thumbnail_url}
                      alt={item.snapshot_name}
                      className="w-12 h-12 object-cover rounded-lg border border-border shadow-sm"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-orange-100 to-amber-100 border border-orange-200 flex items-center justify-center">
                      <Package className="h-5 w-5 text-amber-400" />
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  <div className="font-medium text-sm text-slate-800">{item.snapshot_name}</div>
                  {item.snapshot_brand_name && (
                    <div className="text-xs text-indigo-600 font-medium mt-0.5">{item.snapshot_brand_name}</div>
                  )}
                </TableCell>
                <TableCell>
                  <span className="text-xs font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded">{item.snapshot_sku ?? "—"}</span>
                </TableCell>
                <TableCell>
                  <span className="text-sm font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">{item.quantity}</span>
                </TableCell>
                <TableCell>
                  <span className="text-sm font-semibold text-blue-700">{Number(item.unit_price).toLocaleString()}</span>
                </TableCell>
                <TableCell>
                  {item.discount_price != null
                    ? <span className="text-sm font-semibold text-emerald-600">{Number(item.discount_price).toLocaleString()}</span>
                    : <span className="text-xs text-muted-foreground">—</span>}
                </TableCell>
                <TableCell>
                  <span className="text-sm font-bold text-amber-700">{Number(item.line_total).toLocaleString()}</span>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {new Date(item.created_at).toLocaleDateString()}
                </TableCell>
                <TableCell className="text-right space-x-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="hover:bg-orange-50 hover:text-orange-700"
                    onClick={() => { setCompensatingItem(item); setIsCompensateOpen(true) }}
                    title="Compensate / audit action"
                  >
                    Compensate
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="hover:bg-amber-50 hover:text-amber-700"
                    onClick={() => openAuditLog(item)}
                    title="Audit history"
                  >
                    <History className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {compensatingItem && (
          <ItemCompensateDialog
            item={compensatingItem}
            open={isCompensateOpen}
            onOpenChange={open => { setIsCompensateOpen(open); if (!open) setCompensatingItem(null) }}
          />
        )}

        <ItemAuditLogDialog
          item={auditItem}
          open={isAuditOpen}
          onOpenChange={open => { setIsAuditOpen(open); if (!open) setAuditItem(null) }}
          entries={auditEntries}
        />
      </CardContent>
    </Card>
  )
}

function ItemCompensateDialog({
  item,
  open,
  onOpenChange,
}: {
  item: OrderItem
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [actionType, setActionType] = useState("")
  const [reason, setReason] = useState("")
  const [refundAmount, setRefundAmount] = useState("")
  const [returnId, setReturnId] = useState("")
  const [internalNote, setInternalNote] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (open) {
      setActionType("")
      setReason("")
      setRefundAmount("")
      setReturnId("")
      setInternalNote("")
      setError(null)
      setSuccess(false)
    }
  }, [open, item])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!actionType || !reason.trim()) return
    setIsSubmitting(true)
    setError(null)

    try {
      let metadata: Record<string, unknown> = {}

      switch (actionType) {
        case "refund_issued":
          metadata = {
            refund_amount: parseFloat(refundAmount) || 0,
            ...(returnId ? { return_id: returnId } : {}),
          }
          break
        case "return_processed":
          metadata = { ...(returnId ? { return_id: returnId } : {}) }
          break
        case "void":
          metadata = {}
          break
        case "note_added":
          metadata = { note: internalNote }
          break
      }

      await createOrderItemAuditEntry({
        orderItemUuid: item.uuid,
        orderUuid: item.order_uuid,
        actionType,
        reason,
        metadata,
      })

      setSuccess(true)
      setTimeout(() => onOpenChange(false), 800)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log audit entry")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2.5 pb-1">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center shadow-sm">
              <Package className="h-4 w-4 text-white" />
            </div>
            <div>
              <DialogTitle className="text-orange-900 leading-tight">Compensate Item</DialogTitle>
              <p className="text-xs text-muted-foreground font-mono">{item.uuid.slice(0, 8)}…</p>
            </div>
          </div>
        </DialogHeader>

        <div className="rounded-xl bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-100 p-3 text-xs">
          <p className="font-semibold text-orange-700 text-[11px] uppercase tracking-wide mb-2">Item Snapshot — read only</p>
          <div className="flex gap-3 items-start">
            {item.snapshot_thumbnail_url && (
              <img src={item.snapshot_thumbnail_url} alt="" className="w-14 h-14 rounded-lg object-cover border border-orange-200 shadow-sm shrink-0" />
            )}
            <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 flex-1">
              <span className="text-orange-600/70">Product</span>
              <span className="font-medium text-slate-700">{item.snapshot_name}</span>
              <span className="text-orange-600/70">SKU</span>
              <span className="font-mono text-slate-600">{item.snapshot_sku ?? "—"}</span>
              <span className="text-orange-600/70">Quantity</span>
              <span className="font-semibold text-slate-700">{item.quantity}</span>
              <span className="text-orange-600/70">Unit Price</span>
              <span className="font-mono font-semibold text-blue-700">{Number(item.unit_price).toLocaleString()}</span>
              <span className="text-orange-600/70">Line Total</span>
              <span className="font-mono font-bold text-amber-700">{Number(item.line_total).toLocaleString()}</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="text-sm font-medium">Action Type</label>
            <Select value={actionType} onValueChange={setActionType}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select action…" />
              </SelectTrigger>
              <SelectContent>
                {ITEM_ACTION_TYPES.map(at => (
                  <SelectItem key={at.value} value={at.value}>{at.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {actionType === "refund_issued" && (
            <>
              <div className="space-y-1">
                <label className="text-sm font-medium">Refund Amount</label>
                <Input
                  type="number"
                  value={refundAmount}
                  onChange={e => setRefundAmount(e.target.value)}
                  placeholder="500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Return ID <span className="text-muted-foreground">(optional)</span></label>
                <Input
                  value={returnId}
                  onChange={e => setReturnId(e.target.value)}
                  placeholder="RTN-001…"
                />
              </div>
            </>
          )}

          {actionType === "return_processed" && (
            <div className="space-y-1">
              <label className="text-sm font-medium">Return ID <span className="text-muted-foreground">(optional)</span></label>
              <Input
                value={returnId}
                onChange={e => setReturnId(e.target.value)}
                placeholder="RTN-001…"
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
                placeholder="Describe the compensation or note…"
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
              placeholder="Why is this action being taken?"
              required
            />
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>
          )}
          {success && (
            <div className="rounded-lg bg-green-50 border border-green-200 px-3 py-2 text-sm text-green-700 flex items-center gap-2">
              <span className="font-bold">✓</span> Audit entry recorded successfully.
            </div>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" type="button">Cancel</Button>
            </DialogClose>
            <Button
              type="submit"
              disabled={!actionType || !reason.trim() || isSubmitting || success}
              className="bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white border-0 shadow"
            >
              {isSubmitting ? "Saving…" : "Log Audit Entry"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ItemAuditLogDialog({
  item,
  open,
  onOpenChange,
  entries,
}: {
  item: OrderItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
  entries: AuditEntry[]
}) {
  if (!item) return null
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center shadow-sm">
              <History className="h-4 w-4 text-white" />
            </div>
            <div>
              <DialogTitle className="text-orange-900 leading-tight">Item Audit History</DialogTitle>
              <p className="text-xs text-muted-foreground font-medium">{item.snapshot_name}</p>
            </div>
          </div>
        </DialogHeader>

        {entries.length === 0 ? (
          <div className="text-center py-10">
            <div className="h-12 w-12 rounded-full bg-orange-50 flex items-center justify-center mx-auto mb-3">
              <History className="h-5 w-5 text-orange-300" />
            </div>
            <p className="text-sm text-muted-foreground">No audit entries yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {entries.map((entry, i) => (
              <div key={entry.uuid} className="relative pl-5">
                <div className="absolute left-0 top-3 h-2.5 w-2.5 rounded-full bg-gradient-to-br from-orange-400 to-amber-500 shadow-sm" />
                {i < entries.length - 1 && <div className="absolute left-[5px] top-5 bottom-0 w-px bg-orange-200" />}
                <div className="rounded-xl border border-orange-100 bg-gradient-to-r from-orange-50 to-amber-50 p-3 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-orange-200 text-orange-900 text-[11px] font-semibold">
                      {entry.action_type}
                    </span>
                    <span className="text-orange-600/70 text-[11px]">
                      {new Date(entry.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-slate-700"><span className="font-semibold text-orange-800">Reason:</span> {entry.reason}</p>
                  {Object.keys(entry.metadata ?? {}).length > 0 && (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-orange-600 hover:text-orange-800 font-medium">Metadata</summary>
                      <pre className="mt-1.5 bg-white/80 border border-orange-200 rounded-lg p-2 overflow-x-auto text-[11px] text-slate-600">
                        {JSON.stringify(entry.metadata, null, 2)}
                      </pre>
                    </details>
                  )}
                  <details>
                    <summary className="cursor-pointer text-orange-600 hover:text-orange-800 font-medium">Item snapshot</summary>
                    <pre className="mt-1.5 bg-white/80 border border-orange-200 rounded-lg p-2 overflow-x-auto text-[10px] max-h-40 text-slate-600">
                      {JSON.stringify(entry.previous_snapshot, null, 2)}
                    </pre>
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
