"use client"

import { useEffect, useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Truck, Package, CheckCircle, Clock, Plus, Loader2, User, MapPin } from "lucide-react"
import {
  fetchDeliveries, fetchDispatchableOrders, createDelivery, updateDeliveryStatus,
  fetchDrivers, createDriver, assignDriver, fetchDeliveryAnalytics,
  type DeliveryRow,
} from "../pim-actions"

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700", assigned: "bg-blue-100 text-blue-700",
  picked_up: "bg-indigo-100 text-indigo-700", in_transit: "bg-violet-100 text-violet-700",
  out_for_delivery: "bg-violet-100 text-violet-700", delivered: "bg-emerald-100 text-emerald-700",
  failed: "bg-red-100 text-red-600", returned: "bg-rose-100 text-rose-700", cancelled: "bg-slate-100 text-slate-500",
}
const NEXT_STATUS: Record<string, string[]> = {
  pending: ["assigned", "cancelled"], assigned: ["picked_up", "cancelled"],
  picked_up: ["in_transit"], in_transit: ["out_for_delivery"], out_for_delivery: ["delivered", "failed"],
  failed: ["returned"], delivered: [], returned: [], cancelled: [],
}

type Driver = { uuid: string; full_name: string; phone: string | null; vehicle_type: string | null; vehicle_plate: string | null; is_active: boolean }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Dispatchable = { order_uuid: string; seller_entity_type: string; seller_storefront_uuid: string | null; order: any }

const fmt = (n: number) => `₮${n.toLocaleString()}`

export function DeliverySection() {
  const [tab, setTab] = useState("active")
  const [deliveries, setDeliveries] = useState<DeliveryRow[]>([])
  const [dispatchable, setDispatchable] = useState<Dispatchable[]>([])
  const [drivers, setDrivers] = useState<Driver[]>([])
  const [analytics, setAnalytics] = useState<{ byStatus: Record<string, number>; platform: number; storefront: number; totalFees: number; total: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [pending, startTransition] = useTransition()
  const [assignFor, setAssignFor] = useState<DeliveryRow | null>(null)
  const [driverOpen, setDriverOpen] = useState(false)
  const [dName, setDName] = useState(""); const [dPhone, setDPhone] = useState(""); const [dVeh, setDVeh] = useState(""); const [dPlate, setDPlate] = useState("")

  async function reload() {
    setLoading(true)
    try {
      const [d, o, dr, a] = await Promise.all([fetchDeliveries(), fetchDispatchableOrders(), fetchDrivers(), fetchDeliveryAnalytics()])
      setDeliveries(d); setDispatchable(o as Dispatchable[]); setDrivers(dr as Driver[]); setAnalytics(a)
    } finally { setLoading(false) }
  }
  useEffect(() => {
    let mounted = true
    ;(async () => {
      if (mounted) await reload()
    })()
    return () => { mounted = false }
  }, [])

  const advance = (d: DeliveryRow, status: string) =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    startTransition(async () => { await updateDeliveryStatus(d.uuid, status as any); await reload() })

  const dispatch = (seg: Dispatchable) =>
    startTransition(async () => {
      await createDelivery({
        order_uuid: seg.order_uuid, seller_entity_type: seg.seller_entity_type,
        seller_storefront_uuid: seg.seller_storefront_uuid,
        recipient_name: seg.order?.shipping_address?.name, fee: seg.order?.delivery_fee ?? 0,
      })
      await reload()
    })

  const assign = (driverUuid: string) => {
    if (!assignFor) return
    startTransition(async () => { await assignDriver(assignFor.uuid, driverUuid); setAssignFor(null); await reload() })
  }

  const addDriver = () => {
    if (!dName) return
    startTransition(async () => {
      await createDriver({ full_name: dName, phone: dPhone, vehicle_type: dVeh, vehicle_plate: dPlate })
      setDriverOpen(false); setDName(""); setDPhone(""); setDVeh(""); setDPlate("")
      await reload()
    })
  }

  const KPIS = analytics ? [
    { label: "Total Deliveries", value: analytics.total, Icon: Truck, color: "indigo" },
    { label: "In Progress", value: (analytics.byStatus["pending"] ?? 0) + (analytics.byStatus["assigned"] ?? 0) + (analytics.byStatus["in_transit"] ?? 0) + (analytics.byStatus["out_for_delivery"] ?? 0) + (analytics.byStatus["picked_up"] ?? 0), Icon: Clock, color: "amber" },
    { label: "Delivered", value: analytics.byStatus["delivered"] ?? 0, Icon: CheckCircle, color: "emerald" },
    { label: "Total Fees", value: fmt(analytics.totalFees), Icon: Package, color: "violet" },
  ] : []

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {KPIS.map(({ label, value, Icon, color }) => (
          <Card key={label}>
            <CardContent className="pt-4 pb-3 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className={`text-2xl font-bold text-${color}-600`}>{value}</p>
              </div>
              <div className={`h-9 w-9 rounded-lg bg-${color}-500/10 flex items-center justify-center`}>
                <Icon className={`h-5 w-5 text-${color}-600`} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2"><Truck className="h-4 w-4 text-indigo-500" /> Central Delivery</CardTitle>
            <CardDescription className="mt-0.5">All deliveries — platform & storefront — routed through one module. Analytics split by entity.</CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={() => setDriverOpen(true)}><Plus className="h-3.5 w-3.5 mr-1" /> Add Driver</Button>
        </CardHeader>
        <CardContent>
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="active">Active ({deliveries.filter(d => !["delivered","cancelled","returned"].includes(d.status)).length})</TabsTrigger>
              <TabsTrigger value="dispatch">To Dispatch ({dispatchable.length})</TabsTrigger>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="drivers">Drivers ({drivers.length})</TabsTrigger>
            </TabsList>

            {loading ? <div className="py-12 text-center text-slate-400"><Loader2 className="h-6 w-6 animate-spin inline" /></div> : (
              <>
                <TabsContent value="active" className="pt-3"><DeliveryTable rows={deliveries.filter(d => !["delivered","cancelled","returned"].includes(d.status))} advance={advance} onAssign={setAssignFor} pending={pending} /></TabsContent>
                <TabsContent value="all" className="pt-3"><DeliveryTable rows={deliveries} advance={advance} onAssign={setAssignFor} pending={pending} /></TabsContent>

                <TabsContent value="dispatch" className="pt-3">
                  <Table>
                    <TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Seller</TableHead><TableHead>Total</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {dispatchable.length === 0 && <TableRow><TableCell colSpan={4} className="text-center h-20 text-muted-foreground">Nothing to dispatch.</TableCell></TableRow>}
                      {dispatchable.map(seg => (
                        <TableRow key={`${seg.order_uuid}-${seg.seller_storefront_uuid ?? "p"}`}>
                          <TableCell className="font-mono text-xs">#{seg.order_uuid.slice(0, 8).toUpperCase()}</TableCell>
                          <TableCell><Badge variant="outline" className="text-xs">{seg.seller_entity_type === "platform" ? "Platform" : "Storefront"}</Badge></TableCell>
                          <TableCell className="text-sm">{fmt(Number(seg.order?.grand_total ?? 0))}</TableCell>
                          <TableCell className="text-right">
                            <Button size="sm" disabled={pending} onClick={() => dispatch(seg)}><Truck className="h-3.5 w-3.5 mr-1" /> Dispatch</Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TabsContent>

                <TabsContent value="drivers" className="pt-3">
                  <Table>
                    <TableHeader><TableRow><TableHead>Driver</TableHead><TableHead>Phone</TableHead><TableHead>Vehicle</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {drivers.length === 0 && <TableRow><TableCell colSpan={4} className="text-center h-20 text-muted-foreground">No drivers yet.</TableCell></TableRow>}
                      {drivers.map(dr => (
                        <TableRow key={dr.uuid}>
                          <TableCell className="font-medium text-sm flex items-center gap-2"><User className="h-3.5 w-3.5 text-slate-400" /> {dr.full_name}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{dr.phone ?? "—"}</TableCell>
                          <TableCell className="text-sm">{dr.vehicle_type ?? "—"} {dr.vehicle_plate ? `· ${dr.vehicle_plate}` : ""}</TableCell>
                          <TableCell><Badge className={`text-xs border-0 ${dr.is_active ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{dr.is_active ? "active" : "inactive"}</Badge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TabsContent>
              </>
            )}
          </Tabs>
        </CardContent>
      </Card>

      {assignFor && (
        <Dialog open={!!assignFor} onOpenChange={o => { if (!o) setAssignFor(null) }}>
          <DialogContent className="max-w-sm">
            <DialogHeader><DialogTitle className="flex items-center gap-2"><User className="h-4 w-4" /> Assign Driver</DialogTitle></DialogHeader>
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">Delivery #{assignFor.uuid.slice(0, 8).toUpperCase()}</p>
              <Select onValueChange={assign}>
                <SelectTrigger><SelectValue placeholder="Select a driver" /></SelectTrigger>
                <SelectContent>
                  {drivers.filter(d => d.is_active).map(d => <SelectItem key={d.uuid} value={d.uuid}>{d.full_name} {d.vehicle_plate ? `(${d.vehicle_plate})` : ""}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter><DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose></DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      <Dialog open={driverOpen} onOpenChange={setDriverOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><User className="h-4 w-4" /> Add Driver</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs text-muted-foreground">Full name *</Label><Input value={dName} onChange={e => setDName(e.target.value)} /></div>
            <div><Label className="text-xs text-muted-foreground">Phone</Label><Input value={dPhone} onChange={e => setDPhone(e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-xs text-muted-foreground">Vehicle</Label><Input value={dVeh} onChange={e => setDVeh(e.target.value)} placeholder="Van" /></div>
              <div><Label className="text-xs text-muted-foreground">Plate</Label><Input value={dPlate} onChange={e => setDPlate(e.target.value)} /></div>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline" disabled={pending}>Cancel</Button></DialogClose>
            <Button onClick={addDriver} disabled={pending || !dName}>{pending ? "Saving…" : "Add Driver"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function DeliveryTable({ rows, advance, onAssign, pending }: {
  rows: DeliveryRow[]
  advance: (d: DeliveryRow, status: string) => void
  onAssign: (d: DeliveryRow) => void
  pending: boolean
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Tracking</TableHead><TableHead>Order</TableHead><TableHead>Seller</TableHead>
          <TableHead>Recipient</TableHead><TableHead>Driver</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Advance</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 && <TableRow><TableCell colSpan={7} className="text-center h-20 text-muted-foreground">No deliveries.</TableCell></TableRow>}
        {rows.map(d => (
          <TableRow key={d.uuid}>
            <TableCell className="font-mono text-xs">{d.tracking_number}</TableCell>
            <TableCell className="font-mono text-xs">#{d.order_uuid.slice(0, 8).toUpperCase()}</TableCell>
            <TableCell><Badge variant="outline" className="text-xs">{d.seller_name}</Badge></TableCell>
            <TableCell className="text-sm">{d.recipient_name ?? "—"}<br /><span className="text-xs text-muted-foreground">{d.recipient_phone ?? ""}</span></TableCell>
            <TableCell className="text-sm">
              {d.driver_name ?? <Button variant="ghost" size="sm" className="h-6 text-xs text-indigo-600" onClick={() => onAssign(d)}><MapPin className="h-3 w-3 mr-1" /> Assign</Button>}
            </TableCell>
            <TableCell><Badge className={`text-[11px] border-0 ${STATUS_STYLE[d.status]}`}>{d.status}</Badge></TableCell>
            <TableCell className="text-right">
              <div className="flex justify-end gap-1">
                {(NEXT_STATUS[d.status] ?? []).map(ns => (
                  <Button key={ns} size="sm" variant="outline" className="h-7 text-xs capitalize" disabled={pending} onClick={() => advance(d, ns)}>
                    {ns.replace(/_/g, " ")}
                  </Button>
                ))}
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
