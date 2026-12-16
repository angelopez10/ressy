import 'server-only';

/**
 * Config de Paddle (suscripciones a los planes de Ressy). Si falta algo, el billing
 * se reporta "no configurado" y la UI no ofrece cambiar de plan.
 *
 * - PADDLE_API_KEY: secreto de servidor.
 * - PADDLE_WEBHOOK_SECRET: secreto del destino de notificaciones.
 * - NEXT_PUBLIC_PADDLE_CLIENT_TOKEN: token de cliente para Paddle.js. Es público por
 *   diseño; no sirve para llamar a la API.
 *
 * Sandbox o producción se deduce de la propia API key, así no puede quedar una
 * key de un ambiente apuntando al otro.
 */
export interface PaddleConfig {
  apiKey: string;
  webhookSecret: string;
  apiUrl: string;
}

export function getPaddleConfig(): PaddleConfig | null {
  const apiKey = process.env.PADDLE_API_KEY;
  const webhookSecret = process.env.PADDLE_WEBHOOK_SECRET;
  if (!apiKey || !webhookSecret || !process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN) return null;
  return {
    apiKey,
    webhookSecret,
    apiUrl: apiKey.includes('_sdbx') ? 'https://sandbox-api.paddle.com' : 'https://api.paddle.com',
  };
}
