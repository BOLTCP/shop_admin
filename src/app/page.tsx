import { createClient } from '@/utils/supabase/server' // ◄ Import your cookie-based client utility
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { signOut } from "@/app/auth/signout/route"

export default async function Home() {
  console.log('--- Home page loading with Cookie Auth & RLS ---');

  const supabase = await createClient()

  await supabase.auth.signInWithPassword({
    email: 'company@gmail.com',
    password: 'sysadmin',
  })

  const { data: profiles, error } = await supabase
    .from('profiles')
    .select('*')
    .limit(10)

  if (error) {
    console.error('Database Error:', error.message)
    return (
      <div className="p-8 text-destructive">
        Error loading profiles: {error.message}
        <p className="text-sm text-muted-foreground mt-2">
          Make sure you are logged in with an account that has the 'admin' role.
        </p>
      </div>
    )
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">RLS-Protected Admin Dashboard</h1>
      
      <div className="border rounded-lg p-4 bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User ID</TableHead>
              <TableHead>Full Name</TableHead>
              <TableHead>App Theme</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
              {profiles && profiles.length > 0 ? (
                profiles.map((profile) => (
                <TableRow key={profile.uuid}>
                  <TableCell className="font-mono text-xs">{profile.uuid}</TableCell>
                  <TableCell>{profile.name || 'N/A'}</TableCell>
                  <TableCell className="capitalize">{profile.app_theme || 'light'}</TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={3} className="h-24 text-center text-muted-foreground">
                  No user profiles returned (Check RLS Policies or User Session)
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <form action={signOut} method="post">
          <Button type="submit">Sign Out</Button>
        </form>
      </div>
    </div>
  )
}