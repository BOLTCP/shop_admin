"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose,
} from "@/components/ui/dialog"
import { createOrderItem, updateOrderItem, deleteOrderItem } from "../actions"

export function OrderItemsSection() {
  const [editingId, setEditingId] = useState<string | null>(null)

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Order Items</CardTitle>
        <Dialog>
          <DialogTrigger asChild>
            <Button size="sm">+ Add Item</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Order Item</DialogTitle>
            </DialogHeader>
            <form action={createOrderItem} className="space-y-3">
              <Input name="order_id" placeholder="Order ID" required />
              <Input name="product_id" placeholder="Product ID" required />
              <Input name="quantity" type="number" placeholder="Quantity" required />
              <Input name="unit_price" type="number" step="0.01" placeholder="Unit price" required />
              <Input name="discount" type="number" step="0.01" placeholder="Discount" />
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <Button type="submit">Create</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Unit Price</TableHead>
              <TableHead>Subtotal</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                No order items loaded yet.
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

export function OrderItemEditDialog({
  item,
  open,
  onOpenChange,
}: {
  item: { id: string; order_id: string; product_id: string; quantity: number; unit_price: number; discount?: number }
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Order Item</DialogTitle>
        </DialogHeader>
        <form action={updateOrderItem} className="space-y-3">
          <input type="hidden" name="id" value={item.id} />
          <Input name="order_id" defaultValue={item.order_id} placeholder="Order ID" required />
          <Input name="product_id" defaultValue={item.product_id} placeholder="Product ID" required />
          <Input name="quantity" type="number" defaultValue={item.quantity} required />
          <Input name="unit_price" type="number" step="0.01" defaultValue={item.unit_price} required />
          <Input name="discount" type="number" step="0.01" defaultValue={item.discount ?? 0} />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function OrderItemDeleteForm({ id }: { id: string }) {
  return (
    <form action={deleteOrderItem} className="inline">
      <input type="hidden" name="id" value={id} />
      <Button variant="destructive" size="sm" type="submit">
        Delete
      </Button>
    </form>
  )
}
