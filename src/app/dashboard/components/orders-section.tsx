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
import { Badge } from "@/components/ui/badge"
import { createOrder, updateOrder, deleteOrder } from "../actions"

export function OrdersSection() {
  const [editingId, setEditingId] = useState<string | null>(null)

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Orders</CardTitle>
        <Dialog>
          <DialogTrigger asChild>
            <Button size="sm">+ New Order</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Order</DialogTitle>
            </DialogHeader>
            <form action={createOrder} className="space-y-3">
              <Input name="customer_id" placeholder="Customer ID" required />
              <Input name="status" placeholder="Status (pending, confirmed, shipped, delivered)" required />
              <Input name="total" type="number" step="0.01" placeholder="Order total" required />
              <Input name="shipping_address" placeholder="Shipping address" />
              <Input name="notes" placeholder="Notes" />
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
              <TableHead>Order ID</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Total</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                No orders loaded yet.
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

export function OrderEditDialog({
  order,
  open,
  onOpenChange,
}: {
  order: { id: string; customer_id: string; status: string; total: number; shipping_address?: string; notes?: string }
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Order</DialogTitle>
        </DialogHeader>
        <form action={updateOrder} className="space-y-3">
          <input type="hidden" name="id" value={order.id} />
          <Input name="customer_id" defaultValue={order.customer_id} placeholder="Customer ID" required />
          <Input name="status" defaultValue={order.status} placeholder="Status" required />
          <Input name="total" type="number" step="0.01" defaultValue={order.total} required />
          <Input name="shipping_address" defaultValue={order.shipping_address ?? ""} placeholder="Shipping address" />
          <Input name="notes" defaultValue={order.notes ?? ""} placeholder="Notes" />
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

export function OrderDeleteForm({ id }: { id: string }) {
  return (
    <form action={deleteOrder} className="inline">
      <input type="hidden" name="id" value={id} />
      <Button variant="destructive" size="sm" type="submit">
        Delete
      </Button>
    </form>
  )
}
