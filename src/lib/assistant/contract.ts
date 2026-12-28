import { z } from "zod";

/**
 * What the assistant device (ESP32) sends. The firmware depends on these names
 * and limits, so changes must be agreed with the Arduino side.
 */
export const pairingRequestSchema = z.object({
  codigo: z.string().regex(/^\d{4}$/),
});

export const workSessionRequestSchema = z.object({
  id: z.guid(),
  segundos: z.number().int().min(1).max(86_400),
  /** End of the session in Unix seconds (UTC), when the device knows the time. */
  fim: z.number().int().min(0).max(4_102_444_800).optional(),
  /** Never a reason to refuse a part: a bad value means "Sem projeto". */
  projeto: z.guid().optional().catch(undefined),
});

export const projectRequestSchema = z.object({
  id: z.guid(),
  nome: z.string().trim().min(1).max(30),
});

export const renameProjectRequestSchema = projectRequestSchema;

export const finishProjectRequestSchema = z.object({
  id: z.guid(),
});

export type DeviceErrorCode =
  | "requisicao_invalida"
  | "codigo_invalido"
  | "token_invalido"
  | "projeto_inexistente"
  | "erro_interno";

export function deviceError(code: DeviceErrorCode, status: number) {
  return Response.json({ erro: code }, { status });
}
