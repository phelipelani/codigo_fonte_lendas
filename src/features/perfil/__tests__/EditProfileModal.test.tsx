import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EditProfileModal from '../components/EditProfileModal';
import api from '@/api';

vi.mock('@/api', () => ({
  default: {
    post: vi.fn(),
  },
}));

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

describe('EditProfileModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renderiza nome e foto atuais e aplica acc no botão Salvar', () => {
    render(
      <EditProfileModal
        acc="#FFD700"
        editNome="Lani"
        setEditNome={vi.fn()}
        editFoto="https://cdn.futlendas.com/lani.png"
        setEditFoto={vi.fn()}
        onClose={vi.fn()}
        onSave={vi.fn()}
        isPending={false}
      />,
    );

    const inputNome = screen.getByPlaceholderText('Seu nome no FutLendas') as HTMLInputElement;
    expect(inputNome.value).toBe('Lani');

    const img = screen.getByAltText('Lani') as HTMLImageElement;
    expect(img.src).toContain('https://cdn.futlendas.com/lani.png');

    const saveBtn = screen.getByRole('button', { name: 'Salvar' });
    expect(saveBtn.style.background).toMatch(/#FFD700/i);
  });

  it('envia foto para /upload/foto, atualiza setEditFoto sem erro e chama onSave', async () => {
    const setEditFoto = vi.fn();
    const setEditNome = vi.fn();
    const onSave = vi.fn();

    (api.post as any).mockResolvedValueOnce({
      data: { url: 'https://cdn.futlendas.com/nova-foto.jpg' },
    });

    const { container } = render(
      <EditProfileModal
        acc="#FF087F"
        editNome="Lani"
        setEditNome={setEditNome}
        editFoto=""
        setEditFoto={setEditFoto}
        onClose={vi.fn()}
        onSave={onSave}
        isPending={false}
      />,
    );

    const fileInput = container.querySelector('#upload-foto-perfil') as HTMLInputElement;
    const file = new File(['img-bytes'], 'perfil.png', { type: 'image/png' });

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/upload/foto', expect.any(FormData));
      expect(setEditFoto).toHaveBeenCalledWith('https://cdn.futlendas.com/nova-foto.jpg');
    });

    fireEvent.change(screen.getByPlaceholderText('Seu nome no FutLendas'), {
      target: { value: 'Lani Oficial' },
    });
    expect(setEditNome).toHaveBeenCalledWith('Lani Oficial');

    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('mantém compatibilidade com aliases legados nome/fotoUrl/onChangeNome/onChangeFoto', async () => {
    const onChangeFoto = vi.fn();
    const onChangeNome = vi.fn();

    (api.post as any).mockResolvedValueOnce({
      data: { foto_url: 'https://cdn.futlendas.com/legacy.jpg' },
    });

    const { container } = render(
      <EditProfileModal
        isOpen={true}
        nome="Legado"
        fotoUrl="https://cdn.futlendas.com/old.jpg"
        onChangeNome={onChangeNome}
        onChangeFoto={onChangeFoto}
        onClose={vi.fn()}
        onSave={vi.fn()}
        isPending={false}
      />,
    );

    expect((screen.getByPlaceholderText('Seu nome no FutLendas') as HTMLInputElement).value).toBe('Legado');
    expect((screen.getByAltText('Legado') as HTMLImageElement).src).toContain('old.jpg');

    const fileInput = container.querySelector('#upload-foto-perfil') as HTMLInputElement;
    const file = new File(['img'], 'foto.jpg', { type: 'image/jpeg' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(onChangeFoto).toHaveBeenCalledWith('https://cdn.futlendas.com/legacy.jpg');
    });
  });
});
