// Arquivo: src/features/perfil/components/VincularJogadorModal.tsx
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
import {
  Link2,
  SearchCheck,
  ShieldCheck,
  ArrowLeft,
  Loader2,
  User,
  Shield,
  AlertTriangle,
} from "lucide-react";
import {
  useConsultarAutoVinculacao,
  useConfirmarAutoVinculacao,
  type JogadorPreview,
} from "../api/useVinculacao";

interface VincularJogadorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export const VincularJogadorModal: React.FC<VincularJogadorModalProps> = ({
  open,
  onOpenChange,
  onSuccess,
}) => {
  const [jogadorIdInput, setJogadorIdInput] = useState("");
  const [codigoInput, setCodigoInput] = useState("");
  const [preview, setPreview] = useState<JogadorPreview | null>(null);

  const consultarMutation = useConsultarAutoVinculacao();
  const confirmarMutation = useConfirmarAutoVinculacao();

  useEffect(() => {
    if (!open) {
      setJogadorIdInput("");
      setCodigoInput("");
      setPreview(null);
      consultarMutation.reset();
      confirmarMutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleConsultar = async (e: React.FormEvent) => {
    e.preventDefault();
    const idNum = Number(jogadorIdInput.replace(/\D/g, ""));
    if (!idNum || !codigoInput.trim()) return;

    const res = await consultarMutation.mutateAsync({
      jogador_id: idNum,
      codigo: codigoInput.trim(),
    });
    if (res?.valido && res.jogador) {
      setPreview(res.jogador);
    }
  };

  const handleConfirmar = async () => {
    if (!preview) return;
    await confirmarMutation.mutateAsync({
      jogador_id: preview.id,
      codigo: codigoInput.trim(),
    });
    onOpenChange(false);
    onSuccess?.();
  };

  const isBusy = consultarMutation.isPending || confirmarMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-[#0b1220] border-[#273244] text-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5 text-xl font-sport uppercase tracking-wide">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF087F]/15 border border-[#FF087F]/40 text-[#FF087F]">
              <Link2 className="h-4 w-4" />
            </span>
            Vincular Jogador
          </DialogTitle>
          <DialogDescription className="text-slate-400 text-xs sm:text-sm">
            Informe o ID do jogador e o código de vinculação individual fornecido pelo organizador.
          </DialogDescription>
        </DialogHeader>

        {!preview ? (
          <form onSubmit={handleConsultar} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <label
                htmlFor="vinculacao-jogador-id"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-300"
              >
                ID do jogador
              </label>
              <Input
                id="vinculacao-jogador-id"
                type="text"
                inputMode="numeric"
                placeholder="Ex: 42"
                value={jogadorIdInput}
                onChange={(e) => setJogadorIdInput(e.target.value.replace(/\D/g, ""))}
                disabled={isBusy}
                className="h-11 bg-[#090d16] border-slate-700 text-white text-base sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="vinculacao-codigo"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-300"
              >
                Código de vinculação
              </label>
              <Input
                id="vinculacao-codigo"
                type="text"
                placeholder="Ex: ABCD-EFGH-JKLM"
                value={codigoInput}
                onChange={(e) => setCodigoInput(e.target.value.toUpperCase())}
                disabled={isBusy}
                className="h-11 bg-[#090d16] border-slate-700 text-white font-mono tracking-wider text-base sm:text-sm uppercase"
              />
            </div>

            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-[11px] text-amber-200/80 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                O código é pessoal, tem validade limitada e será invalidado automaticamente após a vinculação.
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                disabled={isBusy}
                className="min-h-[42px] text-slate-300"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isBusy || !jogadorIdInput || codigoInput.trim().length < 6}
                className="min-h-[42px] bg-gradient-to-r from-[#FF087F] to-[#E0066F] text-white font-bold"
              >
                {consultarMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Validando...
                  </>
                ) : (
                  <>
                    <SearchCheck className="mr-2 h-4 w-4" />
                    Consultar / Validar
                  </>
                )}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4 pt-1">
            <div className="flex items-center gap-3.5 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-4">
              {preview.foto_url ? (
                <img
                  src={preview.foto_url}
                  alt={preview.nome}
                  className="h-14 w-14 rounded-xl object-cover border border-white/15 shrink-0"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-lg font-black text-white">
                  {preview.nome.substring(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-bold uppercase tracking-widest text-cyan-300">
                  Jogador #{preview.id}
                </span>
                <p className="text-base font-black text-white truncate">{preview.nome}</p>
                <p className="text-xs text-slate-300 flex items-center gap-1.5 mt-0.5">
                  {preview.posicao === "goleiro" ? (
                    <Shield className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <User className="h-3.5 w-3.5 text-cyan-400" />
                  )}
                  <span className="capitalize">{preview.posicao}</span> • Nível {preview.nivel}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-200 flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Ao confirmar, sua conta será vinculada permanentemente a este jogador e você passará a visualizar todo o histórico esportivo original dele no Vestiário.
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setPreview(null)}
                disabled={isBusy}
                className="min-h-[42px] text-slate-300"
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Voltar
              </Button>
              <Button
                type="button"
                onClick={handleConfirmar}
                disabled={isBusy}
                className="min-h-[42px] bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold"
              >
                {confirmarMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Vinculando...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="mr-2 h-4 w-4" />
                    Confirmar Vinculação
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
