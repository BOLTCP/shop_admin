"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Check, X, Activity, AlertTriangle, ScrollText, Star, MessageSquare, Package, ShoppingCart, Store } from "lucide-react"

// ─── Audit Log ────────────────────────────────────────────────────────────────
type AuditAction = "CREATE" | "UPDATE" | "DELETE" | "SUSPEND" | "APPROVE" | "REJECT" | "LOGIN"

interface AuditEntry {
  id: string
  action: AuditAction
  entity_type: string
  entity_name: string
  admin: string
  timestamp: string
  meta?: string
}

const ACTION_STYLE: Record<AuditAction, string> = {
  CREATE: "bg-emerald-500/10 text-emerald-700 border-emerald-200",
  UPDATE: "bg-blue-500/10 text-blue-700 border-blue-200",
  DELETE: "bg-red-500/10 text-red-700 border-red-200",
  SUSPEND: "bg-orange-500/10 text-orange-700 border-orange-200",
  APPROVE: "bg-teal-500/10 text-teal-700 border-teal-200",
  REJECT: "bg-red-500/10 text-red-700 border-red-200",
  LOGIN: "bg-slate-500/10 text-slate-600 border-slate-200",
}

const MOCK_AUDIT: AuditEntry[] = [
  { id: "al-1", action: "SUSPEND", entity_type: "Storefront", entity_name: "Fashion Forward", admin: "Ariunbold B.", timestamp: "2025-05-22 10:44", meta: "Reason: payment dispute" },
  { id: "al-2", action: "APPROVE", entity_type: "Brand Claim", entity_name: "LG (Home & Living)", admin: "Ariunbold B.", timestamp: "2025-05-22 10:30" },
  { id: "al-3", action: "CREATE", entity_type: "Storefront", entity_name: "Gadget World", admin: "Soyol-Erdene D.", timestamp: "2025-05-21 15:12" },
  { id: "al-4", action: "UPDATE", entity_type: "Spec Schema", entity_name: "Smartphones", admin: "Soyol-Erdene D.", timestamp: "2025-05-21 14:55", meta: "Added field: 5G support" },
  { id: "al-5", action: "DELETE", entity_type: "Category", entity_name: "Old Accessories", admin: "Soyol-Erdene D.", timestamp: "2025-05-21 12:00" },
  { id: "al-6", action: "UPDATE", entity_type: "PIM Flag", entity_name: "Tech Bazaar → can_export_products", admin: "Baasandorj N.", timestamp: "2025-05-20 17:30" },
  { id: "al-7", action: "LOGIN", entity_type: "Admin", entity_name: "Enkhjin T.", admin: "Enkhjin T.", timestamp: "2025-05-20 09:05" },
  { id: "al-8", action: "REJECT", entity_type: "Brand Claim", entity_name: "Apple (Gadget World)", admin: "Ariunbold B.", timestamp: "2025-05-18 16:00", meta: "No authorisation doc" },
]

// ─── Moderation Queue ─────────────────────────────────────────────────────────
interface ReviewMod {
  id: string
  product: string
  storefront: string
  reviewer: string
  rating: number
  body: string
  submitted_at: string
  status: "pending" | "approved" | "rejected"
  flag_reason?: string
}

const MOCK_REVIEWS: ReviewMod[] = [
  { id: "r1", product: "Samsung Galaxy S25", storefront: "Tech Bazaar", reviewer: "Bat-Erdene M.", rating: 1, body: "Эвдэрсэн бараа ирсэн. Огт ажлагдахгүй байна. Худалдаачин хариуцлага мэддэггүй.", submitted_at: "2025-05-22", status: "pending", flag_reason: "Potential spam" },
  { id: "r2", product: "Nike Air Max 97", storefront: "Fashion Forward", reviewer: "Oyuntsetseg D.", rating: 2, body: "Size is completely off. Ordered L got M. Very disappointed.", submitted_at: "2025-05-21", status: "pending" },
  { id: "r3", product: "LG Refrigerator XL", storefront: "Home & Living", reviewer: "Tserenpuntsag B.", rating: 5, body: "Маш сайн бараа. Хүргэлт хурдан байсан.", submitted_at: "2025-05-20", status: "approved" },
  { id: "r4", product: "iPhone 16 Pro", storefront: "Tech Bazaar", reviewer: "Anonymous", rating: 1, body: "[link removed] visit my site for cheap iphones", submitted_at: "2025-05-19", status: "pending", flag_reason: "Spam / external link" },
]

// ─── Storefront Activity ──────────────────────────────────────────────────────
interface ActivityItem {
  id: string
  storefront: string
  event: string
  detail: string
  timestamp: string
  type: "product" | "order" | "user" | "catalog" | "system"
}

const ACTIVITY_ICONS: Record<ActivityItem["type"], React.ElementType> = {
  product: Package, order: ShoppingCart, user: Store, catalog: Activity, system: AlertTriangle,
}

const MOCK_ACTIVITY: ActivityItem[] = [
  { id: "ac-1", storefront: "Tech Bazaar", event: "Product Published", detail: "Samsung Galaxy S25 Ultra — 1 new variant", timestamp: "10 min ago", type: "product" },
  { id: "ac-2", storefront: "Home & Living", event: "Order Received", detail: "#ORD-2041 · ₮ 285,000", timestamp: "23 min ago", type: "order" },
  { id: "ac-3", storefront: "Tech Bazaar", event: "Catalogue Updated", detail: "Added 3 products to Electronics > Smartphones", timestamp: "1h ago", type: "catalog" },
  { id: "ac-4", storefront: "Fashion Forward", event: "Storefront Suspended", detail: "Suspended by admin Ariunbold B.", timestamp: "2h ago", type: "system" },
  { id: "ac-5", storefront: "Tech Bazaar", event: "User Invited", detail: "tsolmon@techbazaar.mn — Editor", timestamp: "3h ago", type: "user" },
  { id: "ac-6", storefront: "Home & Living", event: "Product Published", detail: "LG Washing Machine — New listing", timestamp: "4h ago", type: "product" },
  { id: "ac-7", storefront: "Tech Bazaar", event: "Order Received", detail: "#ORD-2038 · ₮ 1,200,000", timestamp: "5h ago", type: "order" },
  { id: "ac-8", storefront: "Home & Living", event: "Brand Claim Submitted", detail: "LG brand ownership requested", timestamp: "Yesterday", type: "system" },
]

export function PlatformHealthSection() {
  const [audit, setAudit] = useState<AuditEntry[]>(MOCK_AUDIT)
  const [reviews, setReviews] = useState<ReviewMod[]>(MOCK_REVIEWS)
  const [auditFilter, setAuditFilter] = useState<AuditAction | "ALL">("ALL")
  const [auditSearch, setAuditSearch] = useState("")
  const [activityFilter, setActivityFilter] = useState<string>("All Storefronts")

  const filteredAudit = audit.filter(e =>
    (auditFilter === "ALL" || e.action === auditFilter) &&
    (e.entity_name.toLowerCase().includes(auditSearch.toLowerCase()) || e.admin.toLowerCase().includes(auditSearch.toLowerCase()))
  )

  const filteredActivity = MOCK_ACTIVITY.filter(a =>
    activityFilter === "All Storefronts" || a.storefront === activityFilter
  )

  const approveReview = (id: string) => setReviews(prev => prev.map(r => r.id === id ? { ...r, status: "approved" } : r))
  const rejectReview = (id: string) => setReviews(prev => prev.map(r => r.id === id ? { ...r, status: "rejected" } : r))

  const pendingReviews = reviews.filter(r => r.status === "pending").length
  const storefronts = ["All Storefronts", ...Array.from(new Set(MOCK_ACTIVITY.map(a => a.storefront)))]

  return (
    <div className="space-y-4">
      <Tabs defaultValue="audit">
        <TabsList>
          <TabsTrigger value="audit" className="flex items-center gap-1.5">
            <ScrollText className="h-3.5 w-3.5" /> Audit Log
          </TabsTrigger>
          <TabsTrigger value="moderation" className="flex items-center gap-1.5">
            <MessageSquare className="h-3.5 w-3.5" /> Moderation Queue
            {pendingReviews > 0 && <Badge className="ml-1 h-4 text-[10px] px-1 bg-amber-500 text-white">{pendingReviews}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="activity" className="flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5" /> Activity Feed
          </TabsTrigger>
        </TabsList>

        {/* Audit Log */}
        <TabsContent value="audit" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base">Audit Log</CardTitle>
                <CardDescription className="mt-0.5">All admin actions across the platform, sorted by most recent.</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Input placeholder="Search…" value={auditSearch} onChange={e => setAuditSearch(e.target.value)} className="w-40 h-8 text-sm" />
                <Select value={auditFilter} onValueChange={v => setAuditFilter(v as AuditAction | "ALL")}>
                  <SelectTrigger className="w-36 h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Actions</SelectItem>
                    {(["CREATE", "UPDATE", "DELETE", "SUSPEND", "APPROVE", "REJECT", "LOGIN"] as AuditAction[]).map(a => (
                      <SelectItem key={a} value={a}>{a}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead>Entity</TableHead>
                    <TableHead>Admin</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAudit.length === 0 && (
                    <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground h-20">No entries match filter.</TableCell></TableRow>
                  )}
                  {filteredAudit.map(entry => (
                    <TableRow key={entry.id}>
                      <TableCell>
                        <Badge className={`text-xs border ${ACTION_STYLE[entry.action]}`} variant="outline">{entry.action}</Badge>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm font-medium">{entry.entity_name}</p>
                          <p className="text-xs text-muted-foreground">{entry.entity_type}</p>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{entry.admin}</TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{entry.timestamp}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{entry.meta ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Moderation Queue */}
        <TabsContent value="moderation" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Review Moderation Queue</CardTitle>
              <CardDescription className="mt-0.5">Product reviews pending approval or flagged for content violations.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {reviews.map(review => (
                  <div key={review.id} className={`rounded-lg border p-4 space-y-2 ${review.status === "pending" ? "bg-background" : review.status === "approved" ? "bg-emerald-50/50 border-emerald-200 opacity-70" : "bg-red-50/50 border-red-200 opacity-70"}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium">{review.product}</span>
                          <Badge variant="outline" className="text-xs">{review.storefront}</Badge>
                          {review.flag_reason && (
                            <Badge className="text-xs bg-orange-500/10 text-orange-700 border-orange-200" variant="outline">
                              <AlertTriangle className="h-3 w-3 mr-1" />{review.flag_reason}
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <div className="flex">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star key={i} className={`h-3 w-3 ${i < review.rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"}`} />
                            ))}
                          </div>
                          <span className="text-xs text-muted-foreground">by {review.reviewer} · {review.submitted_at}</span>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1.5 line-clamp-2">{review.body}</p>
                      </div>
                      <div className="shrink-0">
                        {review.status === "pending" ? (
                          <div className="flex flex-col gap-1.5">
                            <Button size="sm" className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700" onClick={() => approveReview(review.id)}>
                              <Check className="h-3 w-3 mr-1" /> Approve
                            </Button>
                            <Button variant="outline" size="sm" className="h-7 text-xs text-red-600 border-red-200 hover:bg-red-50" onClick={() => rejectReview(review.id)}>
                              <X className="h-3 w-3 mr-1" /> Reject
                            </Button>
                          </div>
                        ) : (
                          <Badge className={review.status === "approved" ? "text-xs bg-emerald-500/10 text-emerald-700 border-emerald-200" : "text-xs bg-red-500/10 text-red-700 border-red-200"} variant="outline">
                            {review.status === "approved" ? "Approved" : "Rejected"}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Activity Feed */}
        <TabsContent value="activity" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base">Storefront Activity Feed</CardTitle>
                <CardDescription className="mt-0.5">Real-time activity from all tenant storefronts.</CardDescription>
              </div>
              <Select value={activityFilter} onValueChange={setActivityFilter}>
                <SelectTrigger className="w-44 h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>{storefronts.map(sf => <SelectItem key={sf} value={sf}>{sf}</SelectItem>)}</SelectContent>
              </Select>
            </CardHeader>
            <CardContent>
              <div className="relative">
                <div className="absolute left-4 top-2 bottom-2 w-px bg-border" />
                <div className="space-y-1">
                  {filteredActivity.map(item => {
                    const Icon = ACTIVITY_ICONS[item.type]
                    return (
                      <div key={item.id} className="flex items-start gap-3 pl-9 relative py-2">
                        <div className="absolute left-2 top-3 h-5 w-5 rounded-full bg-background border-2 border-border flex items-center justify-center">
                          <Icon className="h-2.5 w-2.5 text-muted-foreground" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium">{item.event}</span>
                            <Badge variant="outline" className="text-[10px] px-1.5 h-4">{item.storefront}</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">{item.detail}</p>
                        </div>
                        <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">{item.timestamp}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
