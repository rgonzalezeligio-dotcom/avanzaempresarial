# WhatsApp Sender (Baileys) — Avanza Empresarial

Envía **mensajes personalizados de WhatsApp desde un Excel**, recorriendo cada
número y enviando un texto distinto por fila. Usa **Baileys**, el conector
no oficial más sólido y mantenido (se conecta por WebSocket, sin navegador).

> ⚠️ **Importante (léelo).** Baileys NO es oficial de WhatsApp. Enviar muchos
> mensajes a números que no te han escrito puede hacer que **Meta bloquee tu
> número**. Para una tanda controlada (como tus 116) suele aguantar si vas con
> pausas, pero **úsalo bajo tu responsabilidad** y de preferencia con un número
> que no te importe arriesgar. Si necesitas algo 100% confiable y sin riesgo de
> bloqueo, la vía correcta es la **API oficial de WhatsApp Cloud (Meta)**.

## 1. Requisitos

- Node.js 18 o superior (probado en Node 22).
- Un teléfono con WhatsApp para escanear el QR y vincular el dispositivo.

## 2. Instalación

```bash
cd whatsapp-sender
npm install
```

## 3. Prepara tu Excel

Crea un archivo `contactos.xlsx` (o usa otro nombre y pásalo como argumento).
La **primera fila** son los encabezados. Necesitas una columna con el número
(se reconoce: `numero`, `telefono`, `phone`, `celular`, `whatsapp`, `movil`).

Tienes **dos formas** de definir el mensaje:

**Opción A — Plantilla con variables** (recomendada). El mensaje sale de
`MENSAJE_PLANTILLA` en `index.js`, y `{{columna}}` se reemplaza con los datos
de cada fila:

| numero        | nombre  | texto                          |
|---------------|---------|--------------------------------|
| 5512345678    | Ana     | Tu cita es el lunes a las 10am |
| 525587654321  | Carlos  | Ya está listo tu reporte       |

Con la plantilla `Hola {{nombre}}, ... {{texto}}` Ana recibe
"Hola Ana, ... Tu cita es el lunes a las 10am".

**Opción B — Mensaje completo por fila.** Si agregas una columna `mensaje`,
se envía ese texto tal cual (ignora la plantilla):

| numero      | mensaje                                  |
|-------------|------------------------------------------|
| 5512345678  | Hola Ana, tu cita es el lunes a las 10am |

Hay un ejemplo en `contactos.ejemplo.xlsx`.

### Formato de los números
- Pueden ir con o sin `+`, espacios o guiones; el script los limpia.
- Si un número viene **sin código de país** (10 dígitos), se le antepone el de
  `CODIGO_PAIS` en `index.js` (por defecto **52 = México**). Cámbialo si tus
  números son de otro país.

## 4. Configuración (arriba de `index.js`)

| Variable             | Para qué sirve                                            |
|----------------------|-----------------------------------------------------------|
| `CODIGO_PAIS`        | Lada internacional por defecto (52 MX, 34 ES, 57 CO, …).  |
| `MENSAJE_PLANTILLA`  | Texto base con `{{variables}}` (Opción A).                |
| `PAUSA_MIN_MS` / `PAUSA_MAX_MS` | Pausa aleatoria entre envíos (anti-bloqueo).   |

## 5. Probar SIN enviar (muy recomendado la primera vez)

```bash
npm run dry        # o: node index.js --dry-run
```

Te muestra cuántos contactos válidos hay y una vista previa de los mensajes,
**sin enviar nada y sin conectar WhatsApp**.

## 6. Enviar de verdad

```bash
npm start          # o: node index.js
# para otro archivo:  node index.js ruta/al/archivo.xlsx
```

1. Te muestra la vista previa y pide confirmación (escribe `SI`).
2. Aparece un **QR** en la terminal. Ábrelo desde tu teléfono:
   **WhatsApp → Dispositivos vinculados → Vincular un dispositivo**.
3. Empieza a enviar, con pausas entre cada mensaje.

## 7. Seguridad y reanudación

- La sesión queda guardada en `auth_info/` (no la subas a git; ya está en
  `.gitignore`). La próxima vez no tendrás que escanear el QR de nuevo.
- Cada número enviado se registra en `.enviados.json`. Si el proceso se corta
  y lo vuelves a correr, **no reenvía** a quien ya recibió el mensaje.
- Se genera `reporte-envios.csv` con el resultado de cada número.

## 8. Consejos para reducir el riesgo de bloqueo

- No mandes a números totalmente fríos si puedes evitarlo.
- Mantén las pausas (8–20 s) o súbelas si es tu primer envío con ese número.
- Escribe mensajes que no parezcan spam ni idénticos en masa (la
  personalización ayuda).
- Para 116 mensajes, considera partirlos en 2–3 tandas en distintos momentos.
