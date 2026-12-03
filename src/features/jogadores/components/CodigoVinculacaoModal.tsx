// Arquivo: src/features/jogadores/components/CodigoVinculacaoModal.tsx
import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Jogador } from "@/@types";
import { KeyRound, Copy, Check, RefreshCw, Ban, Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { copyToClipboard } from "@/lib/iosUtils";
import { parseApiDate } from "@/lib/utils";
import {
  useGerarCodigoVinculacao,
  useRevogarCodigoVinculacao,
  type CodigoVinculacaoGerado,
} from "../api/useAdminVinculacao";

interface CodigoVinculacaoModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jogador: Jogador;
}

export const CodigoVinculacaoModal: React.FC<CodigoVinculacaoModalProps> = ({
  open,
  onOpenChange,
  jogador,
}) => {
  const [codigoGerado, setCodigoGerado] = useState<CodigoVinculacaoGerado | null>(null);
  const [copied, setCopied] = useState(false);

  const gerarMutation = useGerarCodigoVinculacao();
  const revogarMutation = useRevogarCodigoVinculacao();

  useEffect(() => {
    if (!open) {
      setCodigoGerado(null);
      setCopied(false);
    }
  }, [open]);

  const handleGerar = async () => {
    const res = await gerarMutation.mutateAsync({ jogadorId: jogador.id });
    if (res?.codigo_vinculacao) {
      setCodigoGerado(res.codigo_vinculacao);
    }
  };

  const handleRevogar = async () => {
    await revogarMutation.mutateAsync({ jogadorId: jogador.id });
    setCodigoGerado(null);
  };

  const handleCopiarMensagem = async () => {
    if (!codigoGerado) return;
    const msg = `FutLendas — Vincule seu jogador no Vestiário:\nID do Jogador: ${jogador.id}\nCódigo de Vinculação: ${codigoGerado.codigo}`;
    const ok = await copyToClipboard(msg);
    if (ok) {
      setCopied(true);
      toast.success("ID e código copiados!");
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error("Copie os dados manualmente.");
    }
  };

  const formatData = (iso?: string | null) => {
    if (!iso) return "-";
    const d = parseApiDate(iso);
    if (!d) return iso;
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(d);
  };

  const codigoAtivo = jogador.codigo_vinculacao_ativo;
  const isBusy = gerarMutation.isPending || revogarMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-[#0b1220] border-[#273244] text-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-sport uppercase tracking-wide">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
              <KeyRound className="h-4 w-4" />
            </span>
            Código de Vinculação
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-slate-400">
            Para o próprio jogador (<strong className="text-white">{jogador.nome}</strong>) vincular sua conta pelo Vestiário.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#090d16] p-3.5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                ID Público do Jogador
              </p>
              <p className="text-xl font-black font-mono text-cyan-400">#{jogador.id}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Status do Código
              </p>
              {codigoGerado || codigoAtivo?.ativo ? (
                <p className="text-xs font-bold text-emerald-400">
                  Ativo {codigoAtivo?.dica ? `(final ****-${codigoAtivo.dica})` : ""}
                </p>
              ) : (
                <p className="text-xs font-medium text-slate-500">Nenhum código ativo</p>
              )}
            </div>
          </div>

          {codigoGerado ? (
            <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                Novo Código Gerado (exibido apenas agora):
              </p>
              <div className="rounded-xl bg-[#090d16] border border-emerald-500/30 px-4 py-3 text-center">
                <span className="font-mono text-xl font-black tracking-widest text-white select-all">
                  {codigoGerado.codigo}
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                Válido até: <strong>{formatData(codigoGerado.expira_em)}</strong> (uso único)
              </p>
              <Button
                type="button"
                onClick={handleCopiarMensagem}
                className="w-full min-h-[42px] bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold"
              >
                {copied ? (
                  <>
                    <Check className="mr-2 h-4 w-4" /> Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="mr-2 h-4 w-4" /> Copiar ID + Código
                  </>
                )}
              </Button>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-200/80 flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Por segurança, códigos já gerados são armazenados apenas em hash e não podem ser recuperados. Gere um novo código ou revogue o atual quando necessário.
              </span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <Button
              type="button"
              onClick={handleGerar}
              disabled={isBusy}
              className="flex-1 min-h-[42px] bg-gradient-to-r from-cyan-600 to-blue-600 text-white font-bold"
            >
              {gerarMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Gerando...
                </>
              ) : (
                <>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  {codigoAtivo?.ativo || codigoGerado ? "Gerar Novo Código" : "Gerar Código"}
                </>
              )}
            </Button>

            {(codigoAtivo?.ativo || codigoGerado) && (
              <Button
                type="button"
                variant="outline"
                onClick={handleRevogar}
                disabled={isBusy}
                className="min-h-[42px] border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20"
              >
                <Ban className="mr-1.5 h-4 w-4" /> Revogar
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
