// Arquivo: src/features/auth/schemas/cadastro.schema.ts
import { z } from "zod";

export const cadastroSchema = z
  .object({
    nome: z
      .string()
      .trim()
      .min(1, "Informe seu nome")
      .min(2, "Nome deve ter pelo menos 2 caracteres"),
    email: z
      .string()
      .trim()
      .min(1, "Informe seu e-mail")
      .email("Informe um e-mail válido"),
    username: z
      .string()
      .trim()
      .optional()
      .refine(
        (val) => !val || (val.length >= 3 && /^[a-zA-Z0-9._-]+$/.test(val)),
        "Usuário deve ter ao menos 3 caracteres (letras, números, ., _ ou -)"
      ),
    whatsapp: z
      .string()
      .trim()
      .optional()
      .refine(
        (val) => !val || val.replace(/\D/g, "").length >= 10,
        "Informe um WhatsApp com DDD válido"
      ),
    password: z
      .string()
      .min(1, "A senha é obrigatória")
      .min(6, "A senha deve possuir no mínimo 6 caracteres"),
    confirmPassword: z.string().min(1, "Confirme sua senha"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "As senhas não coincidem",
    path: ["confirmPassword"],
  });

export type CadastroFormData = z.infer<typeof cadastroSchema>;
