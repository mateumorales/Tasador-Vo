(function () {
  var SLOTS = ['Frontal', 'Trasera', 'Lateral izquierdo', 'Lateral derecho', 'Interior', 'Cuadro de km', 'Ficha técnica', 'Permiso de circulación', 'Daños (opcional)'];
  var MAX_SIDE = 1600, QUALITY = 0.8;
  var photos = {}; // nombre de hueco -> File

  var $ = function (id) { return document.getElementById(id); };
  var fields = ['plate', 'brand', 'model', 'km', 'seller'];

  function values() {
    var f = {};
    fields.forEach(function (k) { f[k] = $(k).value; });
    return f;
  }

  function refreshStep1(showErrors) {
    var r = Logic.validateForm(values());
    document.querySelectorAll('[data-err]').forEach(function (p) {
      p.textContent = showErrors ? (r.errors[p.getAttribute('data-err')] || '') : '';
    });
    $('next').disabled = !r.ok;
    return r.ok;
  }

  async function compressImage(file, name) {
    var outName = name.replace(/[^\wáéíóúñ ]/gi, '').trim().replace(/\s+/g, '_') + '.jpg';
    try {
      var bmp = await createImageBitmap(file);
      var scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
      var c = document.createElement('canvas');
      c.width = Math.round(bmp.width * scale);
      c.height = Math.round(bmp.height * scale);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      var blob = await new Promise(function (res) { c.toBlob(res, 'image/jpeg', QUALITY); });
      if (!blob) throw new Error('toBlob');
      return new File([blob], outName, { type: 'image/jpeg' });
    } catch (e) {
      return new File([file], outName, { type: file.type || 'image/jpeg' }); // sin reducir si el navegador no puede
    }
  }

  async function buildCardImage(text) {
    var lines = text.split('\n');
    var c = document.createElement('canvas');
    c.width = 1000; c.height = 140 + lines.length * 90;
    var g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#0b5fff'; g.fillRect(0, 0, c.width, 90);
    g.fillStyle = '#ffffff'; g.font = 'bold 44px sans-serif'; g.textBaseline = 'middle';
    g.fillText('FICHA COCHE VO', 40, 46);
    g.fillStyle = '#1b1f24'; g.font = '48px sans-serif';
    lines.forEach(function (l, i) { g.fillText(l, 40, 150 + i * 90); });
    var blob = await new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.9); });
    return new File([blob], '00_Ficha.jpg', { type: 'image/jpeg' });
  }

  async function shareVisit(text, files) {
    if (navigator.canShare && navigator.canShare({ files: files })) {
      try {
        await navigator.share({ files: files, text: text, title: 'Fotos VO' });
        return 'shared';
      } catch (e) {
        if (e && e.name === 'AbortError') return 'cancelled';
        // otro error: pasar al plan B
      }
    }
    files.forEach(function (f) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(f);
      a.download = f.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
    });
    try { await navigator.clipboard.writeText(text); } catch (e) {}
    return 'fallback';
  }

  function buildSlots() {
    var box = $('slots');
    SLOTS.forEach(function (name) {
      var row = document.createElement('div');
      row.className = 'slot';
      row.innerHTML = '<span class="name"></span><img alt="" hidden>' +
        '<button type="button" class="cam" data-src="cam" aria-label="Hacer foto">📷</button>' +
        '<button type="button" class="cam" data-src="gal" aria-label="Elegir de la galería">🖼</button>' +
        '<input type="file" accept="image/*" capture="environment" data-src="cam">' +
        '<input type="file" accept="image/*" data-src="gal">';
      row.querySelector('.name').textContent = name;
      var img = row.querySelector('img');
      row.querySelectorAll('button.cam').forEach(function (btn) {
        btn.addEventListener('click', function () {
          row.querySelector('input[data-src="' + btn.getAttribute('data-src') + '"]').click();
        });
      });
      row.querySelectorAll('input').forEach(function (input) {
        input.addEventListener('change', async function () {
          if (!input.files[0]) return;
          var btns = row.querySelectorAll('button.cam');
          btns.forEach(function (x) { x.disabled = true; });
          var f = await compressImage(input.files[0], name);
          photos[name] = f;
          img.src = URL.createObjectURL(f);
          img.hidden = false;
          btns.forEach(function (x) { x.disabled = false; });
          $('send').disabled = false;
          input.value = '';
        });
      });
      box.appendChild(row);
    });
  }

  function reset() {
    photos = {};
    fields.forEach(function (k) { $(k).value = ''; });
    $('slots').innerHTML = '';
    buildSlots();
    $('send').disabled = true;
    $('msg').textContent = '';
    show('step1');
    refreshStep1(false);
  }

  function show(id) {
    ['step1', 'step2', 'done'].forEach(function (s) { $(s).hidden = s !== id; });
    window.scrollTo(0, 0);
  }

  fields.forEach(function (k) { $(k).addEventListener('input', function () { refreshStep1(false); }); });
  $('plate').addEventListener('blur', function () {
    if (Logic.isValidPlate($('plate').value)) $('plate').value = Logic.normalizePlate($('plate').value);
    refreshStep1(true);
  });
  fields.slice(1).forEach(function (k) { $(k).addEventListener('blur', function () { refreshStep1(true); }); });
  $('next').addEventListener('click', function () { if (refreshStep1(true)) show('step2'); });
  $('back').addEventListener('click', function () { show('step1'); });
  $('again').addEventListener('click', reset);

  $('send').addEventListener('click', async function () {
    var files = SLOTS.filter(function (n) { return photos[n]; }).map(function (n) { return photos[n]; });
    if (!files.length) return;
    $('send').disabled = true;
    $('msg').textContent = 'Preparando…';
    var text = Logic.buildShareText(values());
    files.unshift(await buildCardImage(text));
    var res = await shareVisit(text, files);
    $('send').disabled = false;
    if (res === 'shared') { show('done'); }
    else if (res === 'fallback') { $('msg').textContent = 'Este dispositivo no puede compartir directamente. Se han descargado las fotos y se ha copiado el texto: envíalos a mano.'; }
    else { $('msg').textContent = ''; }
  });

  reset();
  window.App = { compressImage: compressImage, shareVisit: shareVisit, buildCardImage: buildCardImage };
})();
