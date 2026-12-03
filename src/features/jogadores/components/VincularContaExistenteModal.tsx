// Arquivo: src/features/jogadores/components/VincularContaExistenteModal.tsx
import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Jogador } from "@/@types";
import {
  Search,
  UserCheck,
  ShieldCheck,
  Mail,
  MessageSquare,
  BellRing,
  ArrowLeft,
  Loader2,
  UserPlus,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useBuscarContasVinculacao,
  useSolicitarVinculacaoAdmin,
  useConfirmarVinculacaoAssistida,
  useCancelarSolicitacaoAdmin,
  type ContaBuscaItem,
} from "../api/useAdminVinculacao";

interface VincularContaExistenteModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jogador: Jogador;
  onSolicitarConviteSemConta?: () => void;
}

export const VincularContaExistenteModal: React.FC<VincularContaExistenteModalProps> = ({
  open,
  onOpenChange,
  jogador,
  onSolicitarConviteSemConta,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [contaSelecionada, setContaSelecionada] = useState<ContaBuscaItem | null>(null);
  const [modo, setModo] = useState<"in_app" | "codigo_assistido">("in_app");
  const [canalAssistido, setCanalAssistido] = useState<"email" | "whatsapp">("whatsapp");
  const [solicitacaoAssistidaId, setSolicitacaoAssistidaId] = useState<number | null>(null);
  const [destinoMascarado, setDestinoMascarado] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState("");

  const { data: contas = [], isFetching: buscandoContas } = useBuscarContasVinculacao(
    searchTerm,
    open && !contaSelecionada && !solicitacaoAssistidaId
  );

  const solicitarMutation = useSolicitarVinculacaoAdmin();
  const confirmarAssistidoMutation = useConfirmarVinculacaoAssistida();
  const cancelarMutation = useCancelarSolicitacaoAdmin();

  useEffect(() => {
    if (!open) {
      setSearchTerm("");
      setContaSelecionada(null);
      setModo("in_app");
      setCanalAssistido("whatsapp");
      setSolicitacaoAssistidaId(null);
      setDestinoMascarado(null);
      setOtpInput("");
      solicitarMutation.reset();
      confirmarAssistidoMutation.reset();
      return;
    }

    if (
      jogador.solicitacao_pendente &&
      jogador.solicitacao_pendente.modo_autorizacao === "codigo_assistido"
    ) {
      setSolicitacaoAssistidaId(jogador.solicitacao_pendente.id);
      setDestinoMascarado(jogador.solicitacao_pendente.destino_mascarado ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, jogador.id]);

  const handleSelectConta = (conta: ContaBuscaItem) => {
    if (conta.possui_jogador_vinculado) return;
    setContaSelecionada(conta);
    if (conta.tem_whatsapp_verificado || conta.canais_assistidos.includes("whatsapp")) {
      setCanalAssistido("whatsapp");
    } else if (conta.tem_email_verificado || conta.canais_assistidos.includes("email")) {
      setCanalAssistido("email");
    }
  };

  const handleConfirmarEnvio = async () => {
    if (!contaSelecionada) return;
    const res = await solicitarMutation.mutateAsync({
      jogador_id: jogador.id,
      usuario_id: contaSelecionada.id,
      modo_autorizacao: modo,
      canal_envio: modo === "codigo_assistido" ? canalAssistido : "app",
    });

    if (modo === "in_app") {
      onOpenChange(false);
    } else if (res?.solicitacao?.id) {
      setSolicitacaoAssistidaId(res.solicitacao.id);
      setDestinoMascarado(res.solicitacao.destino_mascarado);
    }
  };

  const handleConfirmarOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!solicitacaoAssistidaId) return;
    await confirmarAssistidoMutation.mutateAsync({
      solicitacaoId: solicitacaoAssistidaId,
      codigo: otpInput.trim(),
    });
    onOpenChange(false);
  };

  const handleCancelarPendente = async () => {
    const idCancelar = solicitacaoAssistidaId ?? jogador.solicitacao_pendente?.id;
    if (!idCancelar) return;
    await cancelarMutation.mutateAsync({ solicitacaoId: idCancelar });
    setSolicitacaoAssistidaId(null);
    setDestinoMascarado(null);
  };

  const isBusy =
    solicitarMutation.isPending ||
    confirmarAssistidoMutation.isPending ||
    cancelarMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg bg-[#0b1220] border-[#273244] text-white max-h-[90dvh] overflow-y-auto ios-scroll">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5 text-lg sm:text-xl font-sport uppercase tracking-wide">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF087F]/15 border border-[#FF087F]/40 text-[#FF087F]">
              <UserCheck className="h-4 w-4" />
            </span>
            Vincular Conta Existente
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-slate-400">
            Conecte o jogador <strong className="text-white">{jogador.nome}</strong> (#{jogador.id}) a uma conta já cadastrada no FutLendas, sempre com autorização do titular.
          </DialogDescription>
        </DialogHeader>

        {/* Se já existe solicitação in_app pendente */}
        {jogador.solicitacao_pendente &&
          jogador.solicitacao_pendente.modo_autorizacao === "in_app" &&
          !contaSelecionada &&
          !solicitacaoAssistidaId && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs space-y-2">
              <p className="font-bold text-amber-300 flex items-center gap-1.5">
                <BellRing className="h-4 w-4" />
                Aguardando autorização no aplicativo
              </p>
              <p className="text-slate-300">
                Solicitação enviada para{" "}
                <strong>{jogador.solicitacao_pendente.usuario_nome || jogador.solicitacao_pendente.usuario_username}</strong>{" "}
                (@{jogador.solicitacao_pendente.usuario_username}).
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCancelarPendente}
                disabled={isBusy}
                className="h-8 text-xs border-red-500/40 text-red-300 hover:bg-red-500/15"
              >
                <XCircle className="mr-1.5 h-3.5 w-3.5" /> Cancelar solicitação pendente
              </Button>
            </div>
          )}

        {/* Etapa 3 (Fluxo Assistido): Inserir OTP informado pelo titular */}
        {solicitacaoAssistidaId ? (
          <form onSubmit={handleConfirmarOtp} className="space-y-4">
            <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                Código Temporário Enviado
              </p>
              <p className="text-xs text-slate-200 leading-relaxed">
                Um código de 6 dígitos foi enviado para{" "}
                <strong className="text-white">{destinoMascarado || "o contato do titular"}</strong>. Peça ao titular para confirmar e informar o código recebido.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="otp-assistido"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-300"
              >
                Código de 6 dígitos do titular
              </label>
              <Input
                id="otp-assistido"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                disabled={isBusy}
                className="h-12 text-center font-mono text-2xl tracking-[0.4em] bg-[#090d16] border-slate-700 text-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                onClick={handleCancelarPendente}
                disabled={isBusy}
                className="min-h-[42px] text-red-300 hover:text-red-200"
              >
                Cancelar pedido
              </Button>
              <Button
                type="submit"
                disabled={isBusy || otpInput.length !== 6}
                className="min-h-[42px] bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold"
              >
                {confirmarAssistidoMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Validando...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mr-2 h-4 w-4" /> Validar Código e Vincular
                  </>
                )}
              </Button>
            </div>
          </form>
        ) : !contaSelecionada ? (
          /* Etapa 1: Pesquisa de contas existentes */
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-cyan-400/70" />
              <Input
                placeholder="Buscar conta por e-mail, usuário ou nome..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-11 pl-10 bg-[#090d16] border-slate-700 text-white text-base sm:text-sm"
              />
            </div>

            {searchTerm.trim().length < 2 ? (
              <p className="text-center text-xs text-slate-400 py-5">
                Digite ao menos 2 caracteres do e-mail ou nome de usuário da conta.
              </p>
            ) : buscandoContas ? (
              <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                Buscando contas...
              </div>
            ) : contas.length === 0 ? (
              <p className="text-center text-xs text-slate-400 py-5">
                Nenhuma conta encontrada para "{searchTerm}".
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto ios-scroll pr-1">
                {contas.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={c.possui_jogador_vinculado}
                    onClick={() => handleSelectConta(c)}
                    className={cn(
                      "w-full text-left rounded-xl border p-3 transition-all flex items-center gap-3",
                      c.possui_jogador_vinculado
                        ? "border-slate-800 bg-slate-900/40 opacity-55 cursor-not-allowed"
                        : "border-slate-700/80 bg-[#090d16] hover:border-cyan-400/60 hover:bg-cyan-500/5 cursor-pointer"
                    )}
                  >
                    {c.foto_url ? (
                      <img
                        src={c.foto_url}
                        alt={c.nome}
                        className="h-10 w-10 rounded-full object-cover shrink-0 border border-white/10"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-cyan-500/20 text-cyan-300 font-bold text-xs flex items-center justify-center shrink-0">
                        {c.nome.substring(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-sm text-white truncate">{c.nome}</p>
                        <span className="text-[11px] text-slate-400 font-mono">@{c.username}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">
                        {[c.email_mascarado, c.whatsapp_mascarado].filter(Boolean).join(" • ") ||
                          "Sem contato secundário"}
                      </p>
                    </div>
                    {c.possui_jogador_vinculado ? (
                      <span className="text-[10px] font-bold uppercase px-2 py-1 rounded-md bg-amber-500/15 text-amber-300 shrink-0">
                        Já vinculada
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-md bg-cyan-500/15 text-cyan-300 shrink-0">
                        Selecionar
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}

            {onSolicitarConviteSemConta && (
              <div className="border-t border-white/10 pt-3 flex flex-col sm:flex-row items-center justify-between gap-2">
                <span className="text-xs text-slate-400">
                  O jogador ainda não possui conta no FutLendas?
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false);
                    onSolicitarConviteSemConta();
                  }}
                  className="min-h-[38px] border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/10 text-xs font-bold"
                >
                  <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                  Gerar Convite de Ativação
                </Button>
              </div>
            )}
          </div>
        ) : (
          /* Etapa 2: Resumo de confirmação + escolha do mecanismo de autorização */
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-[#090d16] p-3.5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Jogador Esportivo
                </p>
                <p className="font-bold text-sm text-white mt-0.5">{jogador.nome}</p>
                <p className="text-[11px] text-cyan-300">
                  ID #{jogador.id} • {jogador.posicao}
                </p>
              </div>
              <div className="sm:border-l sm:border-white/10 sm:pl-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Conta Selecionada
                </p>
                <p className="font-bold text-sm text-white mt-0.5">{contaSelecionada.nome}</p>
                <p className="text-[11px] text-slate-300">@{contaSelecionada.username}</p>
                {contaSelecionada.email_mascarado && (
                  <p className="text-[10px] text-slate-400">{contaSelecionada.email_mascarado}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Autorização do titular da conta (obrigatória)
              </p>

              <button
                type="button"
                onClick={() => setModo("in_app")}
                className={cn(
                  "w-full text-left rounded-xl border p-3 transition-all flex items-start gap-3 cursor-pointer",
                  modo === "in_app"
                    ? "border-cyan-400 bg-cyan-500/10"
                    : "border-slate-700/80 bg-[#090d16] hover:border-slate-600"
                )}
              >
                <BellRing className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-white">
                    Fluxo Padrão — Notificação no App FutLendas
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Envia uma solicitação para o usuário aprovar diretamente pelo aplicativo.
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={contaSelecionada.canais_assistidos.length === 0}
                onClick={() => setModo("codigo_assistido")}
                className={cn(
                  "w-full text-left rounded-xl border p-3 transition-all flex items-start gap-3",
                  contaSelecionada.canais_assistidos.length === 0
                    ? "border-slate-800 bg-slate-900/40 opacity-50 cursor-not-allowed"
                    : modo === "codigo_assistido"
                    ? "border-[#FF087F] bg-[#FF087F]/10 cursor-pointer"
                    : "border-slate-700/80 bg-[#090d16] hover:border-slate-600 cursor-pointer"
                )}
              >
                <ShieldCheck className="h-4 w-4 text-[#FF087F] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-white">
                    Fluxo Assistido — Código Temporário (WhatsApp ou E-mail)
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {contaSelecionada.canais_assistidos.length === 0
                      ? "Nenhum contato verificado nesta conta (somente contatos confirmados pelo titular recebem código OTP). Use o fluxo pelo App."
                      : "Ideal para jogadores com pouca familiaridade tecnológica: o titular informa o código de 6 dígitos recebido no contato verificado."}
                  </p>
                </div>
              </button>

              {modo === "codigo_assistido" && (
                <div className="flex flex-col sm:flex-row gap-2 pl-2 pt-1">
                  <button
                    type="button"
                    disabled={!(contaSelecionada.tem_whatsapp_verificado || contaSelecionada.canais_assistidos.includes("whatsapp"))}
                    onClick={() => setCanalAssistido("whatsapp")}
                    className={cn(
                      "flex-1 min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5",
                      !(contaSelecionada.tem_whatsapp_verificado || contaSelecionada.canais_assistidos.includes("whatsapp"))
                        ? "border-slate-800 text-slate-500 cursor-not-allowed"
                        : canalAssistido === "whatsapp"
                        ? "border-emerald-400 bg-emerald-500/15 text-emerald-300"
                        : "border-slate-700 text-slate-300"
                    )}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    WhatsApp{" "}
                    {contaSelecionada.tem_whatsapp_verificado || contaSelecionada.canais_assistidos.includes("whatsapp")
                      ? contaSelecionada.whatsapp_mascarado
                      : contaSelecionada.tem_whatsapp
                      ? "(não verificado)"
                      : "(indisp.)"}
                  </button>
                  <button
                    type="button"
                    disabled={!(contaSelecionada.tem_email_verificado || contaSelecionada.canais_assistidos.includes("email"))}
                    onClick={() => setCanalAssistido("email")}
                    className={cn(
                      "flex-1 min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5",
                      !(contaSelecionada.tem_email_verificado || contaSelecionada.canais_assistidos.includes("email"))
                        ? "border-slate-800 text-slate-500 cursor-not-allowed"
                        : canalAssistido === "email"
                        ? "border-cyan-400 bg-cyan-500/15 text-cyan-300"
                        : "border-slate-700 text-slate-300"
                    )}
                  >
                    <Mail className="h-3.5 w-3.5" />
                    E-mail{" "}
                    {contaSelecionada.tem_email_verificado || contaSelecionada.canais_assistidos.includes("email")
                      ? ""
                      : contaSelecionada.tem_email
                      ? "(não verificado)"
                      : "(indisp.)"}
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setContaSelecionada(null)}
                disabled={isBusy}
                className="min-h-[42px] text-slate-300"
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" /> Trocar Conta
              </Button>
              <Button
                type="button"
                onClick={handleConfirmarEnvio}
                disabled={isBusy}
                className="min-h-[42px] bg-gradient-to-r from-[#FF087F] to-[#E0066F] text-white font-bold"
              >
                {solicitarMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Enviando...
                  </>
                ) : modo === "in_app" ? (
                  "Enviar Solicitação ao Titular"
                ) : (
                  "Enviar Código Temporário"
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
