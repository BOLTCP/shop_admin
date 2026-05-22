"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Shield, UserCog, Users, Plus, Pencil, Trash2, Crown, Headphones, BookOpen, Key } from "lucide-react"

// ─── Admin Roles ──────────────────────────────────────────────────────────────
type AdminRole = "superadmin" | "support" | "catalogue_manager" | "pim_permissions_manager"

interface AdminUser {
  id: string
  name: string
  email: string
  role: AdminRole
  last_active: string
  status: "active" | "inactive"
}

const ROLE_META: Record<AdminRole, { label: string; color: string; Icon: React.ElementType; desc: string }> = {
  superadmin: { label: "Super Admin", color: "bg-purple-500/10 text-purple-700 border-purple-200", Icon: Crown, desc: "Full platform access — create admins, manage tenants, billing" },
  support: { label: "Support", color: "bg-blue-500/10 text-blue-700 border-blue-200", Icon: Headphones, desc: "Read-only access to orders, reviews, tenant activity" },
  catalogue_manager: { label: "Catalogue Manager", color: "bg-emerald-500/10 text-emerald-700 border-emerald-200", Icon: BookOpen, desc: "Manage global categories, brands, spec schemas" },
  pim_permissions_manager: { label: "PIM Permissions", color: "bg-amber-500/10 text-amber-700 border-amber-200", Icon: Key, desc: "Manage storefront feature flags and PIM user access" },
}

const MOCK_ADMINS: AdminUser[] = [
  { id: "a1", name: "Ariunbold B.", email: "ariunbold@platform.mn", role: "superadmin", last_active: "2025-05-22", status: "active" },
  { id: "a2", name: "Soyol-Erdene D.", email: "soyol@platform.mn", role: "catalogue_manager", last_active: "2025-05-21", status: "active" },
  { id: "a3", name: "Enkhjin T.", email: "enkhjin@platform.mn", role: "support", last_active: "2025-05-20", status: "active" },
  { id: "a4", name: "Baasandorj N.", email: "baas@platform.mn", role: "pim_permissions_manager", last_active: "2025-05-18", status: "active" },
  { id: "a5", name: "Narantsetseg U.", email: "naran@platform.mn", role: "support", last_active: "2025-04-30", status: "inactive" },
]

// ─── Storefront Users ─────────────────────────────────────────────────────────
type PimAccessLevel = "owner" | "editor" | "viewer"

interface StorefrontUser {
  id: string
  name: string
  email: string
  access: PimAccessLevel
  invited_at: string
  status: "active" | "invited"
}

const PIM_ACCESS_META: Record<PimAccessLevel, { label: string; color: string; desc: string }> = {
  owner: { label: "Owner", color: "bg-purple-500/10 text-purple-700 border-purple-200", desc: "Full PIM access + can manage storefront users" },
  editor: { label: "Editor", color: "bg-blue-500/10 text-blue-700 border-blue-200", desc: "Create/edit products, categories, brands within allowed flags" },
  viewer: { label: "Viewer", color: "bg-slate-500/10 text-slate-600 border-slate-200", desc: "Read-only view of PIM data" },
}

const MOCK_SF_USERS: Record<string, StorefrontUser[]> = {
  "Tech Bazaar": [
    { id: "u1", name: "Gantulga M.", email: "gantulga@techbazaar.mn", access: "owner", invited_at: "2024-11-01", status: "active" },
    { id: "u2", name: "Oyunaa B.", email: "oyunaa@techbazaar.mn", access: "editor", invited_at: "2024-12-10", status: "active" },
    { id: "u3", name: "Tsolmon E.", email: "tsolmon@techbazaar.mn", access: "viewer", invited_at: "2025-02-20", status: "invited" },
  ],
  "Home & Living": [
    { id: "u4", name: "Munkh-Erdene G.", email: "munkh@homeliving.mn", access: "owner", invited_at: "2025-01-15", status: "active" },
    { id: "u5", name: "Altantsetseg D.", email: "alt@homeliving.mn", access: "editor", invited_at: "2025-03-01", status: "active" },
  ],
  "Fashion Forward": [
    { id: "u6", name: "Urantsetseg T.", email: "uran@fashionforward.mn", access: "owner", invited_at: "2024-08-20", status: "active" },
  ],
}

const STOREFRONTS = ["Tech Bazaar", "Home & Living", "Fashion Forward"]

export function AccessPermissionsSection() {
  const [admins, setAdmins] = useState<AdminUser[]>(MOCK_ADMINS)
  const [sfUsers, setSfUsers] = useState(MOCK_SF_USERS)
  const [selectedSf, setSelectedSf] = useState(STOREFRONTS[0])
  const [createAdminOpen, setCreateAdminOpen] = useState(false)
  const [inviteUserOpen, setInviteUserOpen] = useState(false)
  const [editingAdmin, setEditingAdmin] = useState<AdminUser | null>(null)

  const [newAdminName, setNewAdminName] = useState("")
  const [newAdminEmail, setNewAdminEmail] = useState("")
  const [newAdminRole, setNewAdminRole] = useState<AdminRole>("support")
  const [newUserEmail, setNewUserEmail] = useState("")
  const [newUserAccess, setNewUserAccess] = useState<PimAccessLevel>("editor")

  const handleCreateAdmin = () => {
    if (!newAdminName || !newAdminEmail) return
    setAdmins(prev => [...prev, { id: `a-${Date.now()}`, name: newAdminName, email: newAdminEmail, role: newAdminRole, last_active: "—", status: "active" }])
    setCreateAdminOpen(false); setNewAdminName(""); setNewAdminEmail("")
  }

  const handleDeleteAdmin = (id: string) => {
    if (!confirm("Remove this admin?")) return
    setAdmins(prev => prev.filter(a => a.id !== id))
  }

  const handleInviteUser = () => {
    if (!newUserEmail) return
    const newUser: StorefrontUser = { id: `u-${Date.now()}`, name: newUserEmail.split("@")[0], email: newUserEmail, access: newUserAccess, invited_at: new Date().toISOString().slice(0, 10), status: "invited" }
    setSfUsers(prev => ({ ...prev, [selectedSf]: [...(prev[selectedSf] ?? []), newUser] }))
    setInviteUserOpen(false); setNewUserEmail("")
  }

  const changeUserAccess = (sf: string, userId: string, access: PimAccessLevel) => {
    setSfUsers(prev => ({ ...prev, [sf]: prev[sf].map(u => u.id === userId ? { ...u, access } : u) }))
  }

  const removeUser = (sf: string, userId: string) => {
    setSfUsers(prev => ({ ...prev, [sf]: prev[sf].filter(u => u.id !== userId) }))
  }

  return (
    <div className="space-y-4">
      <Tabs defaultValue="admin-roles">
        <TabsList>
          <TabsTrigger value="admin-roles" className="flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5" /> Admin Roles
          </TabsTrigger>
          <TabsTrigger value="sf-users" className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5" /> Storefront Users
          </TabsTrigger>
        </TabsList>

        {/* Admin Roles Tab */}
        <TabsContent value="admin-roles" className="mt-4 space-y-4">
          <div className="grid grid-cols-4 gap-3">
            {(Object.entries(ROLE_META) as [AdminRole, typeof ROLE_META[AdminRole]][]).map(([role, meta]) => {
              const count = admins.filter(a => a.role === role).length
              const { Icon } = meta
              return (
                <Card key={role}>
                  <CardContent className="pt-3 pb-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      <span className="text-xs font-medium">{meta.label}</span>
                    </div>
                    <p className="text-2xl font-bold">{count}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">{meta.desc}</p>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base">Platform Admins</CardTitle>
                <CardDescription className="mt-0.5">Manage admin accounts and their access levels.</CardDescription>
              </div>
              <Button size="sm" onClick={() => setCreateAdminOpen(true)}>
                <Plus className="h-4 w-4 mr-1" /> Add Admin
              </Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Admin</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Last Active</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {admins.map(admin => {
                    const meta = ROLE_META[admin.role]
                    const { Icon } = meta
                    return (
                      <TableRow key={admin.id}>
                        <TableCell>
                          <div>
                            <p className="text-sm font-medium">{admin.name}</p>
                            <p className="text-xs text-muted-foreground">{admin.email}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                            <Badge className={`text-xs border ${meta.color}`} variant="outline">{meta.label}</Badge>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{admin.last_active}</TableCell>
                        <TableCell>
                          <Badge className={admin.status === "active" ? "text-xs bg-emerald-500/10 text-emerald-700 border-emerald-200" : "text-xs bg-slate-500/10 text-slate-600 border-slate-200"} variant="outline">
                            {admin.status === "active" ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditingAdmin(admin)} disabled={admin.role === "superadmin"}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDeleteAdmin(admin.id)} disabled={admin.role === "superadmin"}>
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Storefront Users Tab */}
        <TabsContent value="sf-users" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base">Storefront PIM Users</CardTitle>
                <CardDescription className="mt-0.5">Manage who inside a tenant can access their PIM portal.</CardDescription>
              </div>
              <div className="flex items-center gap-3">
                <Select value={selectedSf} onValueChange={setSelectedSf}>
                  <SelectTrigger className="w-44 h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>{STOREFRONTS.map(sf => <SelectItem key={sf} value={sf}>{sf}</SelectItem>)}</SelectContent>
                </Select>
                <Button size="sm" onClick={() => setInviteUserOpen(true)}>
                  <Plus className="h-4 w-4 mr-1" /> Invite User
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>PIM Access</TableHead>
                    <TableHead>Invited</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(sfUsers[selectedSf] ?? []).map(user => (
                    <TableRow key={user.id}>
                      <TableCell>
                        <div>
                          <p className="text-sm font-medium">{user.name}</p>
                          <p className="text-xs text-muted-foreground">{user.email}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Select value={user.access} onValueChange={(v) => changeUserAccess(selectedSf, user.id, v as PimAccessLevel)} disabled={user.access === "owner"}>
                          <SelectTrigger className="w-28 h-7 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="owner">Owner</SelectItem>
                            <SelectItem value="editor">Editor</SelectItem>
                            <SelectItem value="viewer">Viewer</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{user.invited_at}</TableCell>
                      <TableCell>
                        <Badge className={user.status === "active" ? "text-xs bg-emerald-500/10 text-emerald-700 border-emerald-200" : "text-xs bg-amber-500/10 text-amber-700 border-amber-200"} variant="outline">
                          {user.status === "active" ? "Active" : "Invited"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeUser(selectedSf, user.id)} disabled={user.access === "owner"}>
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create Admin Dialog */}
      <Dialog open={createAdminOpen} onOpenChange={setCreateAdminOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Platform Admin</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label className="text-xs text-muted-foreground">Full Name *</Label><Input placeholder="Name" value={newAdminName} onChange={e => setNewAdminName(e.target.value)} /></div>
            <div className="space-y-1"><Label className="text-xs text-muted-foreground">Email *</Label><Input placeholder="admin@platform.mn" value={newAdminEmail} onChange={e => setNewAdminEmail(e.target.value)} /></div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Role</Label>
              <Select value={newAdminRole} onValueChange={v => setNewAdminRole(v as AdminRole)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.entries(ROLE_META) as [AdminRole, typeof ROLE_META[AdminRole]][]).filter(([r]) => r !== "superadmin").map(([r, m]) => (
                    <SelectItem key={r} value={r}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">{ROLE_META[newAdminRole].desc}</p>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
            <Button onClick={handleCreateAdmin} disabled={!newAdminName || !newAdminEmail}>Create Admin</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Invite Storefront User Dialog */}
      <Dialog open={inviteUserOpen} onOpenChange={setInviteUserOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Invite PIM User — {selectedSf}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label className="text-xs text-muted-foreground">Email *</Label><Input placeholder="user@store.mn" value={newUserEmail} onChange={e => setNewUserEmail(e.target.value)} /></div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Access Level</Label>
              <Select value={newUserAccess} onValueChange={v => setNewUserAccess(v as PimAccessLevel)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="editor">Editor</SelectItem>
                  <SelectItem value="viewer">Viewer</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">{PIM_ACCESS_META[newUserAccess].desc}</p>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
            <Button onClick={handleInviteUser} disabled={!newUserEmail}>Send Invite</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
