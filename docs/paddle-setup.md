# Paddle: cobro de los planes de Ressy

Paddle cobra las suscripciones de los negocios a Ressy, en USD y en todo el mundo. No cobra
anticipos de los clientes finales: sus reglas no lo permiten (ver el final).

Verificado contra la documentación de Paddle el 2026-12-15.

## 1. Sandbox

1. Crear una cuenta en <https://sandbox-vendors.paddle.com>.
2. **Developer tools → Authentication**: crear una API key con permisos de lectura y escritura
   en Transactions y Subscriptions, y un client-side token.
3. **Checkout → Checkout settings → Default payment link**: `http://localhost:3000/checkout`.
   Sin esto Paddle rechaza toda transacción (`transaction_default_checkout_url_not_set`).
4. **Developer tools → Notifications**: crear un destino a
   `https://<tu-túnel>/api/payments/paddle/webhook` con todos los eventos `subscription.*`.
   Copiar el secreto.

No hay que crear productos ni precios: cada cobro lleva el precio de `lib/plans/config.ts`.

## 2. Variables de entorno

```bash
PADDLE_API_KEY=pdl_sdbx_apikey_...          # producción: pdl_live_apikey_...
PADDLE_WEBHOOK_SECRET=pdl_ntfset_...
NEXT_PUBLIC_PADDLE_CLIENT_TOKEN=test_...    # producción: live_...
RESSY_TOKEN_KEY=                            # openssl rand -base64 32
```

El ambiente se deduce de la API key y del token; no hay una variable aparte.

`RESSY_TOKEN_KEY` cifra los tokens de Google Calendar. Si ya existe `RESSY_MP_TOKEN_KEY`, se
puede renombrar conservando **el mismo valor**; con otro, las cuentas ya conectadas dejan de
funcionar.

Las API keys de Paddle vencen (90 días por defecto, un año como máximo): agendar la rotación.

Ya no se usan: `MP_CLIENT_ID`, `MP_CLIENT_SECRET`, `MP_WEBHOOK_SECRET`, `MP_ACCESS_TOKEN`,
`MP_TEST_PAYER_EMAIL`, `MP_SANDBOX`, `RESSY_USD_PER_CLP`.

## 3. Base de datos

Aplicar `supabase/migrations/20261215120000_worldwide_paddle.sql` junto con el deploy: cambia la
firma de dos funciones del panel de admin.

## 4. Qué probar

- Contratar desde el onboarding y desde Mejorar plan (tarjeta `4242 4242 4242 4242`).
- Cerrar el checkout sin pagar.
- Cambiar de plan con una suscripción activa: cobra la diferencia, sin abrir otro checkout.
- Sumar un profesional extra en Studio.
- Cancelar, y elegir otro plan antes de que termine el período.

## 5. Producción

Paddle revisa el sitio antes de habilitar cobros. Pide, accesibles desde la navegación:
términos y condiciones (con la razón social), política de reembolsos, política de privacidad y
precios. Cada dominio se aprueba por separado, y el default payment link debe estar en uno
aprobado.

## Por qué no sirve para anticipos

Paddle es el vendedor ante quien paga y le liquida solo a Ressy. Su política de uso excluye los
servicios prestados por personas y los productos que permiten a terceros vender a sus clientes
(<https://www.paddle.com/help/start/intro-to-paddle/what-am-i-not-allowed-to-sell-on-paddle>).
Además, Ressy recibiría dinero de los negocios, algo que CLAUDE.md §3 prohíbe.
