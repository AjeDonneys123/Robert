const ROOT_FOLDER_NAME = 'Cumpleaños Robert';

function doGet() {
  try {
    const root = getOrCreateFolder(ROOT_FOLDER_NAME);
    const submissions = getOrCreateSheet(root);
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
      // Keep private RSVP confirmations in the spreadsheet, out of the public tribute wall
      if (message.indexOf('[RSVP:') === 0) continue;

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
      tributes: tributes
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
  const validTypes = ['foto', 'musica', 'mensaje'];
  if (!validTypes.includes(payload.type)) throw new Error('Tipo de homenaje no válido');
  if (!payload.name || String(payload.name).length > 80) throw new Error('Nombre no válido');
  if (String(payload.message || '').length > 1000) throw new Error('Mensaje demasiado largo');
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
  const files = root.getFilesByName('Mensajes y canciones');
  if (files.hasNext()) return SpreadsheetApp.open(files.next()).getActiveSheet();

  const spreadsheet = SpreadsheetApp.create('Mensajes y canciones');
  DriveApp.getFileById(spreadsheet.getId()).moveTo(root);
  const sheet = spreadsheet.getActiveSheet();
  sheet.appendRow(['Fecha', 'Tipo', 'Nombre', 'Mensaje', 'Canción', 'Fotografía']);
  sheet.setFrozenRows(1);
  return sheet;
}

function clean(value) {
  const text = String(value || '').trim();
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function sanitizeFileName(name) {
  return String(name || 'foto').replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ._-]/g, '_').slice(0, 120);
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
