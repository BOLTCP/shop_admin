"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { signOut } from "@/app/auth/signout/route"
import { ProductsSection } from "./components/products-section"
import { OrdersSection } from "./components/orders-section"
import { OrderItemsSection } from "./components/order-items-section"
import { CategoriesSection } from "./components/categories-section"
import { BrandsSection } from "./components/brands-section"
import { CatalogueTreeSection } from "./components/catalogue-tree-section"
import { ProductReviewsSection } from "./components/product-reviews-section"
import { StorefrontsSection } from "./components/pim/storefronts-section"
import { PimGovernanceSection } from "./components/pim/pim-governance-section"
import { AccessPermissionsSection } from "./components/pim/access-permissions-section"
import { PlatformHealthSection } from "./components/pim/platform-health-section"
import { DashboardSection } from "./components/dashboard-section"
import { DeliverySection } from "./components/delivery-section"
import {
  Tag, Layers, GitBranch, Package, ShoppingCart, ListOrdered, Star,
  Store, BookOpen, Shield, Activity, ChevronDown, ChevronRight,
  LayoutDashboard, Truck,
} from "lucide-react"

const NATIVE_TABS = [
  { key: "dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { key: "categories", label: "Categories", Icon: Tag },
  { key: "brands", label: "Brands", Icon: Layers },
  { key: "catalogue", label: "Catalogue Tree", Icon: GitBranch },
  { key: "products", label: "Products", Icon: Package },
  { key: "orders", label: "Orders", Icon: ShoppingCart },
  { key: "order-items", label: "Order Items", Icon: ListOrdered },
  { key: "reviews", label: "Product Reviews", Icon: Star },
  { key: "delivery", label: "Central Delivery", Icon: Truck },
] as const

const PIM_TABS = [
  { key: "pim-storefronts", label: "Storefronts", Icon: Store },
  { key: "pim-governance", label: "PIM Governance", Icon: BookOpen },
  { key: "pim-access", label: "Access & Permissions", Icon: Shield },
  { key: "pim-health", label: "Platform Health", Icon: Activity },
] as const

type NativeTabKey = (typeof NATIVE_TABS)[number]["key"]
type PimTabKey = (typeof PIM_TABS)[number]["key"]
type ActiveTab = NativeTabKey | PimTabKey

const SECTION_TITLES: Record<ActiveTab, string> = {
  dashboard: "Platform Dashboard", delivery: "Central Delivery",
  categories: "Categories", brands: "Brands", catalogue: "Catalogue Tree",
  products: "Products", orders: "Orders", "order-items": "Order Items", reviews: "Product Reviews",
  "pim-storefronts": "Storefronts", "pim-governance": "PIM Governance",
  "pim-access": "Access & Permissions", "pim-health": "Platform Health",
}

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard")
  const [nativeOpen, setNativeOpen] = useState(true)
  const [pimOpen, setPimOpen] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [selectedOrder, setSelectedOrder] = useState<string | null>(null)

  const handleCategorySelect = (category: string) => {
    setSelectedCategory(category)
    setActiveTab("products")
  }

  const handleOrderSelect = (orderUuid: string) => {
    setSelectedOrder(orderUuid)
    setActiveTab("order-items")
  }

  const isPimActive = (PIM_TABS as readonly { key: string }[]).some(t => t.key === activeTab)

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 flex flex-col" style={{background: "linear-gradient(160deg, #1e1b4b 0%, #1e1440 50%, #0f172a 100%)"}}>
        <div className="p-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center shadow-lg">
              <Activity className="h-4 w-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-white">Admin Panel</h2>
              <p className="text-[10px] text-indigo-300/70 mt-0">Platform Management</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {/* System Native Section */}
          <button
            onClick={() => setNativeOpen(v => !v)}
            className="w-full flex items-center justify-between px-2 py-1.5 rounded-md text-[10px] font-semibold text-indigo-400/70 uppercase tracking-widest hover:text-indigo-200 transition-colors"
          >
            <span>System Native</span>
            {nativeOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </button>

          {nativeOpen && (
            <div className="space-y-0.5 mb-2">
              {NATIVE_TABS.map(({ key, label, Icon }) => (
                <button
                  key={key}
                  onClick={() => setActiveTab(key)}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-all ${
                    activeTab === key
                      ? "bg-indigo-600 text-white font-medium shadow-md shadow-indigo-900/50"
                      : "text-indigo-200/60 hover:bg-white/8 hover:text-indigo-100"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {label}
                </button>
              ))}
            </div>
          )}

          <div className="h-px bg-white/8 my-2" />

          {/* Multi-tenant PIM Section */}
          <button
            onClick={() => setPimOpen(v => !v)}
            className="w-full flex items-center justify-between px-2 py-1.5 rounded-md text-[10px] font-semibold text-indigo-400/70 uppercase tracking-widest hover:text-indigo-200 transition-colors"
          >
            <div className="flex items-center gap-2">
              <span>Multi-tenant PIM</span>
              <Badge className="text-[9px] h-4 px-1.5 bg-violet-500 text-white border-0 font-semibold">NEW</Badge>
            </div>
            {pimOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </button>

          {pimOpen && (
            <div className="space-y-0.5">
              {PIM_TABS.map(({ key, label, Icon }) => (
                <button
                  key={key}
                  onClick={() => setActiveTab(key)}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-all ${
                    activeTab === key
                      ? "bg-violet-600 text-white font-medium shadow-md shadow-violet-900/50"
                      : "text-indigo-200/60 hover:bg-white/8 hover:text-indigo-100"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {label}
                </button>
              ))}
            </div>
          )}
        </nav>

        <div className="p-3 border-t border-white/10">
          <form action={signOut}>
            <Button variant="outline" size="sm" className="w-full border-white/20 text-indigo-200 hover:bg-white/10 hover:text-white bg-transparent" type="submit">
              Sign Out
            </Button>
          </form>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 h-screen overflow-auto">
        {/* Header bar */}
        <div className="sticky top-0 z-10 border-b bg-white/95 backdrop-blur px-6 py-3 flex items-center gap-3 shadow-sm">
          <div className="h-5 w-1 rounded-full bg-gradient-to-b from-indigo-500 to-violet-500" />
          <h1 className="text-base font-semibold text-slate-800">{SECTION_TITLES[activeTab]}</h1>
          {isPimActive && (
            <Badge className="text-[10px] h-5 px-2 bg-violet-100 text-violet-700 border-violet-200 font-medium" variant="outline">
              Multi-tenant PIM
            </Badge>
          )}
        </div>

        <div className="p-6">
          {activeTab === "dashboard" && <DashboardSection />}
          {activeTab === "delivery" && <DeliverySection />}
          {activeTab === "categories" && <CategoriesSection />}
          {activeTab === "brands" && <BrandsSection />}
          {activeTab === "catalogue" && <CatalogueTreeSection onSelectCategory={handleCategorySelect} />}
          {activeTab === "products" && <ProductsSection selectedCategory={selectedCategory || undefined} onCategoryChange={setSelectedCategory} />}
          {activeTab === "orders" && <OrdersSection onSelectOrder={handleOrderSelect} />}
          {activeTab === "order-items" && <OrderItemsSection selectedOrder={selectedOrder || undefined} />}
          {activeTab === "reviews" && <ProductReviewsSection />}
          {activeTab === "pim-storefronts" && <StorefrontsSection />}
          {activeTab === "pim-governance" && <PimGovernanceSection />}
          {activeTab === "pim-access" && <AccessPermissionsSection />}
          {activeTab === "pim-health" && <PlatformHealthSection />}
        </div>
      </main>
    </div>
  )
}
