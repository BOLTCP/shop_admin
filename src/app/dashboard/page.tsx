"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { signOut } from "@/app/auth/signout/route"
import { ProductsSection } from "./components/products-section"
import { OrdersSection } from "./components/orders-section"
import { OrderItemsSection } from "./components/order-items-section"
import { CategoriesSection } from "./components/categories-section"
import { BrandsSection } from "./components/brands-section"
import { CatalogueTreeSection } from "./components/catalogue-tree-section"

const tabs = [
  { key: "categories", label: "Categories" },
  { key: "brands", label: "Brands" },
  { key: "catalogue", label: "Catalogue Tree" },
  { key: "products", label: "Products" },
  { key: "orders", label: "Orders" },
  { key: "order-items", label: "Order Items" },
] as const

type TabKey = (typeof tabs)[number]["key"]

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<TabKey>("categories")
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

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="w-56 shrink-0 border-r bg-muted/30 p-4 flex flex-col gap-2">
        <h2 className="text-lg font-bold tracking-tight mb-4">Admin Panel</h2>
        <nav className="flex flex-col gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`rounded-md px-3 py-2 text-left text-sm font-medium transition-colors ${
                activeTab === tab.key
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-muted"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
        <div className="mt-auto pt-4 border-t">
          <form action={signOut}>
            <Button variant="outline" size="sm" className="w-full" type="submit">
              Sign Out
            </Button>
          </form>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 h-screen overflow-auto">
        {activeTab === "categories" && <CategoriesSection />}
        {activeTab === "brands" && <BrandsSection />}
        {activeTab === "catalogue" && <CatalogueTreeSection onSelectCategory={handleCategorySelect} />}
        {activeTab === "products" && <ProductsSection selectedCategory={selectedCategory || undefined} onCategoryChange={setSelectedCategory} />}
        {activeTab === "orders" && <OrdersSection onSelectOrder={handleOrderSelect} />}
        {activeTab === "order-items" && <OrderItemsSection selectedOrder={selectedOrder || undefined} />}
      </main>
    </div>
  )
}
