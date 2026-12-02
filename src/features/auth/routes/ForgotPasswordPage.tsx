// Arquivo: src/features/auth/routes/ForgotPasswordPage.tsx
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2, Mail, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/Button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/Form'
import { Input } from '@/components/ui/Input'
import { AnimatedBackground } from '@/components/ui/AnimatedBackground'
import api from '@/api'

const ForgotPasswordSchema = z.object({
  email: z.string().email({ message: 'Informe um email válido.' }),
})

type ForgotPasswordForm = z.infer<typeof ForgotPasswordSchema>

export function ForgotPasswordPage() {
  const [enviado, setEnviado] = useState(false)
  const [emailEnviado, setEmailEnviado] = useState('')

  const form = useForm<ForgotPasswordForm>({
    resolver: zodResolver(ForgotPasswordSchema),
    defaultValues: { email: '' },
  })

  const { isSubmitting } = form.formState

  async function onSubmit(values: ForgotPasswordForm) {
    try {
      await api.post('/auth/forgot-password', { email: values.email })
      setEmailEnviado(values.email)
      setEnviado(true)
    } catch {
      // A API retorna 200 mesmo se o email não existir (segurança)
      // Então qualquer erro aqui é inesperado
      toast.error('Ocorreu um erro. Tente novamente.')
    }
  }

  return (
    <div className="relative flex min-h-dvh-screen safe-area-top safe-area-bottom items-center justify-center overflow-hidden p-4">
      <AnimatedBackground
        variant="auth"
        showWaves={true}
        showCircles={true}
        showTriangles={true}
        intensity="medium"
      />

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-md"
      >
        {/* Glow externo */}
        <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-[#FF087F]/20 via-[#A3FF12]/10 to-[#FF087F]/20 blur-xl opacity-60" />

        <div className="relative rounded-2xl border border-brandBorder bg-[#080B12]/85 backdrop-blur-xl p-8 shadow-2xl md:p-10">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#FF087F]/50 to-transparent" />

          {/* Voltar para login */}
          <Link
            to="/login"
            className="inline-flex items-center gap-2 text-brandMuted hover:text-brandPink text-xs font-sport uppercase tracking-wider transition-colors mb-6"
          >
            <ArrowLeft size={16} />
            Voltar para login
          </Link>

          {!enviado ? (
            <>
              {/* Header */}
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.2, duration: 0.5 }}
                className="mb-8 text-center"
              >
                <div className="relative mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FF087F]/15 border border-[#FF087F]/30 shadow-[0_0_20px_rgba(255,8,127,0.2)]">
                  <Mail className="h-8 w-8 text-[#FF087F]" />
                </div>
                <h1 className="mb-2 text-3xl font-black font-sport uppercase tracking-wider text-textPrimary">
                  Recuperar Senha
                </h1>
                <p className="text-brandMuted text-xs sm:text-sm font-sans leading-relaxed">
                  Digite o email da sua conta e enviaremos<br />
                  as instruções para redefinir sua senha.
                </p>
              </motion.div>

              {/* Formulário */}
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-textSecondary font-sans font-medium text-xs uppercase tracking-wider">
                          Email
                        </FormLabel>
                        <FormControl>
                          <div className="relative group">
                            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brandMuted group-focus-within:text-brandPink transition-colors">
                              <Mail size={18} />
                            </div>
                            <Input
                              type="email"
                              placeholder="seu@email.com"
                              autoComplete="email"
                              disabled={isSubmitting}
                              className="pl-11 h-12 bg-[#111722]/90 border-brandBorder text-textPrimary placeholder:text-brandMuted
                                focus:border-brandPink focus:bg-[#111722] focus:ring-2 focus:ring-brandPink/25
                                transition-all duration-200 rounded-xl"
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage className="text-xs text-danger" />
                      </FormItem>
                    )}
                  />

                  <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      variant="neonPink"
                      className="w-full h-12"
                    >
                      {isSubmitting ? (
                        <span className="flex items-center justify-center gap-2">
                          <Loader2 className="h-5 w-5 animate-spin" />
                          Enviando...
                        </span>
                      ) : (
                        'Enviar instruções'
                      )}
                    </Button>
                  </motion.div>
                </form>
              </Form>
            </>
          ) : (
            // Estado de sucesso
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className="text-center py-4"
            >
              <motion.div
                className="relative mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-success/15 border border-success/30 shadow-[0_0_20px_rgba(34,197,94,0.2)]"
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                <CheckCircle2 className="h-10 w-10 text-success" />
              </motion.div>

              <h2 className="mb-3 text-2xl font-black font-sport uppercase tracking-wider text-textPrimary">
                Email enviado!
              </h2>

              <p className="text-brandMuted text-xs sm:text-sm font-sans leading-relaxed mb-2">
                Se o email <strong className="text-textPrimary">{emailEnviado}</strong> estiver
                cadastrado, você receberá as instruções em breve.
              </p>
              <p className="text-brandMuted text-xs font-sans mb-8">
                Verifique também a caixa de spam.
              </p>

              <Link to="/login">
                <Button
                  variant="outline"
                  className="w-full h-12"
                >
                  Voltar para login
                </Button>
              </Link>
            </motion.div>
          )}

          <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#FF087F]/30 to-transparent" />
        </div>
      </motion.div>
    </div>
  )
}