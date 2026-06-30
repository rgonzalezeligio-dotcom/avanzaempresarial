# Guía paso a paso (para principiantes) — Enviar los 116 mensajes

Esta guía es para hacerlo **en tu computadora**. Sigue los pasos en orden.
Tiempo aproximado: 15–20 minutos la primera vez.

---

## 🪟 WINDOWS

### Paso 1 — Instalar Node.js (una sola vez)
1. Entra a **https://nodejs.org**
2. Descarga el botón que dice **"LTS"** (es la versión recomendada).
3. Abre el archivo descargado y dale **Siguiente → Siguiente → Instalar**
   (acepta todo lo que viene por defecto). Al final, **Finalizar**.

> Para comprobar que quedó: presiona la tecla **Windows**, escribe `cmd`,
> abre "Símbolo del sistema" y escribe `node --version`. Si te muestra algo
> como `v22.x.x`, quedó bien.

### Paso 2 — Descargar el código del proyecto
1. Entra al repositorio en GitHub:
   **https://github.com/rgonzalezeligio-dotcom/avanzaempresarial**
2. Arriba a la izquierda hay un botón que dice **`main`** (es el selector de rama).
   Haz clic y elige la rama: **`claude/whatsapp-connector-research-16sdap`**
3. Haz clic en el botón verde **`Code`** → **`Download ZIP`**.
4. Se descarga un archivo `.zip`. **Descomprímelo** (clic derecho → "Extraer todo").
5. Dentro encontrarás una carpeta llamada **`whatsapp-sender`**. Esa es la que usarás.
   Muévela a un lugar fácil, por ejemplo tu **Escritorio**.

### Paso 3 — Poner tu Excel de contactos
1. Toma el archivo **`contactos.xlsx`** que te envié por aquí.
2. Cópialo **DENTRO** de la carpeta `whatsapp-sender`
   (debe quedar junto a `index.js` y `package.json`).

### Paso 4 — Abrir la terminal en esa carpeta
1. Abre la carpeta `whatsapp-sender` en el Explorador de archivos.
2. Haz clic en la **barra de direcciones** de arriba (donde dice la ruta).
3. Borra lo que haya, escribe **`cmd`** y presiona **Enter**.
   → Se abre una ventana negra (la terminal) ya ubicada en la carpeta. 👍

### Paso 5 — Instalar las dependencias (una sola vez)
En esa ventana negra escribe y presiona Enter:
```
npm install
```
Espera a que termine (1–2 min). Verás que descarga varios paquetes.

### Paso 6 — PROBAR sin enviar (muy recomendado)
```
npm run dry
```
Te debe decir **"Contactos válidos: 116"** y mostrar una vista previa de los
mensajes. **No envía nada todavía.** Si ves los 116, vas bien.

### Paso 7 — ENVIAR de verdad
```
npm start
```
1. Te pregunta si enviar a 116 números → escribe **`SI`** y Enter.
2. **Aparece un código QR en la pantalla.**
3. En tu **celular**: abre WhatsApp → **Configuración** (o Ajustes) →
   **Dispositivos vinculados** → **Vincular un dispositivo** →
   apunta la cámara al QR de la pantalla.
4. Listo: empieza a enviar uno por uno, con pausas. **No cierres la ventana**
   hasta que termine (verás el resumen final).

---

## 🍎 MAC (diferencias)
- **Paso 1:** igual, descarga Node.js LTS desde https://nodejs.org e instálalo.
- **Paso 4:** para abrir la terminal en la carpeta: abre la app **Terminal**,
  escribe `cd ` (con espacio) y **arrastra la carpeta `whatsapp-sender`** a la
  ventana, luego Enter.
- Los comandos (`npm install`, `npm run dry`, `npm start`) son **idénticos**.

---

## ❓ Si algo sale mal
- **`'npm' no se reconoce`** → no quedó instalado Node.js (repite el Paso 1 y
  reinicia la ventana de terminal).
- **`No encuentro el Excel`** → el `contactos.xlsx` no está dentro de la carpeta
  `whatsapp-sender`. Revisa el Paso 3.
- **El QR se vence** → aparece uno nuevo automáticamente; escanéalo rápido.
- **Se cortó a la mitad** → no pasa nada: vuelve a correr `npm start` y NO
  reenvía a quienes ya recibieron (lleva el control en `.enviados.json`).

## ⚠️ Recuerda
- Son 116 personas que no te han escrito → **riesgo de bloqueo del número**.
- Sugerencia: divídelo en 2–3 tandas (cierra y reabre `npm start` otro día).
- Las pausas (8–20 seg) ya están puestas; no las quites.
