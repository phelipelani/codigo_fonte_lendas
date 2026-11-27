import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  Calendar, MoreVertical, Pencil, Trash2, Trophy, Shield, Crown, ArrowRight, User
} from 'lucide-react';
import { 
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger 
} from '@/components/ui/DropdownMenu';
import { Time } from '@/@types';
import { formatDate } from '@/lib/utils';

interface TeamCardProps {
  time: Time;
  isAdmin: boolean;
  onManage: (time: Time) => void;
  onEdit: (time: Time, e: React.MouseEvent) => void;
  onDelete: (time: Time, e: React.MouseEvent) => void;
  index: number;
}

export function TeamCard({ 
  time, 
  isAdmin, 
  onManage, 
  onEdit, 
  onDelete, 
  index 
}: TeamCardProps) {
  const [logoError, setLogoError] = useState(false);
  const [fotoError, setFotoError] = useState(false);

  const copas = time.copas ?? 0;
  const ligas = time.ligas ?? 0;
  const titulos = time.titulos ?? (copas + ligas);

  const temCapitao = Boolean(time.nome_capitao);
  const fotoCapitao = time.foto_capitao;

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.25, delay: Math.min(index * 0.04, 0.4) }}
      whileHover={{ y: -3 }}
      className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-[#273244] bg-[#111722]/90 backdrop-blur-md shadow-lg transition-all hover:border-[#FF087F]/50 hover:shadow-xl hover:shadow-[#FF087F]/10"
    >
      {/* Linha gradiente no topo */}
      <div className="h-1 w-full bg-gradient-to-r from-[#FF087F] via-[#F59E0B] to-[#A3FF12]" />

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
        {/* Cabeçalho do Card: Escudo + Info + Menu */}
        <div>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              {/* Escudo do Time */}
              <div className="relative flex h-14 w-14 sm:h-16 sm:w-16 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#273244] bg-[#080B12] shadow-inner">
                {time.logo_url && !logoError ? (
                  <img
                    src={time.logo_url}
                    alt={time.nome}
                    onError={() => setLogoError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-[#A3FF12]">
                    <Shield size={28} />
                    <span className="font-['Barlow_Condensed'] text-[10px] font-black uppercase tracking-wider text-slate-300">
                      {time.nome.slice(0, 3)}
                    </span>
                  </div>
                )}
              </div>

              {/* Nome + Fundação */}
              <div className="min-w-0 flex-1">
                <h3 className="font-['Barlow_Condensed'] text-xl sm:text-2xl font-black uppercase tracking-tight text-white truncate drop-shadow-sm">
                  {time.nome}
                </h3>
                {time.criadoEm ? (
                  <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5">
                    <Calendar size={12} className="text-[#A3FF12] flex-shrink-0" />
                    <span className="truncate">Fundado em {formatDate(time.criadoEm)}</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5">
                    <Calendar size={12} className="text-[#A3FF12] flex-shrink-0" />
                    <span>Time Ativo</span>
                  </div>
                )}
              </div>
            </div>

            {/* Menu Contextual (Admin) */}
            {isAdmin && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    onClick={(e) => e.stopPropagation()}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#273244] bg-[#080B12]/80 text-slate-400 hover:text-white hover:border-[#FF087F]/50 transition-colors"
                    aria-label="Opções do time"
                  >
                    <MoreVertical size={16} />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-[#111722] border-[#273244] text-white">
                  <DropdownMenuItem
                    onClick={(e) => onEdit(time, e)}
                    className="cursor-pointer text-slate-200 hover:bg-[#1C2635] hover:text-white"
                  >
                    <Pencil size={14} className="mr-2 text-[#A3FF12]" />
                    Editar Time
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={(e) => onDelete(time, e)}
                    className="cursor-pointer text-red-400 hover:bg-red-500/10 hover:text-red-300"
                  >
                    <Trash2 size={14} className="mr-2" />
                    Excluir Time
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          {/* Linha de Conquistas / Títulos */}
          <div className="mt-3.5 flex items-center gap-2 border-t border-[#273244]/60 pt-3">
            {/* Copas */}
            <div className="flex items-center gap-1 rounded-md bg-[#FF087F]/10 border border-[#FF087F]/25 px-2 py-1 text-xs font-semibold text-[#FF087F]">
              <Trophy size={13} className="text-[#FF087F]" />
              <span className="font-['Barlow_Condensed'] font-bold text-sm leading-none">{copas}</span>
              <span className="text-[10px] uppercase font-bold text-slate-400">Copas</span>
            </div>

            {/* Ligas */}
            <div className="flex items-center gap-1 rounded-md bg-[#A3FF12]/10 border border-[#A3FF12]/25 px-2 py-1 text-xs font-semibold text-[#A3FF12]">
              <Shield size={13} className="text-[#A3FF12]" />
              <span className="font-['Barlow_Condensed'] font-bold text-sm leading-none">{ligas}</span>
              <span className="text-[10px] uppercase font-bold text-slate-400">Ligas</span>
            </div>

            {/* Total Títulos */}
            <div className="ml-auto flex items-center gap-1 px-1.5 py-1 text-[11px] font-black uppercase tracking-wider text-slate-300">
              <span className="font-['Barlow_Condensed'] text-base text-[#F59E0B] font-black">{titulos}</span>
              <span className="text-[10px] text-slate-400 font-bold">Títulos</span>
            </div>
          </div>
        </div>

        {/* Faixa do Capitão com Foto Real */}
        <div className="rounded-xl border border-[#273244] bg-[#080B12]/80 p-2.5 sm:p-3 transition-colors group-hover:border-[#273244]/90">
          <div className="flex items-center gap-3">
            {/* Foto Circular do Capitão com Borda Verde Neon */}
            <div className="relative flex-shrink-0">
              {temCapitao && fotoCapitao && !fotoError ? (
                <img
                  src={fotoCapitao}
                  alt={time.nome_capitao || 'Capitão'}
                  onError={() => setFotoError(true)}
                  className="h-11 w-11 rounded-full object-cover ring-2 ring-[#A3FF12] bg-[#1C2635] shadow-md"
                />
              ) : temCapitao ? (
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#1C2635] to-[#111722] ring-2 ring-[#A3FF12] text-white font-['Barlow_Condensed'] font-bold text-sm uppercase">
                  {time.nome_capitao?.slice(0, 2) || 'C'}
                </div>
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1C2635] border border-slate-700 text-slate-500">
                  <User size={18} />
                </div>
              )}

              {temCapitao && (
                <div className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#F59E0B] text-black shadow">
                  <Crown size={10} fill="currentColor" />
                </div>
              )}
            </div>

            {/* Nome do Capitão */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <Crown size={12} className={temCapitao ? "text-[#F59E0B]" : "text-slate-500"} fill={temCapitao ? "currentColor" : "none"} />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Capitão
                </span>
              </div>
              <p className={`text-sm font-bold truncate mt-0.5 ${temCapitao ? "text-white font-['Inter']" : "text-slate-500 italic"}`}>
                {time.nome_capitao || 'Não definido'}
              </p>
            </div>
          </div>
        </div>

        {/* Botão de Ação: Gerenciar Elenco */}
        <button
          onClick={() => onManage(time)}
          className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#FF087F] bg-[#FF087F]/5 py-2.5 px-4 text-xs font-black uppercase tracking-wider text-white transition-all hover:bg-[#FF087F] hover:text-black hover:shadow-[0_0_20px_rgba(255,8,127,0.4)] active:scale-[0.98]"
        >
          <span>{isAdmin ? 'Gerenciar Elenco' : 'Ver Elenco'}</span>
          <ArrowRight size={14} />
        </button>
      </div>
    </motion.div>
  );
}
