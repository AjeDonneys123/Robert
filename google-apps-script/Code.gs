const ROOT_FOLDER_NAME = 'Cumpleaños Robert';
const TRIBUTES_SHEET_NAME = 'Mensajes y canciones';
const RSVP_SHEET_NAME = 'Confirmaciones de asistencia';
const WA_STATE_FILE_NAME = 'wa-list-state.json';

/**
 * Ejecuta esta función una vez desde el editor de Apps Script si deseas
 * crear inmediatamente la hoja "Confirmaciones de asistencia" y ver su enlace en el registro.
 */
function crearHojaConfirmaciones() {
  const root = getOrCreateFolder(ROOT_FOLDER_NAME);
  const rsvpSheet = getOrCreateRsvpSheet(root);
  const url = rsvpSheet.getParent().getUrl();
  Logger.log('Hoja de confirmaciones lista: ' + url);
  return url;
}

function doGet() {
  try {
    const root = getOrCreateFolder(ROOT_FOLDER_NAME);
    const submissions = getOrCreateSheet(root);
    const rsvpSheet = getOrCreateRsvpSheet(root);
    const rsvpRows = rsvpSheet.getDataRange().getValues();
    const confirmedGuests = [];
    for (let j = 1; j < rsvpRows.length; j++) {
      const rName = String(rsvpRows[j][1] || '').trim();
      const rAtt = String(rsvpRows[j][2] || '').trim();
      const rGuestId = String(rsvpRows[j][5] || '').trim();
      if (!rName) continue;
      confirmedGuests.push({
        name: rName,
        guestId: rGuestId,
        attendance: rAtt.toLowerCase().indexOf('no ') === 0 ? 'willNotAttend' : 'willAttend'
      });
    }

    const rows = submissions.getDataRange().getValues();
    const tributes = [];

    for (let i = rows.length - 1; i >= 1; i--) {
      const [dateVal, typeVal, nameVal, messageVal, musicVal, fileVal] = rows[i];
      const type = String(typeVal || '').trim().toLowerCase();
      const name = String(nameVal || '').trim();
      const message = String(messageVal || '').trim();
      const musicUrl = String(musicVal || '').trim();
      const fileUrl = String(fileVal || '').trim();

      if (!name) continue;
      if (type === 'rsvp' || message.indexOf('[RSVP:') === 0) continue;

      const photoUrl = toDirectPhotoUrl(fileUrl);
      tributes.push({
        id: 'row-' + i,
        date: dateVal instanceof Date ? dateVal.toISOString() : String(dateVal || ''),
        type: ['foto', 'musica', 'mensaje'].includes(type) ? type : 'mensaje',
        name: name,
        message: message,
        musicUrl: musicUrl,
        photoUrl: photoUrl
      });
    }

    return jsonResponse({
      ok: true,
      service: 'Robert tribute album',
      tributes: tributes,
      confirmedGuests: confirmedGuests,
      waListState: readWaListState(root)
    });
  } catch (error) {
    console.error(error);
    return jsonResponse({ ok: false, error: error.message, tributes: [] });
  }
}

function doPost(event) {
  try {
    const payload = JSON.parse(event.postData.contents || '{}');
    validatePayload(payload);

    const root = getOrCreateFolder(ROOT_FOLDER_NAME);

    // 0) Sincronización compartida de la lista WhatsApp (eliminar / agregar / editar / enviados para todos)
    if (payload.type === 'wa_list_sync') {
      const lock = LockService.getScriptLock();
      lock.waitLock(10000);
      try {
        const waState = readWaListState(root);
        const action = String(payload.action || '');

        if (action === 'delete') {
          const ids = Array.isArray(payload.ids) ? payload.ids.map(String) : [];
          const idSet = {};
          ids.forEach(function (id) { idSet[id] = true; });

          waState.customGuests = (waState.customGuests || []).filter(function (g) {
            return !idSet[String(g.id)];
          });
          const deletedMap = {};
          (waState.deletedIds || []).forEach(function (id) { deletedMap[String(id)] = true; });
          ids.forEach(function (id) {
            if (id.indexOf('custom-') !== 0) deletedMap[id] = true;
            if (waState.overrides) delete waState.overrides[id];
            if (waState.sendLog) delete waState.sendLog[id];
          });
          waState.deletedIds = Object.keys(deletedMap);
        } else if (action === 'add') {
          const incoming = Array.isArray(payload.guests) ? payload.guests : [];
          const existingMap = {};
          (waState.customGuests || []).forEach(function (g) { existingMap[String(g.id)] = true; });
          incoming.forEach(function (g) {
            if (!g || !g.id || !g.name || existingMap[String(g.id)]) return;
            waState.customGuests.unshift(g);
            existingMap[String(g.id)] = true;
          });
        } else if (action === 'update') {
          const id = String(payload.id || '');
          const field = String(payload.field || '');
          if (id && field) {
            let updatedCustom = false;
            (waState.customGuests || []).forEach(function (g) {
              if (String(g.id) === id) {
                g[field] = payload.value;
                updatedCustom = true;
              }
            });
            if (!updatedCustom) {
              if (!waState.overrides) waState.overrides = {};
              if (!waState.overrides[id]) waState.overrides[id] = {};
              waState.overrides[id][field] = payload.value;
            }
          }
        } else if (action === 'mark_sent') {
          const id = String(payload.id || '');
          if (id && payload.entry) {
            if (!waState.sendLog) waState.sendLog = {};
            waState.sendLog[id] = payload.entry;
          }
        } else if (action === 'reset_log') {
          waState.sendLog = {};
        }

        waState.updatedAt = new Date().toISOString();
        writeWaListState(root, waState);
        return jsonResponse({ ok: true, waListState: waState });
      } finally {
        lock.releaseLock();
      }
    }

    // 1) Confirmación de asistencia -> hoja dedicada "Confirmaciones de asistencia" (sin duplicados)
    if (payload.type === 'rsvp') {
      const rsvpSheet = getOrCreateRsvpSheet(root);
      const guestName = clean(payload.name);
      const guestId = clean(payload.guestId || '');
      const normName = normalizeKey(guestName);
      const normId = guestId.toLowerCase();

      const existingRows = rsvpSheet.getDataRange().getValues();
      for (let i = 1; i < existingRows.length; i++) {
        const rowName = normalizeKey(existingRows[i][1]);
        const rowId = String(existingRows[i][5] || '').trim().toLowerCase();
        if ((normId && rowId && rowId === normId) || (normName && rowName && rowName === normName)) {
          return jsonResponse({ ok: true, duplicate: true, savedTo: RSVP_SHEET_NAME });
        }
      }

      const willAttend = payload.attendance !== 'willNotAttend';
      const attendanceText = willAttend ? 'Sí asistirá' : 'No podrá asistir';
      const parsedGuests = willAttend ? parseGuestsCount(payload.guests) : 0;

      rsvpSheet.appendRow([
        new Date(),
        guestName,
        attendanceText,
        parsedGuests,
        clean(payload.note || payload.message),
        guestId
      ]);

      return jsonResponse({ ok: true, savedTo: RSVP_SHEET_NAME });
    }

    // 2) Homenajes (foto / música / mensaje) -> carpeta "Fotos de invitados" + hoja "Mensajes y canciones"
    const uploads = getOrCreateChildFolder(root, 'Fotos de invitados');
    const submissions = getOrCreateSheet(root);
    let fileUrl = '';

    if (payload.fileData) {
      const bytes = Utilities.base64Decode(payload.fileData);
      const blob = Utilities.newBlob(bytes, payload.mimeType, sanitizeFileName(payload.fileName));
      const file = uploads.createFile(blob);
      try {
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      } catch (shareErr) {
        console.warn('No se pudo compartir la foto públicamente:', shareErr);
      }
      fileUrl = 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1000';
    }

    submissions.appendRow([
      new Date(),
      payload.type,
      clean(payload.name),
      clean(payload.message),
      clean(payload.musicUrl),
      fileUrl
    ]);

    return jsonResponse({ ok: true, photoUrl: fileUrl });
  } catch (error) {
    console.error(error);
    return jsonResponse({ ok: false, error: error.message });
  }
}

function parseGuestsCount(value) {
  const raw = String(value || '1').trim();
  const num = parseInt(raw, 10);
  if (raw.indexOf('+') !== -1) return raw;
  return isNaN(num) || num < 1 ? 1 : num;
}

function toDirectPhotoUrl(url) {
  if (!url) return '';
  if (url.indexOf('drive.google.com/thumbnail') !== -1) return url;
  const match = url.match(/(?:\/d\/|[?&]id=)([a-zA-Z0-9_-]{15,})/);
  if (!match) return url;
  const fileId = match[1];
  try {
    DriveApp.getFileById(fileId).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    // Ignore if already shared or inaccessible
  }
  return 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w1000';
}

function validatePayload(payload) {
  const validTypes = ['rsvp', 'foto', 'musica', 'mensaje', 'wa_list_sync'];
  if (!validTypes.includes(payload.type)) throw new Error('Tipo de envío no válido');
  if (payload.type === 'wa_list_sync') return;
  if (!payload.name || String(payload.name).length > 80) throw new Error('Nombre no válido');
  if (String(payload.message || payload.note || '').length > 1000) throw new Error('Mensaje demasiado largo');
  if (payload.type === 'rsvp') return;
  if (payload.fileData && payload.fileData.length > 12 * 1024 * 1024) throw new Error('Archivo demasiado grande');
  if (payload.type === 'foto' && !payload.fileData) throw new Error('Falta la fotografía');
  if (payload.fileData && !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(payload.mimeType)) {
    throw new Error('Formato no permitido');
  }
  if (payload.type === 'musica' && !/^https?:\/\//i.test(payload.musicUrl || '')) {
    throw new Error('Enlace de música no válido');
  }
}

function getOrCreateFolder(name) {
  const folders = DriveApp.getFoldersByName(name);
  return folders.hasNext() ? folders.next() : DriveApp.createFolder(name);
}

function getOrCreateChildFolder(parent, name) {
  const folders = parent.getFoldersByName(name);
  return folders.hasNext() ? folders.next() : parent.createFolder(name);
}

function getOrCreateSheet(root) {
  const files = root.getFilesByName(TRIBUTES_SHEET_NAME);
  if (files.hasNext()) return SpreadsheetApp.open(files.next()).getActiveSheet();

  const spreadsheet = SpreadsheetApp.create(TRIBUTES_SHEET_NAME);
  DriveApp.getFileById(spreadsheet.getId()).moveTo(root);
  const sheet = spreadsheet.getActiveSheet();
  sheet.appendRow(['Fecha', 'Tipo', 'Nombre', 'Mensaje', 'Canción', 'Fotografía']);
  sheet.setFrozenRows(1);
  return sheet;
}

function getOrCreateRsvpSheet(root) {
  const files = root.getFilesByName(RSVP_SHEET_NAME);
  if (files.hasNext()) {
    const existingSpreadsheet = SpreadsheetApp.open(files.next());
    return existingSpreadsheet.getSheetByName('Confirmaciones') || existingSpreadsheet.getActiveSheet();
  }

  const spreadsheet = SpreadsheetApp.create(RSVP_SHEET_NAME);
  DriveApp.getFileById(spreadsheet.getId()).moveTo(root);

  const sheet = spreadsheet.getActiveSheet();
  sheet.setName('Confirmaciones');
  sheet.appendRow([
    'Fecha y hora',
    'Nombre y apellido',
    'Asistencia',
    'Número de personas',
    'Dedicatoria / Nota'
  ]);
  sheet.setFrozenRows(1);
  sheet
    .getRange('A1:E1')
    .setBackground('#0a1426')
    .setFontColor('#f8e4a6')
    .setFontWeight('bold')
    .setHorizontalAlignment('center');
  sheet.setColumnWidths(1, 5, 190);
  sheet.setColumnWidth(5, 320);

  // Pestaña Resumen con totales automáticos
  const summary = spreadsheet.insertSheet('Resumen');
  summary.getRange('A1:B1').setValues([['Resumen de asistencia — 65 Años de Robert', 'Total']]);
  summary
    .getRange('A1:B1')
    .setBackground('#0a1426')
    .setFontColor('#f8e4a6')
    .setFontWeight('bold');
  summary.getRange('A2:B5').setValues([
    ['Total de respuestas recibidas', '=COUNTA(Confirmaciones!B2:B)'],
    ['Confirmaron que SÍ asisten', '=COUNTIF(Confirmaciones!C2:C,"Sí asistirá")'],
    ['Indicaron que NO podrán asistir', '=COUNTIF(Confirmaciones!C2:C,"No podrá asistir")'],
    ['Total estimado de personas confirmadas', '=SUMIF(Confirmaciones!C2:C,"Sí asistirá",Confirmaciones!D2:D)']
  ]);
  summary.setColumnWidth(1, 340);
  summary.setColumnWidth(2, 120);

  return sheet;
}

function clean(value) {
  const text = String(value || '').trim();
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function normalizeKey(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function sanitizeFileName(name) {
  return String(name || 'foto').replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ._-]/g, '_').slice(0, 120);
}

function readWaListState(root) {
  const empty = { deletedIds: [], customGuests: [], overrides: {}, sendLog: {}, updatedAt: '' };
  try {
    const files = root.getFilesByName(WA_STATE_FILE_NAME);
    if (!files.hasNext()) return empty;
    const raw = files.next().getBlob().getDataAsString('UTF-8');
    const parsed = JSON.parse(raw || '{}');
    return {
      deletedIds: Array.isArray(parsed.deletedIds) ? parsed.deletedIds : [],
      customGuests: Array.isArray(parsed.customGuests) ? parsed.customGuests : [],
      overrides: parsed.overrides && typeof parsed.overrides === 'object' ? parsed.overrides : {},
      sendLog: parsed.sendLog && typeof parsed.sendLog === 'object' ? parsed.sendLog : {},
      updatedAt: String(parsed.updatedAt || '')
    };
  } catch (err) {
    console.warn('Error leyendo wa-list-state.json:', err);
    return empty;
  }
}

function writeWaListState(root, state) {
  const content = JSON.stringify(state);
  const files = root.getFilesByName(WA_STATE_FILE_NAME);
  if (files.hasNext()) {
    files.next().setContent(content);
    return;
  }
  root.createFile(WA_STATE_FILE_NAME, content, MimeType.PLAIN_TEXT);
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
