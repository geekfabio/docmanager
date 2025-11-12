
'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { FileText, Loader2 } from 'lucide-react'
import { useSupabase } from '@/lib/supabase/provider'
import toast from 'react-hot-toast'

const formSchema = z.object({
  email: z.string().email({ message: 'Por favor, insira um email válido.' }),
  password: z.string().min(1, { message: 'A palavra-passe é obrigatória.' }),
})

export default function LoginPage() {
  const { supabase, session, isLoading } = useSupabase()

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })

  // Middleware now handles redirecting logged-in users.
  // This client-side redirect is no longer needed.

  async function onSubmit(values: z.infer<typeof formSchema>) {
    const loadingToast = toast.loading('A entrar...')

    const { error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    })

    if (error) {
      toast.error(`Erro de Login: ${error.message}`, {
        id: loadingToast,
      })
      console.error('Login Error:', error)
    } else {
      toast.success('Login bem-sucedido. A redirecionar...', {
        id: loadingToast,
      })
      // The onAuthStateChange listener in SupabaseProvider will trigger a
      // router.refresh(), which will re-run the middleware and handle the redirect.
    }
  }

  // The middleware handles redirection, so if we are here and still loading or have a session,
  // it's a transitional state. We show a loader to prevent a flash of the login page.
  if (isLoading || session) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background">
      <div className="flex items-center gap-2 mb-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
          <FileText className="h-6 w-6 text-primary-foreground" />
        </div>
        <div className="text-2xl font-semibold tracking-tight">
          <span className="text-primary">Doc</span>
          <span>Manager</span>
        </div>
      </div>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Login</CardTitle>
          <CardDescription>
            Insira o seu email para aceder à sua conta.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input placeholder="admin@docmanager.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Palavra-passe</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder="admin123"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                className="w-full"
                disabled={form.formState.isSubmitting}
              >
                {form.formState.isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    A entrar...
                  </>
                ) : (
                  'Entrar'
                )}
              </Button>
            </form>
          </Form>
          <div className="mt-4 text-center text-sm">
            <Link href="/forgot-password" passHref>
              <span className="underline cursor-pointer">
                Esqueceu-se da palavra-passe?
              </span>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

    