"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  DollarSign, ShoppingCart, Store, Package, Truck, Layers, Loader2, Activity,
} from "lucide-react"
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts"
import { fetchPlatformDashboard, fetchAuditLog } from "../pim-actions"

const fmtM = (n: number) => n >= 1_000_000 ? `₮${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `₮${(n / 1000).toFixed(1)}K` : `₮${n}`

type Dash = Awaited<ReturnType<typeof fetchPlatformDashboard>>
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Audit = any

const PIE_COLORS = ["#6366f1", "#f59e0b"]

export function DashboardSection() {
  const [d, setD] = useState<Dash | null>(null)
  const [audit, setAudit] = useState<Audit[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    ;(async () => {
      setLoading(true)
      try {
        const [dash, log] = await Promise.all([fetchPlatformDashboard(), fetchAuditLog(8)])
        if (mounted) {
          setD(dash); setAudit(log)
        }
      } finally { 
        if (mounted) setLoading(false) 
      }
    })()
    return () => { mounted = false }
  }, [])

  if (loading || !d) {
    return <div className="flex items-center justify-center h-64 text-slate-400"><Loader2 className="h-6 w-6 animate-spin mr-2" /> Loading platform overview…</div>
  }

  const KPIS = [
    { label: "Gross Merchandise Value", value: fmtM(d.gmv), Icon: DollarSign, from: "from-indigo-500", to: "to-violet-600" },
    { label: "Total Orders", value: String(d.orders), Icon: ShoppingCart, from: "from-orange-400", to: "to-rose-500" },
    { label: "Active Storefronts", value: `${d.storefronts.active}/${d.storefronts.total}`, Icon: Store, from: "from-emerald-400", to: "to-teal-500" },
    { label: "Pending Deliveries", value: String(d.deliveries.pending), Icon: Truck, from: "from-blue-400", to: "to-cyan-500" },
  ]

  const revenueSplit = [
    { name: "Platform", value: d.platformRevenue },
    { name: "Storefronts", value: d.storefrontRevenue },
  ]

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {KPIS.map(({ label, value, Icon, from, to }) => (
          <Card key={label} className={`bg-gradient-to-br ${from} ${to} border-0 shadow-lg`}>
            <CardContent className="pt-4 pb-3 flex items-start justify-between">
              <div>
                <p className="text-xs text-white/75 font-medium">{label}</p>
                <p className="text-2xl font-extrabold text-white mt-1 tracking-tight">{value}</p>
              </div>
              <div className="h-9 w-9 rounded-xl bg-white/20 flex items-center justify-center"><Icon className="h-5 w-5 text-white" /></div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-1"><CardTitle className="text-sm font-semibold text-slate-700">Weekly GMV (last 8 weeks)</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={d.weekly} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="gmvGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" /><stop offset="100%" stopColor="#7c3aed" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#94a3b8" }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} tickFormatter={(v) => fmtM(Number(v))} />
                <Tooltip formatter={(v) => fmtM(Number(v))} contentStyle={{ borderRadius: 10, border: "none", boxShadow: "0 4px 24px rgba(0,0,0,0.1)", fontSize: 13 }} cursor={{ fill: "#f1f5f9" }} />
                <Bar dataKey="gmv" fill="url(#gmvGrad)" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-sm font-semibold text-slate-700">Revenue Split by Entity</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={revenueSplit} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3}>
                  {revenueSplit.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                </Pie>
                <Tooltip formatter={(v) => fmtM(Number(v))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold flex items-center gap-2 text-slate-700"><Layers className="h-4 w-4 text-violet-500" /> Catalogue</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Canonical products" value={d.products} />
            <Row label="Total listings" value={d.listings.total} />
            <Row label="Platform listings" value={d.listings.platform} />
            <Row label="Storefront listings" value={d.listings.storefront} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold flex items-center gap-2 text-slate-700"><Truck className="h-4 w-4 text-blue-500" /> Deliveries</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Total" value={d.deliveries.total} />
            <Row label="In progress" value={d.deliveries.pending} />
            <Row label="Delivered" value={d.deliveries.delivered} />
            <Row label="Storefronts (active)" value={`${d.storefronts.active}/${d.storefronts.total}`} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-semibold flex items-center gap-2 text-slate-700"><Activity className="h-4 w-4 text-indigo-500" /> Recent Activity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {audit.length === 0 && <p className="text-sm text-slate-400 py-4 text-center">No activity yet.</p>}
            {audit.map(a => (
              <div key={a.uuid} className="flex items-start gap-2 py-1.5 border-b last:border-0">
                <Badge variant="outline" className="text-[10px] shrink-0">{a.action}</Badge>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-700 truncate">{a.entity_name ?? a.entity_type}</p>
                  <p className="text-[10px] text-slate-400">{a.entity_type} · {new Date(a.created_at).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-bold text-slate-700">{value}</span>
    </div>
  )
}
