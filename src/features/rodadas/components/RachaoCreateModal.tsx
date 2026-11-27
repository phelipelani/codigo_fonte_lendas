// Arquivo: src/features/rodadas/components/RachaoCreateModal.tsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Plus, Loader2, X, Sparkles, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useCreateRachao } from '../api/useRachoes';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const RachaoCreateModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const createMutation = useCreateRachao();
  
  // Data de hoje padrão YYYY-MM-DD
  const hojeStr = new Date().toISOString().split('T')[0];
  const [dataEvento, setDataEvento] = useState(hojeStr);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dataEvento) {
      toast.error('Informe a data do rachão.');
      return;
    }

    try {
      const novoRachao = await createMutation.mutateAsync({
        data: dataEvento,
        num_times: 4,
        jogadores_por_time: 5,
      });

      toast.success('Rachão criado com sucesso!');
      onClose();
      // Direciona imediatamente para a etapa de configuração das equipes
      navigate(`/rachoes/${novoRachao.id}/config`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao criar rachão.');
    }
  };

  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md rounded-2xl border border-[#273244] bg-[#111722] p-6 shadow-2xl space-y-6">
        {/* Glow de fundo */}
        <div className="absolute top-0 right-1/4 w-40 h-20 bg-[#FF087F]/10 rounded-full blur-2xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#273244]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FF087F]/15 border border-[#FF087F]/30 flex items-center justify-center text-[#FF087F]">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="text-xl font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
                Novo Rachão
              </h2>
              <p className="text-xs text-[#9AA7B8]">
                Crie um evento independente informando apenas a data
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[#9AA7B8] hover:text-white hover:bg-[#1C2635] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-sport uppercase tracking-wider text-[#9AA7B8] flex items-center gap-1.5">
              <Calendar size={14} className="text-[#A3FF12]" /> Data do Encontro
            </label>
            <Input
              type="date"
              value={dataEvento}
              onChange={(e) => setDataEvento(e.target.value)}
              className="bg-[#1C2635] border-[#273244] text-[#F4F6FA] rounded-xl h-11 text-sm font-sport uppercase tracking-wider focus:border-[#FF087F]"
              required
            />
            <span className="text-[11px] text-[#9AA7B8]/70 block">
              Não exige liga ou campeonato prévio. Após a confirmação, você configurará as equipes e vagas.
            </span>
          </div>

          {/* Ações */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#273244]">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="bg-[#1C2635] border-[#273244] text-[#9AA7B8] hover:text-white font-sport uppercase text-xs"
            >
              Cancelar
            </Button>

            <Button
              type="submit"
              disabled={createMutation.isPending}
              className="bg-gradient-to-r from-[#FF087F] to-[#E0066F] text-white hover:opacity-90 font-sport font-black uppercase tracking-wider text-xs px-5 shadow-lg shadow-[#FF087F]/20"
            >
              {createMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Criando...
                </>
              ) : (
                <>
                  Configurar Equipes <ArrowRight className="ml-1.5 h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
