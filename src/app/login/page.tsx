import { login } from './actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface LoginProps {
  searchParams: Promise<{ error?: string }>
}

export default async function LoginPage({ searchParams }: LoginProps) {
  const { error } = await searchParams

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-6">
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 shadow-md space-y-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Admin Portal</h1>
          <p className="text-sm text-muted-foreground">Sign in to manage your storefront inventory.</p>
        </div>

        <form action={login} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Email Address</label>
            <Input name="email" type="email" placeholder="admin@store.com" required />
          </div>
          
          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Password</label>
            <Input name="password" type="password" placeholder="••••••••" required />
          </div>

          {error && (
            <div className="p-3 text-xs font-medium rounded-lg bg-destructive/10 text-destructive">
              {error}
            </div>
          )}

          <Button type="submit" className="w-full">
            Log In
          </Button>
        </form>
      </div>
    </div>
  )
}