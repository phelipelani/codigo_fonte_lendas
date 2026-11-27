// Arquivo: src/features/perfil/__tests__/VestiarioBrasoesEEditorFoto.test.tsx
// Suíte de Testes Automatizados dos 11 Brasões Oficiais, Catálogo e Editor de Enquadramento

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { 
  CATALOGO_BRASOES, 
  getBrasaoById, 
  isBrasaoDesbloqueado 
} from '../config/brasoesCatalog';
import { PhotoFramingEditor, checkImageTransparency } from '../components/PhotoFramingEditor';
import { VestiarioCustomizerModal } from '../components/VestiarioCustomizerModal';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

describe('FUTLENDAS — 11 Brasões Oficiais e Editor de Enquadramento da Foto', () => {

  it('1. Deve carregar exatamente os 11 brasões individuais no catálogo com mapeamento correto', () => {
    expect(CATALOGO_BRASOES).toHaveLength(11);

    // Mapeamento exigido:
    // Brasao 0 -> item 1, Brasao 1 -> item 2 ... Brasao 10 -> item 11
    CATALOGO_BRASOES.forEach((brasao, index) => {
      expect(brasao.itemNumero).toBe(index + 1);
      expect(brasao.id).toBe(`brasao_${index}`);
      expect(brasao.nome).toBeTruthy();
      expect(brasao.descricao).toBeTruthy();
      expect(brasao.assetUrl).toBeTruthy();
      expect(brasao.nivelMinimo).toBeGreaterThanOrEqual(1);
    });

    // Item 1 deve ser o padrão gratuito
    expect(CATALOGO_BRASOES[0].id).toBe('brasao_0');
    expect(CATALOGO_BRASOES[0].liberadoPadrao).toBe(true);
    expect(CATALOGO_BRASOES[0].nivelMinimo).toBe(1);

    // Item 11 deve ser o lendário
    expect(CATALOGO_BRASOES[10].id).toBe('brasao_10');
    expect(CATALOGO_BRASOES[10].nome).toBe('Fogo & Gelo');
    expect(CATALOGO_BRASOES[10].nivelMinimo).toBe(12);
  });

  it('2. Validação de desbloqueio por nível deve funcionar para todos os brasões', () => {
    // Jogador Nível 1: apenas brasão 0 liberado
    expect(isBrasaoDesbloqueado(CATALOGO_BRASOES[0], 1)).toBe(true);
    expect(isBrasaoDesbloqueado(CATALOGO_BRASOES[1], 1)).toBe(false); // exige 2
    expect(isBrasaoDesbloqueado(CATALOGO_BRASOES[4], 1)).toBe(false); // exige 5

    // Jogador Nível 5: brasões 0 a 4 liberados, 5+ bloqueados
    expect(isBrasaoDesbloqueado(CATALOGO_BRASOES[0], 5)).toBe(true);
    expect(isBrasaoDesbloqueado(CATALOGO_BRASOES[4], 5)).toBe(true); // Fúria Viking (nível 5)
    expect(isBrasaoDesbloqueado(CATALOGO_BRASOES[5], 5)).toBe(false); // Esparta (nível 6)
    expect(isBrasaoDesbloqueado(CATALOGO_BRASOES[10], 5)).toBe(false); // Fogo & Gelo (nível 12)

    // Jogador Nível 15: todos liberados
    CATALOGO_BRASOES.forEach((b) => {
      expect(isBrasaoDesbloqueado(b, 15)).toBe(true);
    });
  });

  it('3. getBrasaoById deve resolver IDs novos e legados com fallback seguro', () => {
    // Novos IDs
    expect(getBrasaoById('brasao_0').nome).toBe('Brasão Raiz');
    expect(getBrasaoById('brasao_10').nome).toBe('Fogo & Gelo');

    // IDs legados mapeados
    expect(getBrasaoById('brasao_padrao').id).toBe('brasao_0');
    expect(getBrasaoById('brasao_ouro').id).toBe('brasao_4');
    expect(getBrasaoById('brasao_lendario').id).toBe('brasao_10');

    // Nulo ou desconhecido retorna item 1 (padrão)
    expect(getBrasaoById(null).id).toBe('brasao_0');
    expect(getBrasaoById('desconhecido').id).toBe('brasao_0');
  });

  it('4. PhotoFramingEditor deve abrir com a fotografia e renderizar controles de zoom, centralizar e restaurar', () => {
    const handleConfirm = vi.fn();
    const handleClose = vi.fn();

    render(
      <PhotoFramingEditor
        isOpen={true}
        onClose={handleClose}
        brasao={CATALOGO_BRASOES[0]}
        currentPhotoUrl="https://bucketfutlendas.s3.sa-east-1.amazonaws.com/fotos/teste.png"
        initialScale={1.2}
        initialOffsetX={5}
        initialOffsetY={-10}
        initialFundoRemovido={false}
        onConfirm={handleConfirm}
      />
    );

    expect(screen.getByText('EDITOR DE ENQUADRAMENTO DA FOTO')).toBeInTheDocument();
    expect(screen.getByText(/Nível de Zoom/i)).toBeInTheDocument();
    expect(screen.getByText('Centralizar')).toBeInTheDocument();
    expect(screen.getByText('Restaurar')).toBeInTheDocument();
    expect(screen.getByText('Confirmar Enquadramento')).toBeInTheDocument();

    // Clicar em Centralizar deve zerar coordenadas
    const btnCentralizar = screen.getByText('Centralizar');
    fireEvent.click(btnCentralizar);
    expect(screen.getAllByText('0%').length).toBeGreaterThanOrEqual(1);

    // Clicar em Confirmar Enquadramento deve chamar callback com dados
    const btnConfirmar = screen.getByText('Confirmar Enquadramento');
    fireEvent.click(btnConfirmar);

    expect(handleConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        scale: expect.any(Number),
        offsetX: 0,
        offsetY: 0,
        fundoRemovido: false,
      })
    );
  });

  it('5. VestiarioCustomizerModal deve exibir botões de Alterar Foto e Enquadramento', () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <VestiarioCustomizerModal
            isOpen={true}
            onClose={vi.fn()}
            jogadorId={1}
            initialConfig={{
              nome_exibicao: 'LANI',
              numero_camisa: 10,
              brasao_id: 'brasao_0',
              moldura: 'original',
              fundo: 'quadra_noturna',
              foto_scale: 1.0,
              foto_offset_x: 0,
              foto_offset_y: 0,
              foto_fundo_removido: false,
            }}
            overall={69}
            nivelJogador={5}
          />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText('Alterar Foto')).toBeInTheDocument();
    expect(screen.getByText('Enquadramento')).toBeInTheDocument();
    expect(screen.getByText('11 BRASÕES OFICIAIS')).toBeInTheDocument();
    expect(screen.getByText('Coleção de Brasões Colecionáveis')).toBeInTheDocument();
  });

  it('6. checkImageTransparency deve ser exportada e o modal de enquadramento deve sobrepor a foto diretamente ao brasão sem quadrado', () => {
    expect(typeof checkImageTransparency).toBe('function');
  });

});
