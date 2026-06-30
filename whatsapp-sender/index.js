/**
 * Envío de mensajes personalizados de WhatsApp desde un Excel.
 *
 * Conector: Baileys (no oficial). Te conectas escaneando un QR con tu WhatsApp.
 *
 * Uso:
 *   node index.js                      -> lee ./contactos.xlsx y envía
 *   node index.js ruta/al/archivo.xlsx -> usa otro Excel
 *   node index.js --dry-run            -> simula sin enviar (recomendado la 1ª vez)
 *
 * El Excel debe tener encabezados en la primera fila. Columnas reconocidas
 * para el número de teléfono (cualquiera de estas): numero, telefono, phone,
 * celular, whatsapp, movil. El resto de columnas se pueden usar como variables
 * dentro de la plantilla del mensaje con la sintaxis {{nombreColumna}}.
 *
 * Si existe una columna llamada "mensaje", se envía ese texto tal cual (ya
 * personalizado por fila) y se ignora la plantilla MENSAJE_PLANTILLA.
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const xlsx = require('xlsx');
const qrcode = require('qrcode-terminal');
const pino = require('pino');
const { Boom } = require('@hapi/boom');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  DisconnectReason,
} = require('baileys');

// ───────────────────────── CONFIGURACIÓN ─────────────────────────

// Código de país por defecto para números que vengan sin lada internacional.
// 57 = Colombia. Cámbialo si tus números son de otro país (52 México, 34 España,
// 54 Argentina, 51 Perú, 56 Chile, 1 USA/Canadá, etc.).
const CODIGO_PAIS = '57';

// Plantilla usada SOLO si el Excel no trae una columna "mensaje".
// Usa {{columna}} para insertar datos de cada fila. El Excel contactos.xlsx
// trae las columnas: numero | titulo | nombre | municipio | partido
const MENSAJE_PLANTILLA =
  '{{titulo}} {{nombre}}, alcalde(sa) de {{municipio}}, reciba un cordial saludo de parte de Avanza Empresarial. ' +
  'Nos gustaría compartirle información de su interés. Quedamos atentos.';

// Pausa aleatoria entre mensajes (milisegundos). Mandar muy rápido aumenta el
// riesgo de bloqueo. 8–20 segundos es un rango prudente para una sola tanda.
const PAUSA_MIN_MS = 8000;
const PAUSA_MAX_MS = 20000;

// ──────────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
const DRY_RUN = args.includes('--dry-run');
const archivoExcel = path.resolve(
  args.find((a) => !a.startsWith('--')) || 'contactos.xlsx'
);

const COLUMNAS_TELEFONO = ['numero', 'número', 'telefono', 'teléfono', 'phone', 'celular', 'whatsapp', 'movil', 'móvil'];

const REPORTE = path.resolve('reporte-envios.csv');
const ENVIADOS = path.resolve('.enviados.json'); // para no repetir números si reanudas

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const aleatorio = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

function log(msg) {
  const t = new Date().toISOString().slice(11, 19);
  console.log(`[${t}] ${msg}`);
}

// Convierte el valor de la celda a un número en formato internacional sin "+".
function normalizarNumero(valor) {
  if (valor === undefined || valor === null) return null;
  let s = String(valor).trim();
  if (!s) return null;
  // Quita todo lo que no sea dígito (espacios, +, -, paréntesis, etc.)
  s = s.replace(/[^\d]/g, '');
  if (!s) return null;
  // Quita ceros iniciales de marcación nacional
  s = s.replace(/^0+/, '');
  // Si no parece traer código de país, anteponemos el de CONFIG.
  if (s.length <= 10) {
    s = CODIGO_PAIS + s;
  }
  return s;
}

function rellenarPlantilla(plantilla, fila) {
  return plantilla.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, clave) => {
    const k = String(clave).trim().toLowerCase();
    for (const campo of Object.keys(fila)) {
      if (campo.trim().toLowerCase() === k) {
        const v = fila[campo];
        return v === undefined || v === null ? '' : String(v);
      }
    }
    return '';
  }).trim();
}

function leerContactos(ruta) {
  if (!fs.existsSync(ruta)) {
    console.error(`\n❌ No encuentro el Excel: ${ruta}`);
    console.error('   Coloca tu archivo o pásalo como argumento: node index.js mi-archivo.xlsx\n');
    process.exit(1);
  }
  const wb = xlsx.readFile(ruta);
  const hoja = wb.Sheets[wb.SheetNames[0]];
  const filas = xlsx.utils.sheet_to_json(hoja, { defval: '' });

  const contactos = [];
  const errores = [];
  filas.forEach((fila, i) => {
    // Localiza la columna de teléfono
    let colTel = null;
    for (const campo of Object.keys(fila)) {
      if (COLUMNAS_TELEFONO.includes(campo.trim().toLowerCase())) {
        colTel = campo;
        break;
      }
    }
    const numero = normalizarNumero(colTel ? fila[colTel] : null);
    if (!numero) {
      errores.push({ fila: i + 2, motivo: 'número vacío o inválido', datos: fila });
      return;
    }
    // ¿Mensaje por fila o plantilla?
    let mensaje = null;
    for (const campo of Object.keys(fila)) {
      if (campo.trim().toLowerCase() === 'mensaje') {
        mensaje = String(fila[campo] || '').trim();
        break;
      }
    }
    if (!mensaje) mensaje = rellenarPlantilla(MENSAJE_PLANTILLA, fila);
    if (!mensaje) {
      errores.push({ fila: i + 2, motivo: 'mensaje vacío', datos: fila });
      return;
    }
    contactos.push({ fila: i + 2, numero, mensaje });
  });
  return { contactos, errores };
}

function cargarEnviados() {
  try {
    return new Set(JSON.parse(fs.readFileSync(ENVIADOS, 'utf8')));
  } catch {
    return new Set();
  }
}
function guardarEnviados(set) {
  fs.writeFileSync(ENVIADOS, JSON.stringify([...set], null, 0));
}
function anotarReporte(linea) {
  const existe = fs.existsSync(REPORTE);
  if (!existe) fs.writeFileSync(REPORTE, 'fecha,numero,estado,detalle\n');
  fs.appendFileSync(REPORTE, linea + '\n');
}

async function enviarTodo(sock, contactos) {
  const yaEnviados = cargarEnviados();
  let ok = 0, fallo = 0, saltados = 0;

  for (let i = 0; i < contactos.length; i++) {
    const c = contactos[i];
    const progreso = `(${i + 1}/${contactos.length})`;

    if (yaEnviados.has(c.numero)) {
      saltados++;
      log(`${progreso} ⏭️  ${c.numero} ya estaba enviado, lo salto`);
      continue;
    }

    const jid = `${c.numero}@s.whatsapp.net`;

    try {
      // Verifica que el número tenga WhatsApp
      const [info] = await sock.onWhatsApp(c.numero);
      if (!info || !info.exists) {
        fallo++;
        log(`${progreso} ⚠️  ${c.numero} NO tiene WhatsApp, lo salto`);
        anotarReporte(`${new Date().toISOString()},${c.numero},sin_whatsapp,fila ${c.fila}`);
        continue;
      }

      if (DRY_RUN) {
        log(`${progreso} 🧪 [SIMULACIÓN] enviaría a ${c.numero}: "${c.mensaje.slice(0, 60)}${c.mensaje.length > 60 ? '…' : ''}"`);
        ok++;
        continue;
      }

      await sock.sendMessage(info.jid || jid, { text: c.mensaje });
      yaEnviados.add(c.numero);
      guardarEnviados(yaEnviados);
      ok++;
      log(`${progreso} ✅ Enviado a ${c.numero}`);
      anotarReporte(`${new Date().toISOString()},${c.numero},enviado,fila ${c.fila}`);
    } catch (e) {
      fallo++;
      log(`${progreso} ❌ Error con ${c.numero}: ${e.message}`);
      anotarReporte(`${new Date().toISOString()},${c.numero},error,"${String(e.message).replace(/"/g, "'")}"`);
    }

    // Pausa anti-bloqueo (no hace falta tras el último)
    if (i < contactos.length - 1 && !DRY_RUN) {
      const pausa = aleatorio(PAUSA_MIN_MS, PAUSA_MAX_MS);
      log(`     ⏳ esperando ${(pausa / 1000).toFixed(0)}s…`);
      await sleep(pausa);
    }
  }

  log('────────────────────────────────────────');
  log(`RESUMEN  ✅ ${ok} enviados   ❌ ${fallo} fallidos   ⏭️ ${saltados} saltados`);
  if (!DRY_RUN) log(`Reporte detallado: ${REPORTE}`);
}

function preguntar(texto) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((res) => rl.question(texto, (r) => { rl.close(); res(r.trim()); }));
}

async function main() {
  log(`Archivo Excel: ${archivoExcel}`);
  if (DRY_RUN) log('MODO SIMULACIÓN (--dry-run): no se enviará ningún mensaje.');

  const { contactos, errores } = leerContactos(archivoExcel);
  log(`Contactos válidos: ${contactos.length}`);
  if (errores.length) {
    log(`Filas con problemas: ${errores.length}`);
    errores.slice(0, 10).forEach((e) => log(`   - fila ${e.fila}: ${e.motivo}`));
    if (errores.length > 10) log(`   …y ${errores.length - 10} más`);
  }
  if (!contactos.length) {
    log('No hay contactos válidos para enviar. Revisa el Excel.');
    process.exit(1);
  }

  // Vista previa
  log('Vista previa de los primeros 3:');
  contactos.slice(0, 3).forEach((c) =>
    log(`   ${c.numero} -> "${c.mensaje.slice(0, 70)}${c.mensaje.length > 70 ? '…' : ''}"`)
  );

  // En simulación NO conectamos a WhatsApp: solo mostramos lo que se enviaría.
  if (DRY_RUN) {
    log('────────────────────────────────────────');
    contactos.forEach((c, i) =>
      log(`🧪 (${i + 1}/${contactos.length}) enviaría a ${c.numero}: "${c.mensaje.slice(0, 60)}${c.mensaje.length > 60 ? '…' : ''}"`)
    );
    log('────────────────────────────────────────');
    log(`SIMULACIÓN OK: ${contactos.length} mensajes listos. Quita --dry-run para enviar de verdad.`);
    process.exit(0);
  }

  const r = await preguntar(`\n¿Conectar WhatsApp y enviar a ${contactos.length} números? (escribe SI): `);
  if (r.toLowerCase() !== 'si' && r.toLowerCase() !== 'sí') {
    log('Cancelado por el usuario.');
    process.exit(0);
  }

  // ── Conexión Baileys ──
  const { state, saveCreds } = await useMultiFileAuthState('auth_info');
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    browser: ['Avanza Empresarial', 'Chrome', '1.0.0'],
  });

  sock.ev.on('creds.update', saveCreds);

  let yaEnvie = false;
  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log('\n📲 Escanea este QR con WhatsApp > Dispositivos vinculados > Vincular dispositivo:\n');
      qrcode.generate(qr, { small: true });
    }

    if (connection === 'open') {
      log('✅ Conectado a WhatsApp.');
      if (!yaEnvie) {
        yaEnvie = true;
        try {
          await enviarTodo(sock, contactos);
        } catch (e) {
          log(`Error durante el envío: ${e.message}`);
        } finally {
          log('Proceso terminado. Cerrando…');
          await sleep(1500);
          process.exit(0);
        }
      }
    }

    if (connection === 'close') {
      const code = new Boom(lastDisconnect?.error)?.output?.statusCode;
      const reconectar = code !== DisconnectReason.loggedOut;
      log(`Conexión cerrada (código ${code}). ${reconectar ? 'Reintentando…' : 'Sesión cerrada, borra la carpeta auth_info para re-vincular.'}`);
      if (reconectar && !yaEnvie) {
        main().catch((e) => log(`Error al reconectar: ${e.message}`));
      }
    }
  });
}

main().catch((e) => {
  console.error('Error fatal:', e);
  process.exit(1);
});
