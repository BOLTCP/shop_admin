"use client"

import { useState, useEffect, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose,
} from "@/components/ui/dialog"
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, Legend, AreaChart, Area,
} from "recharts"
import {
  ChevronUp, ChevronDown, Star, MessageSquare, ShieldCheck, TrendingUp, X,
  Search, Trash2, BarChart2, List,
} from "lucide-react"
import { fetchProductReviewsAnalytics, deleteProductReview, type ReviewRow } from "../actions"

// ─── Constants ───────────────────────────────────────────────────────────────

const PIE_COLORS = ["#6366f1", "#8b5cf6", "#a78bfa", "#c4b5fd", "#ddd6fe"]

const RATING_COLORS: Record<number, string> = {
  5: "#22c55e",
  4: "#84cc16",
  3: "#eab308",
  2: "#f97316",
  1: "#ef4444",
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatMNT(v: number | null) {
  if (v == null) return "—"
  return `₮${Number(v).toLocaleString()}`
}

function fmtDate(s: string | null) {
  if (!s) return "—"
  return new Date(s).toLocaleDateString("en-GB", { year: "numeric", month: "short", day: "numeric" })
}

function StarDisplay({ rating }: { rating: number }) {
  return (
    <span className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={13}
          className={i <= rating ? "fill-yellow-400 text-yellow-400" : "text-gray-200 fill-gray-200"}
        />
      ))}
    </span>
  )
}

type SortKey =
  | "created_at" | "rating" | "product_name" | "brand_name"
  | "product_category_path_string" | "product_base_price"
  | "order_date" | "order_quantity" | "customer_name"
  | "payment_method_type" | "is_verified_purchase"

// Matches only if query starts at the beginning of the string or at a word boundary.
// Requires min 2 chars so single letters don't flood results.
function wordStartMatch(query: string, target: string | null | undefined): boolean {
  if (!target) return false
  const q = query.toLowerCase()
  const t = target.toLowerCase()
  if (t.startsWith(q)) return true
  return /[\s._\-/]/.test(t) && t.split(/[\s._\-/]+/).some((w) => w.startsWith(q))
}

// ─── Analytics Cards ─────────────────────────────────────────────────────────

function StatCard({ title, value, sub, icon }: {
  title: string; value: string | number; sub?: string; icon: React.ReactNode
}) {
  return (
    <Card>
      <CardContent className="pt-5 pb-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{title}</p>
            <p className="text-2xl font-bold mt-1">{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
          </div>
          <div className="text-muted-foreground mt-0.5">{icon}</div>
        </div>
      </CardContent>
    </Card>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function ProductReviewsSection() {
  const [rows, setRows] = useState<ReviewRow[]>([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState<"analytics" | "table">("analytics")

  // ── Filters ────────────────────────────────────────────────────────────────
  const [search, setSearch] = useState("")
  const [filterBrand, setFilterBrand] = useState("all")
  const [filterCategory, setFilterCategory] = useState("all")
  const [filterRating, setFilterRating] = useState("all")
  const [filterPayment, setFilterPayment] = useState("all")
  const [filterVerified, setFilterVerified] = useState("all")
  const [filterPriceMin, setFilterPriceMin] = useState("")
  const [filterPriceMax, setFilterPriceMax] = useState("")
  const [filterDateFrom, setFilterDateFrom] = useState("")
  const [filterDateTo, setFilterDateTo] = useState("")

  // ── Sorting ────────────────────────────────────────────────────────────────
  const [sortKey, setSortKey] = useState<SortKey>("created_at")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")

  // ── Delete dialog ──────────────────────────────────────────────────────────
  const [deleteTarget, setDeleteTarget] = useState<ReviewRow | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // ── Detail dialog ──────────────────────────────────────────────────────────
  const [detailRow, setDetailRow] = useState<ReviewRow | null>(null)

  useEffect(() => {
    setLoading(true)
    fetchProductReviewsAnalytics()
      .then(setRows)
      .finally(() => setLoading(false))
  }, [])

  // ── Derived filter options ─────────────────────────────────────────────────
  const brands = useMemo(() => {
    const s = new Set(rows.map((r) => r.brand_name ?? "Unknown"))
    return [...s].sort()
  }, [rows])

  const categories = useMemo(() => {
    const s = new Set(rows.map((r) => r.product_category_path_string ?? "Uncategorized"))
    return [...s].sort()
  }, [rows])

  const paymentMethods = useMemo(() => {
    const s = new Set(rows.map((r) => r.payment_method_type ?? "Unknown"))
    return [...s].sort()
  }, [rows])

  // ── Filtered + Sorted ──────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let data = rows.filter((r) => {
      if (search && search.length >= 2) {
        const matches =
          wordStartMatch(search, r.product_name) ||
          wordStartMatch(search, r.customer_name) ||
          wordStartMatch(search, r.customer_surname) ||
          wordStartMatch(search, r.title) ||
          wordStartMatch(search, r.body) ||
          wordStartMatch(search, r.brand_name)
        if (!matches) return false
      }
      if (filterBrand !== "all" && (r.brand_name ?? "Unknown") !== filterBrand) return false
      if (filterCategory !== "all" && (r.product_category_path_string ?? "Uncategorized") !== filterCategory) return false
      if (filterRating !== "all" && String(r.rating) !== filterRating) return false
      if (filterPayment !== "all" && (r.payment_method_type ?? "Unknown") !== filterPayment) return false
      if (filterVerified === "yes" && !r.is_verified_purchase) return false
      if (filterVerified === "no" && r.is_verified_purchase) return false
      const price = r.product_discount_price ?? r.product_base_price
      if (filterPriceMin && price < Number(filterPriceMin)) return false
      if (filterPriceMax && price > Number(filterPriceMax)) return false
      if (filterDateFrom && r.created_at < filterDateFrom) return false
      if (filterDateTo && r.created_at > filterDateTo + "T23:59:59Z") return false
      return true
    })

    data = [...data].sort((a, b) => {
      let av: string | number | boolean | null = a[sortKey] ?? ""
      let bv: string | number | boolean | null = b[sortKey] ?? ""
      if (sortKey === "customer_name") {
        av = `${a.customer_name ?? ""} ${a.customer_surname ?? ""}`
        bv = `${b.customer_name ?? ""} ${b.customer_surname ?? ""}`
      }
      if (av < bv) return sortDir === "asc" ? -1 : 1
      if (av > bv) return sortDir === "asc" ? 1 : -1
      return 0
    })

    return data
  }, [rows, search, filterBrand, filterCategory, filterRating, filterPayment, filterVerified, filterPriceMin, filterPriceMax, filterDateFrom, filterDateTo, sortKey, sortDir])

  // ── Analytics data ─────────────────────────────────────────────────────────
  const analytics = useMemo(() => {
    const total = filtered.length
    const avgRating = total ? filtered.reduce((s, r) => s + r.rating, 0) / total : 0
    const verifiedCount = filtered.filter((r) => r.is_verified_purchase).length
    const withOrder = filtered.filter((r) => r.order_date !== null).length

    // Rating distribution
    const ratingDist = [1, 2, 3, 4, 5].map((star) => ({
      star: `${star}★`,
      count: filtered.filter((r) => r.rating === star).length,
      fill: RATING_COLORS[star],
    }))

    // Reviews over time (by month)
    const monthMap: Record<string, number> = {}
    filtered.forEach((r) => {
      const d = new Date(r.created_at)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
      monthMap[key] = (monthMap[key] ?? 0) + 1
    })
    const reviewsOverTime = Object.entries(monthMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, count]) => ({ month, count }))

    // Avg rating by brand
    const brandMap: Record<string, { sum: number; count: number }> = {}
    filtered.forEach((r) => {
      const key = r.brand_name ?? "Unknown"
      if (!brandMap[key]) brandMap[key] = { sum: 0, count: 0 }
      brandMap[key].sum += r.rating
      brandMap[key].count += 1
    })
    const byBrand = Object.entries(brandMap)
      .map(([brand, { sum, count }]) => ({
        brand,
        avg: Math.round((sum / count) * 10) / 10,
        count,
      }))
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 10)

    // Reviews by category
    const catMap: Record<string, number> = {}
    filtered.forEach((r) => {
      const key = r.product_category_path_string ?? "Uncategorized"
      catMap[key] = (catMap[key] ?? 0) + 1
    })
    const byCategory = Object.entries(catMap)
      .map(([cat, count]) => ({ cat, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)

    // Reviews by payment method
    const pmMap: Record<string, number> = {}
    filtered.forEach((r) => {
      const key = r.payment_method_type ?? "Unknown"
      pmMap[key] = (pmMap[key] ?? 0) + 1
    })
    const byPayment = Object.entries(pmMap).map(([method, count]) => ({ method, count }))

    // Avg rating by price tier
    const tiers = [
      { label: "<100k", min: 0, max: 99999 },
      { label: "100k–300k", min: 100000, max: 299999 },
      { label: "300k–500k", min: 300000, max: 499999 },
      { label: "500k–1M", min: 500000, max: 999999 },
      { label: "1M+", min: 1000000, max: Infinity },
    ]
    const byPriceTier = tiers.map(({ label, min, max }) => {
      const group = filtered.filter((r) => {
        const p = r.product_discount_price ?? r.product_base_price
        return p >= min && p <= max
      })
      return {
        tier: label,
        count: group.length,
        avg: group.length ? Math.round((group.reduce((s, r) => s + r.rating, 0) / group.length) * 10) / 10 : 0,
      }
    })

    return { total, avgRating, verifiedCount, withOrder, ratingDist, reviewsOverTime, byBrand, byCategory, byPayment, byPriceTier }
  }, [filtered])


  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"))
    else { setSortKey(key); setSortDir("desc") }
  }

  function SortIcon({ k }: { k: SortKey }) {
    if (sortKey !== k) return <ChevronUp size={12} className="text-muted-foreground/40" />
    return sortDir === "asc" ? <ChevronUp size={12} /> : <ChevronDown size={12} />
  }

  function SortTh({ label, k, className }: { label: string; k: SortKey; className?: string }) {
    return (
      <TableHead
        className={`cursor-pointer select-none whitespace-nowrap ${className ?? ""}`}
        onClick={() => toggleSort(k)}
      >
        <span className="inline-flex items-center gap-1">
          {label} <SortIcon k={k} />
        </span>
      </TableHead>
    )
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setIsDeleting(true)
    try {
      await deleteProductReview(deleteTarget.uuid)
      setRows((prev) => prev.filter((r) => r.uuid !== deleteTarget.uuid))
      setDeleteTarget(null)
    } finally {
      setIsDeleting(false)
    }
  }

  function resetFilters() {
    setSearch("")
    setFilterBrand("all")
    setFilterCategory("all")
    setFilterRating("all")
    setFilterPayment("all")
    setFilterVerified("all")
    setFilterPriceMin("")
    setFilterPriceMax("")
    setFilterDateFrom("")
    setFilterDateTo("")
  }

  const activeFilterCount = [
    search, filterBrand !== "all", filterCategory !== "all", filterRating !== "all",
    filterPayment !== "all", filterVerified !== "all", filterPriceMin, filterPriceMax,
    filterDateFrom, filterDateTo,
  ].filter(Boolean).length

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-xl bg-gradient-to-r from-pink-50 via-rose-50 to-orange-50 border border-pink-100 px-5 py-4 flex items-center justify-between flex-wrap gap-3 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-pink-500 to-rose-600 flex items-center justify-center shadow">
            <Star size={18} className="text-white fill-white" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-rose-900">Product Reviews</h2>
            <p className="text-xs text-rose-600/70">
              {loading ? "Loading…" : `${analytics.total} review${analytics.total !== 1 ? "s" : ""} (filtered)`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={view === "analytics" ? "default" : "outline"}
            size="sm"
            onClick={() => setView("analytics")}
            className={`gap-1.5 ${view === "analytics" ? "bg-rose-600 hover:bg-rose-700 border-rose-600" : "border-rose-200 text-rose-700 hover:bg-rose-50"}`}
          >
            <BarChart2 size={15} /> Analytics
          </Button>
          <Button
            variant={view === "table" ? "default" : "outline"}
            size="sm"
            onClick={() => setView("table")}
            className={`gap-1.5 ${view === "table" ? "bg-rose-600 hover:bg-rose-700 border-rose-600" : "border-rose-200 text-rose-700 hover:bg-rose-50"}`}
          >
            <List size={15} /> Table
          </Button>
        </div>
      </div>

      {/* ── Filter Bar ────────────────────────────────────────────────────── */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            <div className="relative col-span-2 sm:col-span-3 lg:col-span-4 xl:col-span-1">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search product, customer, title…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-9 text-sm"
              />
            </div>
            <Select value={filterBrand} onValueChange={setFilterBrand}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Brand" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Brands</SelectItem>
                {brands.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterRating} onValueChange={setFilterRating}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Rating" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Ratings</SelectItem>
                {[5, 4, 3, 2, 1].map((r) => <SelectItem key={r} value={String(r)}>{r} ★</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterPayment} onValueChange={setFilterPayment}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Payment" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Methods</SelectItem>
                {paymentMethods.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterVerified} onValueChange={setFilterVerified}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Verified" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Reviews</SelectItem>
                <SelectItem value="yes">Verified Purchase</SelectItem>
                <SelectItem value="no">Unverified</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex gap-1.5 items-center">
              <Input
                placeholder="Min price"
                value={filterPriceMin}
                onChange={(e) => setFilterPriceMin(e.target.value)}
                className="h-9 text-sm"
                type="number"
              />
              <span className="text-muted-foreground text-xs">–</span>
              <Input
                placeholder="Max price"
                value={filterPriceMax}
                onChange={(e) => setFilterPriceMax(e.target.value)}
                className="h-9 text-sm"
                type="number"
              />
            </div>
            <div className="flex gap-1.5 items-center col-span-2">
              <Input
                type="date"
                value={filterDateFrom}
                onChange={(e) => setFilterDateFrom(e.target.value)}
                className="h-9 text-sm"
              />
              <span className="text-muted-foreground text-xs">–</span>
              <Input
                type="date"
                value={filterDateTo}
                onChange={(e) => setFilterDateTo(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={resetFilters} className="h-9 gap-1.5 text-muted-foreground">
                <X size={13} /> Clear ({activeFilterCount})
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="py-16 text-center text-muted-foreground">Loading reviews…</div>
      ) : view === "analytics" ? (
        <>
          {/* ── KPI Cards ────────────────────────────────────────────────── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Reviews"
              value={analytics.total}
              icon={<MessageSquare size={20} />}
            />
            <StatCard
              title="Avg Rating"
              value={analytics.avgRating.toFixed(2)}
              sub="out of 5"
              icon={<Star size={20} />}
            />
            <StatCard
              title="Verified Purchases"
              value={`${analytics.verifiedCount} (${analytics.total ? Math.round((analytics.verifiedCount / analytics.total) * 100) : 0}%)`}
              icon={<ShieldCheck size={20} />}
            />
            <StatCard
              title="With Order Data"
              value={`${analytics.withOrder} (${analytics.total ? Math.round((analytics.withOrder / analytics.total) * 100) : 0}%)`}
              icon={<TrendingUp size={20} />}
            />
          </div>

          {/* ── Charts Row 1 ─────────────────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Rating Distribution */}
            <Card>
              <CardHeader className="pb-2 pt-4">
                <CardTitle className="text-sm font-semibold">Rating Distribution</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={analytics.ratingDist} margin={{ top: 4, right: 12, bottom: 4, left: -16 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="star" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => [`${v} reviews`, "Count"]} />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {analytics.ratingDist.map((entry, i) => (
                        <Cell key={i} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Reviews Over Time */}
            <Card>
              <CardHeader className="pb-2 pt-4">
                <CardTitle className="text-sm font-semibold">Reviews Over Time</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={analytics.reviewsOverTime} margin={{ top: 4, right: 12, bottom: 4, left: -16 }}>
                    <defs>
                      <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="count" stroke="#6366f1" fill="url(#colorCount)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* ── Charts Row 2 ─────────────────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Avg Rating by Brand */}
            <Card>
              <CardHeader className="pb-2 pt-4">
                <CardTitle className="text-sm font-semibold">Avg Rating by Brand</CardTitle>
              </CardHeader>
              <CardContent>
                {analytics.byBrand.length === 0 ? (
                  <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">No data</div>
                ) : (
                  <ResponsiveContainer width="100%" height={Math.max(200, analytics.byBrand.length * 36)}>
                    <BarChart
                      layout="vertical"
                      data={analytics.byBrand}
                      margin={{ top: 4, right: 24, bottom: 4, left: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" domain={[0, 5]} tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="brand" width={90} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v, _, p) => [`${v} ★  (${p.payload.count} reviews)`, "Avg Rating"]} />
                      <Bar dataKey="avg" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* Reviews by Category */}
            <Card>
              <CardHeader className="pb-2 pt-4">
                <CardTitle className="text-sm font-semibold">Reviews by Category</CardTitle>
              </CardHeader>
              <CardContent>
                {analytics.byCategory.length === 0 ? (
                  <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">No data</div>
                ) : (
                  <ResponsiveContainer width="100%" height={Math.max(200, analytics.byCategory.length * 36)}>
                    <BarChart
                      layout="vertical"
                      data={analytics.byCategory}
                      margin={{ top: 4, right: 24, bottom: 4, left: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="cat" width={110} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v) => [`${v} reviews`, "Count"]} />
                      <Bar dataKey="count" fill="#06b6d4" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {/* ── Charts Row 3 ─────────────────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Reviews by Payment Method */}
            <Card>
              <CardHeader className="pb-2 pt-4">
                <CardTitle className="text-sm font-semibold">Reviews by Payment Method</CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-center">
                {analytics.byPayment.length === 0 ? (
                  <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">No data</div>
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie
                        data={analytics.byPayment}
                        dataKey="count"
                        nameKey="method"
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label={({ method, percent }) => `${method} ${Math.round((percent ?? 0) * 100)}%`}
                        labelLine={false}
                      >
                        {analytics.byPayment.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => [`${v} reviews`, "Count"]} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* Avg Rating by Price Tier */}
            <Card>
              <CardHeader className="pb-2 pt-4">
                <CardTitle className="text-sm font-semibold">Avg Rating by Price Tier (₮)</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={analytics.byPriceTier} margin={{ top: 4, right: 12, bottom: 4, left: -16 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="tier" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 5]} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v, _, p) => [`${v} ★  (${p.payload.count} reviews)`, "Avg Rating"]} />
                    <Bar dataKey="avg" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </>
      ) : (
        /* ── Table View ─────────────────────────────────────────────────── */
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="text-xs">
                  <SortTh label="Review Date" k="created_at" />
                  <SortTh label="Rating" k="rating" />
                  <SortTh label="Product" k="product_name" />
                  <SortTh label="Brand" k="brand_name" />
                  <SortTh label="Category" k="product_category_path_string" />
                  <SortTh label="Price" k="product_base_price" />
                  <SortTh label="Customer" k="customer_name" />
                  <SortTh label="Verified" k="is_verified_purchase" />
                  <SortTh label="Order Date" k="order_date" />
                  <SortTh label="Qty" k="order_quantity" />
                  <SortTh label="Payment" k="payment_method_type" />
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={12} className="text-center py-12 text-muted-foreground text-sm">
                      No reviews match the current filters.
                    </TableCell>
                  </TableRow>
                )}
                {filtered.map((r) => (
                  <TableRow
                    key={r.uuid}
                    className="text-xs cursor-pointer hover:bg-muted/50"
                    onClick={() => setDetailRow(r)}
                  >
                    <TableCell className="whitespace-nowrap">{fmtDate(r.created_at)}</TableCell>
                    <TableCell><StarDisplay rating={r.rating} /></TableCell>
                    <TableCell className="max-w-[160px] truncate font-medium">{r.product_name}</TableCell>
                    <TableCell>{r.brand_name ?? <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell className="max-w-[120px] truncate text-muted-foreground">{r.product_category_path_string ?? "—"}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {r.product_discount_price ? (
                        <span>
                          <span className="line-through text-muted-foreground mr-1">{formatMNT(r.product_base_price)}</span>
                          <span className="text-green-600 font-medium">{formatMNT(r.product_discount_price)}</span>
                        </span>
                      ) : formatMNT(r.product_base_price)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {r.customer_name || r.customer_surname
                        ? `${r.customer_name ?? ""} ${r.customer_surname ?? ""}`.trim()
                        : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell>
                      {r.is_verified_purchase ? (
                        <span className="inline-flex items-center gap-1 text-green-600 font-medium">
                          <ShieldCheck size={12} /> Yes
                        </span>
                      ) : (
                        <span className="text-muted-foreground">No</span>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{fmtDate(r.order_date)}</TableCell>
                    <TableCell>{r.order_quantity ?? <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell>
                      {r.payment_method_type ? (
                        <span className="inline-block px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[11px] font-medium capitalize">
                          {r.payment_method_type}
                        </span>
                      ) : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => setDeleteTarget(r)}
                      >
                        <Trash2 size={13} />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* ── Detail Dialog ──────────────────────────────────────────────────── */}
      <Dialog open={!!detailRow} onOpenChange={(o) => !o && setDetailRow(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <div className="flex items-center gap-2.5 pb-1">
              <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-pink-500 to-rose-600 flex items-center justify-center shadow-sm">
                <Star size={14} className="text-white fill-white" />
              </div>
              <DialogTitle className="text-rose-900">Review Detail</DialogTitle>
            </div>
          </DialogHeader>
          {detailRow && (
            <div className="space-y-3 text-sm">
              {/* Rating hero */}
              <div className={`rounded-xl p-4 flex items-center justify-between ${
                detailRow.rating >= 4 ? "bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-100"
                : detailRow.rating >= 3 ? "bg-gradient-to-r from-blue-50 to-cyan-50 border border-blue-100"
                : "bg-gradient-to-r from-red-50 to-rose-50 border border-red-100"
              }`}>
                <div>
                  <StarDisplay rating={detailRow.rating} />
                  <p className={`text-xs font-semibold mt-1 ${
                    detailRow.rating >= 4 ? "text-amber-700" : detailRow.rating >= 3 ? "text-blue-700" : "text-red-700"
                  }`}>{detailRow.rating >= 4 ? "Positive" : detailRow.rating >= 3 ? "Neutral" : "Critical"}</p>
                </div>
                {detailRow.is_verified_purchase && (
                  <span className="inline-flex items-center gap-1 text-green-700 bg-green-100 border border-green-200 text-xs font-semibold px-2 py-1 rounded-full">
                    <ShieldCheck size={12} /> Verified Purchase
                  </span>
                )}
              </div>
              {(detailRow.title || detailRow.body) && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  {detailRow.title && <p className="font-semibold text-slate-800 mb-1">{detailRow.title}</p>}
                  {detailRow.body && <p className="text-slate-600 text-xs leading-relaxed">{detailRow.body}</p>}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { label: "Product", value: <span className="font-medium">{detailRow.product_name}</span> },
                  { label: "Brand", value: detailRow.brand_name ?? "—" },
                  { label: "Category", value: <span className="text-muted-foreground text-[11px]">{detailRow.product_category_path_string ?? "—"}</span> },
                  { label: "Price", value: detailRow.product_discount_price
                    ? <><span className="font-semibold text-emerald-600">{formatMNT(detailRow.product_discount_price)}</span> <span className="line-through text-muted-foreground">{formatMNT(detailRow.product_base_price)}</span></>
                    : <span className="font-semibold text-blue-700">{formatMNT(detailRow.product_base_price)}</span> },
                  { label: "Customer", value: [detailRow.customer_name, detailRow.customer_surname].filter(Boolean).join(" ") || "—" },
                  { label: "Review Date", value: fmtDate(detailRow.created_at) },
                  { label: "Order Date", value: fmtDate(detailRow.order_date) },
                  { label: "Qty Ordered", value: detailRow.order_quantity ?? "—" },
                  { label: "Payment", value: <span className="capitalize">{detailRow.payment_method_type ?? "—"}</span> },
                  { label: "Order Total", value: <span className="font-semibold text-teal-700">{formatMNT(detailRow.order_total)}</span> },
                ].map(({ label, value }) => (
                  <div key={label} className="rounded-lg bg-slate-50 border border-slate-100 p-2">
                    <p className="text-muted-foreground text-[10px] uppercase tracking-wide mb-0.5">{label}</p>
                    <div>{value}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" size="sm">Close</Button>
            </DialogClose>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => { setDeleteTarget(detailRow); setDetailRow(null) }}
              className="bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 border-0"
            >
              Delete Review
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirm Dialog ──────────────────────────────────────────── */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center shadow-sm">
                <Trash2 size={14} className="text-white" />
              </div>
              <DialogTitle className="text-red-900">Delete Review?</DialogTitle>
            </div>
          </DialogHeader>
          <div className="rounded-xl bg-red-50 border border-red-100 p-3 text-sm text-red-700">
            Permanently delete the review for <span className="font-semibold">{deleteTarget?.product_name}</span>.
            <span className="block text-xs text-red-500 mt-1">This action cannot be undone.</span>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" size="sm" disabled={isDeleting}>Cancel</Button>
            </DialogClose>
            <Button
              size="sm"
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white border-0"
            >
              {isDeleting ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
