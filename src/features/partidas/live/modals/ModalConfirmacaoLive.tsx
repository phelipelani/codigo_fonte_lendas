import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  titulo: string;
  mensagem: string;
  confirmLabel?: string;
  variant?: 'danger' | 'primary';
  isLoading?: boolean;
}

export const ModalConfirmacaoLive: React.FC<Props> = ({
  isOpen,
  onClose,
  onConfirm,
  titulo,
  mensagem,
  confirmLabel = 'CONFIRMAR',
  variant = 'danger',
  isLoading = false,
}) => {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isLoading && onClose()}>
      <DialogContent className="bg-[#101722] border-[#273244] text-white p-0 max-w-sm w-[calc(100vw-2rem)] overflow-hidden rounded-2xl">
        <DialogHeader className="bg-[#1B2637] px-4 py-4 border-b border-[#273244] text-center">
          <div className="mx-auto w-11 h-11 rounded-xl bg-[#EF4148]/15 border border-[#EF4148]/40 flex items-center justify-center mb-2">
            <AlertTriangle size={20} className="text-[#EF4148]" />
          </div>
          <DialogTitle className="text-white font-sport font-black uppercase tracking-wider text-base text-center">
            {titulo}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#9AA7B8] mt-1 text-center leading-relaxed">
            {mensagem}
          </DialogDescription>
        </DialogHeader>

        <div className="p-4 grid grid-cols-2 gap-2.5 bg-[#101722] pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <Button
            type="button"
            disabled={isLoading}
            onClick={onClose}
            className="h-11 bg-[#69778E] hover:bg-[#57647A] text-white font-sport font-black uppercase tracking-wider text-xs rounded-xl"
          >
            CANCELAR
          </Button>
          <Button
            type="button"
            disabled={isLoading}
            onClick={onConfirm}
            className={cn(
              'h-11 text-white font-sport font-black uppercase tracking-wider text-xs rounded-xl',
              variant === 'danger'
                ? 'bg-[#EF4148] hover:bg-[#DC2F36]'
                : 'bg-[#FF0B87] hover:bg-[#E00674]'
            )}
          >
            {isLoading ? <Loader2 size={16} className="animate-spin mr-1.5" /> : null}
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
