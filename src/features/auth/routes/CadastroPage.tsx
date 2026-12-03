// Arquivo: src/features/auth/routes/CadastroPage.tsx
import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  AtSign,
  Phone,
  ArrowLeft,
} from "lucide-react";

import bgImage from "@/assets/futlendas_bg.webp";
import logoOficial from "@/assets/logo_oficial_transparente.webp";
import { cadastroSchema, type CadastroFormData } from "../schemas/cadastro.schema";
import { useCadastro } from "../api/useCadastro";
import { getApiErrorMessage } from "@/utils/errorHandling";
import { GOOGLE_AUTH_URL } from "@/utils/constants";
import { ehNativo, loginGoogleNativo } from "@/lib/native";

export function CadastroPage() {
  const cadastroMutation = useCadastro();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CadastroFormData>({
    resolver: zodResolver(cadastroSchema),
    defaultValues: {
      nome: "",
      email: "",
      username: "",
      whatsapp: "",
      password: "",
      confirmPassword: "",
    },
    mode: "onBlur",
  });

  const onSubmit = (data: CadastroFormData) => {
    cadastroMutation.mutate(data);
  };

  const handleGoogleCadastro = () => {
    if (ehNativo()) {
      void loginGoogleNativo(`${GOOGLE_AUTH_URL}?app=1`);
    } else {
      const isLocal =
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1";
      const url = isLocal
        ? `${GOOGLE_AUTH_URL}?origin=${encodeURIComponent(window.location.origin)}`
        : GOOGLE_AUTH_URL;
      window.location.href = url;
    }
  };

  return (
    <div className="relative min-h-dvh-screen safe-area-top safe-area-bottom w-full overflow-x-hidden flex flex-col justify-between items-center text-white selection:bg-[#FF087F] selection:text-white px-4 py-6 sm:py-8">
      <div className="pointer-events-none fixed inset-0 -z-20 h-full w-full overflow-hidden select-none transform-gpu">
        <img
          src={bgImage}
          alt="FutLendas Background"
          decoding="async"
          className="h-full w-full object-cover object-center"
        />
      </div>

      <div
        className="pointer-events-none fixed inset-0 -z-10 bg-gradient-to-b from-black/65 via-black/45 to-black/90"
        aria-hidden="true"
      />

      <div className="w-full max-w-[440px] flex justify-start z-10 mb-2">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-[#FF087F] transition-colors py-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar para login
        </Link>
      </div>

      <main className="w-full max-w-[440px] mx-auto my-auto flex flex-col items-center z-10">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="w-full flex flex-col items-center"
        >
          <div className="relative mb-2 flex justify-center">
            <div className="absolute inset-0 bg-[#FF087F]/20 blur-2xl rounded-full scale-125 pointer-events-none" />
            <img
              src={logoOficial}
              alt="Logo Oficial FutLendas"
              className="relative h-20 sm:h-24 w-auto object-contain drop-shadow-[0_0_25px_rgba(255,8,127,0.5)]"
            />
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-wider text-white text-center leading-none">
            CRIAR <span className="text-[#FF087F]">CONTA</span>
          </h1>
          <p className="mt-2 mb-5 text-xs sm:text-sm text-slate-300 text-center">
            Acesse o FutLendas gratuitamente. Você poderá vincular seu jogador depois no Vestiário.
          </p>

          <div className="w-full rounded-2xl sm:rounded-3xl bg-[#090d16]/85 backdrop-blur-xl border border-white/10 p-5 sm:p-7 shadow-[0_0_50px_rgba(0,0,0,0.85)] space-y-4">
            {cadastroMutation.isError && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                role="alert"
                className="flex items-center gap-2.5 rounded-xl border border-red-500/40 bg-red-500/15 p-3 text-xs sm:text-sm text-red-200"
              >
                <AlertCircle className="h-4 w-4 flex-shrink-0 text-red-400" />
                <span>
                  {getApiErrorMessage(
                    cadastroMutation.error,
                    "Não foi possível concluir o cadastro."
                  )}
                </span>
              </motion.div>
            )}

            <button
              type="button"
              onClick={handleGoogleCadastro}
              className="w-full h-11 sm:h-12 rounded-xl bg-white/5 hover:bg-white/10 active:bg-white/15 border border-white/15 hover:border-white/25 text-white font-semibold text-xs sm:text-sm tracking-wide transition-all flex items-center justify-center gap-3 cursor-pointer shadow-md"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" className="flex-shrink-0">
                <path
                  fill="#4285F4"
                  d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.616z"
                />
                <path
                  fill="#34A853"
                  d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
                />
                <path
                  fill="#FBBC05"
                  d="M3.964 10.707c-.18-.54-.282-1.117-.282-1.707s.102-1.167.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z"
                />
                <path
                  fill="#EA4335"
                  d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 7.293C4.672 5.166 6.656 3.58 9 3.58z"
                />
              </svg>
              <span>Continuar com Google</span>
            </button>

            <div className="relative flex items-center justify-center my-2">
              <div className="w-full border-t border-white/10" />
              <span className="absolute bg-[#0b0e14] px-3 text-[10px] sm:text-xs font-bold uppercase tracking-widest text-slate-400">
                OU CADASTRE COM SEUS DADOS
              </span>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
              {/* Nome */}
              <div className="space-y-1 text-left">
                <label
                  htmlFor="cadastro-nome"
                  className="block text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-300"
                >
                  Nome
                </label>
                <div className="relative group">
                  <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#FF087F]">
                    <User className="h-4 w-4" />
                  </div>
                  <input
                    id="cadastro-nome"
                    type="text"
                    placeholder="Seu nome completo"
                    autoComplete="name"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#090d16]/85 border border-slate-700/60 focus:border-[#FF087F] text-base sm:text-sm text-white placeholder:text-slate-500 outline-none transition-all"
                    {...register("nome")}
                  />
                </div>
                {errors.nome && (
                  <p className="text-[11px] font-semibold text-red-400">{errors.nome.message}</p>
                )}
              </div>

              {/* E-mail */}
              <div className="space-y-1 text-left">
                <label
                  htmlFor="cadastro-email"
                  className="block text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-300"
                >
                  E-mail
                </label>
                <div className="relative group">
                  <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#FF087F]">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    id="cadastro-email"
                    type="email"
                    placeholder="voce@exemplo.com"
                    autoComplete="email"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#090d16]/85 border border-slate-700/60 focus:border-[#FF087F] text-base sm:text-sm text-white placeholder:text-slate-500 outline-none transition-all"
                    {...register("email")}
                  />
                </div>
                {errors.email && (
                  <p className="text-[11px] font-semibold text-red-400">{errors.email.message}</p>
                )}
              </div>

              {/* Usuário (opcional) + WhatsApp (opcional) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1 text-left">
                  <label
                    htmlFor="cadastro-username"
                    className="block text-[11px] font-bold uppercase tracking-wider text-slate-300"
                  >
                    Usuário <span className="text-slate-500 font-normal">(opcional)</span>
                  </label>
                  <div className="relative group">
                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#FF087F]">
                      <AtSign className="h-4 w-4" />
                    </div>
                    <input
                      id="cadastro-username"
                      type="text"
                      placeholder="seu.usuario"
                      autoComplete="username"
                      className="w-full h-11 pl-10 pr-3 rounded-xl bg-[#090d16]/85 border border-slate-700/60 focus:border-[#FF087F] text-base sm:text-sm text-white placeholder:text-slate-500 outline-none transition-all"
                      {...register("username")}
                    />
                  </div>
                  {errors.username && (
                    <p className="text-[11px] font-semibold text-red-400">{errors.username.message}</p>
                  )}
                </div>

                <div className="space-y-1 text-left">
                  <label
                    htmlFor="cadastro-whatsapp"
                    className="block text-[11px] font-bold uppercase tracking-wider text-slate-300"
                  >
                    WhatsApp <span className="text-slate-500 font-normal">(opcional)</span>
                  </label>
                  <div className="relative group">
                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#FF087F]">
                      <Phone className="h-4 w-4" />
                    </div>
                    <input
                      id="cadastro-whatsapp"
                      type="tel"
                      inputMode="tel"
                      placeholder="(12) 99999-9999"
                      autoComplete="tel"
                      className="w-full h-11 pl-10 pr-3 rounded-xl bg-[#090d16]/85 border border-slate-700/60 focus:border-[#FF087F] text-base sm:text-sm text-white placeholder:text-slate-500 outline-none transition-all"
                      {...register("whatsapp")}
                    />
                  </div>
                  {errors.whatsapp && (
                    <p className="text-[11px] font-semibold text-red-400">{errors.whatsapp.message}</p>
                  )}
                </div>
              </div>

              {/* Senha */}
              <div className="space-y-1 text-left">
                <label
                  htmlFor="cadastro-password"
                  className="block text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-300"
                >
                  Senha
                </label>
                <div className="relative group">
                  <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#FF087F]">
                    <Lock className="h-4 w-4" />
                  </div>
                  <input
                    id="cadastro-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Mínimo 6 caracteres"
                    autoComplete="new-password"
                    className="w-full h-11 pl-10 pr-11 rounded-xl bg-[#090d16]/85 border border-slate-700/60 focus:border-[#FF087F] text-base sm:text-sm text-white placeholder:text-slate-500 outline-none transition-all"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                    aria-label={showPassword ? "Ocultar senha" : "Exibir senha"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-[11px] font-semibold text-red-400">{errors.password.message}</p>
                )}
              </div>

              {/* Confirmar Senha */}
              <div className="space-y-1 text-left">
                <label
                  htmlFor="cadastro-confirm-password"
                  className="block text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-300"
                >
                  Confirmar Senha
                </label>
                <div className="relative group">
                  <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#FF087F]">
                    <Lock className="h-4 w-4" />
                  </div>
                  <input
                    id="cadastro-confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Repita sua senha"
                    autoComplete="new-password"
                    className="w-full h-11 pl-10 pr-11 rounded-xl bg-[#090d16]/85 border border-slate-700/60 focus:border-[#FF087F] text-base sm:text-sm text-white placeholder:text-slate-500 outline-none transition-all"
                    {...register("confirmPassword")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                    aria-label={showConfirmPassword ? "Ocultar confirmação" : "Exibir confirmação"}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="text-[11px] font-semibold text-red-400">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={cadastroMutation.isPending}
                className="w-full h-11 sm:h-12 mt-2 rounded-xl bg-[#FF087F] hover:bg-[#e0066f] active:bg-[#c90562] text-white font-black text-sm sm:text-base tracking-wider uppercase transition-all shadow-[0_0_25px_rgba(255,8,127,0.45)] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                {cadastroMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>CRIANDO CONTA...</span>
                  </>
                ) : (
                  <span>CRIAR CONTA</span>
                )}
              </button>
            </form>

            <div className="pt-1 text-center">
              <p className="text-xs text-slate-300">
                Já possui uma conta?{" "}
                <Link
                  to="/login"
                  className="font-bold text-[#8CFF32] hover:text-[#a1ff55] hover:underline ml-1"
                >
                  Entrar
                </Link>
              </p>
            </div>
          </div>
        </motion.div>
      </main>

      <footer className="w-full text-center py-3 z-10">
        <p className="text-[11px] sm:text-xs font-semibold tracking-widest text-slate-400 uppercase">
          Rachas <span className="text-[#FF087F] mx-1.5">•</span> Jogadores{" "}
          <span className="text-[#8CFF32] mx-1.5">•</span> Evolução
        </p>
      </footer>
    </div>
  );
}
