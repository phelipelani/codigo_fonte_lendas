// Arquivo: src/features/perfil/components/VerificarContatosCard.tsx
import React, { useState } from "react";
import { Mail, MessageSquare, CheckCircle2, ShieldAlert, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Usuario } from "@/@types";
import {
  useSolicitarVerificacaoContato,
  useConfirmarVerificacaoContato,
} from "../api/useVinculacao";

interface VerificarContatosCardProps {
  user: Usuario | null;
  email?: string | null;
  whatsapp?: string | null;
  emailVerificado?: boolean;
  whatsappVerificado?: boolean;
}

export const VerificarContatosCard: React.FC<VerificarContatosCardProps> = ({
  user,
  email,
  whatsapp,
  emailVerificado,
  whatsappVerificado,
}) => {
  const [canalAtivo, setCanalAtivo] = useState<"email" | "whatsapp" | null>(null);
  const [destinoInput, setDestinoInput] = useState("");
  const [codigoEnviadoPara, setCodigoEnviadoPara] = useState<string | null>(null);
  const [codigoInput, setCodigoInput] = useState("");

  const solicitarMutation = useSolicitarVerificacaoContato();
  const confirmarMutation = useConfirmarVerificacaoContato();

  const currentEmail = email ?? user?.email ?? null;
  const currentWhatsapp = whatsapp ?? user?.whatsapp ?? null;
  const isEmailVerif = emailVerificado ?? Boolean(user?.emailVerificado);
  const isWhatsappVerif = whatsappVerificado ?? Boolean(user?.whatsappVerificado);

  const iniciarCanal = (canal: "email" | "whatsapp") => {
    setCanalAtivo(canal);
    setDestinoInput(canal === "email" ? currentEmail || "" : currentWhatsapp || "");
    setCodigoEnviadoPara(null);
    setCodigoInput("");
  };

  const handleEnviarCodigo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canalAtivo) return;
    const res = await solicitarMutation.mutateAsync({
      canal: canalAtivo,
      destino: destinoInput.trim() || undefined,
    });
    setCodigoEnviadoPara(res.destino_mascarado);
  };

  const handleConfirmarCodigo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canalAtivo) return;
    await confirmarMutation.mutateAsync({
      canal: canalAtivo,
      codigo: codigoInput.trim(),
    });
    setCanalAtivo(null);
    setCodigoEnviadoPara(null);
    setCodigoInput("");
  };

  return (
    <div className="rounded-3xl bg-[#111722] border border-[#273244] p-5 shadow-xl space-y-3 text-left">
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
        <div>
          <h3 className="font-sport text-sm font-black uppercase tracking-wider text-white">
            Confirmação de Contatos
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
            Apenas e-mail ou WhatsApp confirmados podem receber códigos temporários caso um organizador realize vinculação assistida.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {/* E-mail */}
        <div className="rounded-xl border border-white/10 bg-[#090d16]/80 p-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <Mail className="h-3 w-3 text-cyan-400" /> E-mail
            </p>
            <p className="text-xs text-white truncate mt-0.5">
              {currentEmail || "Não cadastrado"}
            </p>
          </div>
          {isEmailVerif ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 shrink-0">
              <CheckCircle2 className="h-3.5 w-3.5" /> Verificado
            </span>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => iniciarCanal("email")}
              className="h-7 px-2.5 text-[10px] border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/10 shrink-0"
            >
              Confirmar
            </Button>
          )}
        </div>

        {/* WhatsApp */}
        <div className="rounded-xl border border-white/10 bg-[#090d16]/80 p-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <MessageSquare className="h-3 w-3 text-emerald-400" /> WhatsApp
            </p>
            <p className="text-xs text-white truncate mt-0.5">
              {currentWhatsapp || "Não cadastrado"}
            </p>
          </div>
          {isWhatsappVerif ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 shrink-0">
              <CheckCircle2 className="h-3.5 w-3.5" /> Verificado
            </span>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => iniciarCanal("whatsapp")}
              className="h-7 px-2.5 text-[10px] border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10 shrink-0"
            >
              Confirmar
            </Button>
          )}
        </div>
      </div>

      {canalAtivo && (
        <div className="rounded-2xl border border-cyan-500/30 bg-[#090d16] p-3.5 space-y-3">
          {!codigoEnviadoPara ? (
            <form onSubmit={handleEnviarCodigo} className="space-y-2.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                {canalAtivo === "email" ? "Confirmar E-mail" : "Confirmar WhatsApp (com DDD)"}
              </label>
              <div className="flex gap-2">
                <Input
                  type={canalAtivo === "email" ? "email" : "tel"}
                  value={destinoInput}
                  onChange={(e) => setDestinoInput(e.target.value)}
                  placeholder={canalAtivo === "email" ? "seu@email.com" : "12999999999"}
                  className="h-10 bg-[#111722] border-slate-700 text-white text-sm"
                />
                <Button
                  type="submit"
                  disabled={solicitarMutation.isPending || !destinoInput.trim()}
                  className="h-10 px-3 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shrink-0"
                >
                  {solicitarMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5 mr-1" /> Enviar
                    </>
                  )}
                </Button>
              </div>
              <button
                type="button"
                onClick={() => setCanalAtivo(null)}
                className="text-[11px] text-slate-400 hover:text-white"
              >
                Cancelar
              </button>
            </form>
          ) : (
            <form onSubmit={handleConfirmarCodigo} className="space-y-2.5">
              <p className="text-xs text-cyan-200">
                Código enviado para <strong>{codigoEnviadoPara}</strong>. Digite os 6 dígitos:
              </p>
              <div className="flex gap-2">
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={codigoInput}
                  onChange={(e) => setCodigoInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  className="h-10 font-mono tracking-widest bg-[#111722] border-slate-700 text-white text-sm"
                />
                <Button
                  type="submit"
                  disabled={confirmarMutation.isPending || codigoInput.length !== 6}
                  className="h-10 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shrink-0"
                >
                  {confirmarMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Confirmar"
                  )}
                </Button>
              </div>
              <button
                type="button"
                onClick={() => setCodigoEnviadoPara(null)}
                className="text-[11px] text-slate-400 hover:text-white"
              >
                Reenviar / alterar destino
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
