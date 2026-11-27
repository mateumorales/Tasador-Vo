(function (root) {
  function normalizePlate(raw) {
    return String(raw || '').toUpperCase().replace(/[\s-]+/g, '');
  }
  function isValidPlate(raw) {
    var p = normalizePlate(raw);
    // Actual: 4 números + 3 consonantes (sin vocales, Ñ ni Q)
    if (/^\d{4}[BCDFGHJKLMNPRSTVWXYZ]{3}$/.test(p)) return true;
    // Antigua: 1-2 letras de provincia + 4 números + 1-2 letras
    if (/^[A-Z]{1,2}\d{4}[A-Z]{1,2}$/.test(p)) return true;
    return false;
  }
  function parseKm(raw) {
    var s = String(raw || '').replace(/[.\s]/g, '');
    if (!/^\d+$/.test(s)) return null;
    var n = parseInt(s, 10);
    return n > 0 ? n : null;
  }
  function validateForm(f) {
    var errors = {};
    if (!isValidPlate(f.plate)) errors.plate = 'Matrícula no válida (ej. 1234 BCD)';
    if (!String(f.brand || '').trim()) errors.brand = 'Falta la marca';
    if (!String(f.model || '').trim()) errors.model = 'Falta el modelo';
    if (parseKm(f.km) === null) errors.km = 'Km no válidos (ej. 120.000)';
    if (!String(f.seller || '').trim()) errors.seller = 'Falta tu nombre';
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function formatKm(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  function buildShareText(f) {
    return [
      'Matrícula: ' + normalizePlate(f.plate),
      'Marca: ' + String(f.brand).trim(),
      'Modelo: ' + String(f.model).trim(),
      'Km: ' + formatKm(parseKm(f.km)),
      'Enviado por: ' + String(f.seller).trim()
    ].join('\n');
  }
  var api = { normalizePlate: normalizePlate, isValidPlate: isValidPlate, parseKm: parseKm,
    validateForm: validateForm, buildShareText: buildShareText, formatKm: formatKm };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Logic = api;
})(typeof window !== 'undefined' ? window : globalThis);
