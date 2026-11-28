'use strict';

(function () {
  var DPI = 300;
  var CARD_RATIO = 1.26;
  var QUIET = 4;
  var SIZES = {
    cm2: { cm: 2, file: '2cm', note: '2 cm' },
    cm3: { cm: 3, file: '3cm', note: '3 cm' },
    cm4: { cm: 4, file: '4cm', note: '4 cm' },
    card: { cm: 10, file: '10cm', note: '10 cm' },
    page: { cm: 18, file: '18cm', note: '18 cm' }
  };
  var DEFAULT_CAPTION = {
    instagram: 'Scan to view the post',
    facebook: 'Scan to view the post',
    drive: 'Scan to open the file',
    other: 'Scan to open the link'
  };
  var CAPTION_HELP = {
    empty: 'Optional. Printed under the code.',
    instagram: 'Optional. Left blank, the card says “Scan to view the post.”',
    facebook: 'Optional. Left blank, the card says “Scan to view the post.”',
    drive: 'Optional. Left blank, the card says “Scan to open the file.”',
    other: 'Optional. Left blank, the card says “Scan to open the link.”'
  };
  var ACCESS = {
    empty: 'A public post, or a file shared so anyone with the link can open it, will work for everyone who scans.',
    instagram: 'A public post opens for everyone who scans. A private post opens only for people who already have access.',
    facebook: 'A public post opens for everyone who scans. A private post opens only for people who already have access.',
    drive: 'In Google Drive, set sharing to “Anyone with the link” so everyone who scans can open the file.',
    other: 'Anyone who scans will open this address.'
  };
  var KIND_LABEL = {
    instagram: 'Instagram',
    facebook: 'Facebook',
    drive: 'Google Drive',
    other: 'Other link'
  };

  var els = {
    form: document.getElementById('maker'),
    link: document.getElementById('link'),
    error: document.getElementById('error'),
    badge: document.getElementById('badge'),
    resolved: document.getElementById('resolved'),
    clean: document.getElementById('clean'),
    dropTracking: document.getElementById('drop-tracking'),
    access: document.getElementById('access'),
    caption: document.getElementById('caption'),
    captionHelp: document.getElementById('caption-help'),
    download: document.getElementById('download'),
    qrOnly: document.getElementById('qr-only'),
    print: document.getElementById('print'),
    warn: document.getElementById('warn'),
    status: document.getElementById('status'),
    mat: document.getElementById('mat'),
    stageEmpty: document.getElementById('stage-empty'),
    card: document.getElementById('card'),
    sizeNote: document.getElementById('size-note'),
    printImg: document.getElementById('print-img')
  };

  var current = null;
  var prepared = null;
  var prepareId = 0;
  var updateId = 0;
  var inputTimer = 0;
  var resizeTimer = 0;
  var printUrl = null;
  var inflight = null;
  var inflightKey = '';
  var fontsReady = null;

  function selectedSize() {
    var picked = document.querySelector('input[name="size"]:checked');
    return picked ? picked.value : 'card';
  }

  function syncSize() {
    var size = selectedSize();
    document.querySelectorAll('.segment label').forEach(function (label) {
      var input = label.querySelector('input');
      label.classList.toggle('is-selected', input.checked);
    });
    els.sizeNote.textContent = 'Prints at ' + SIZES[size].note + ' wide.';
  }

  function setButtons(enabled) {
    els.download.disabled = !enabled;
    els.qrOnly.disabled = !enabled;
    els.print.disabled = !enabled;
  }

  function loadFonts() {
    if (!fontsReady) {
      fontsReady = Promise.all([
        document.fonts.load('600 48px Fraunces'),
        document.fonts.load('500 16px Outfit')
      ]).then(function () {
        return document.fonts.ready;
      }).catch(function () {});
    }
    return fontsReady;
  }

  function readUint32(bytes, offset) {
    return bytes[offset] * 16777216 + (bytes[offset + 1] << 16) + (bytes[offset + 2] << 8) + bytes[offset + 3];
  }

  function writeUint32(bytes, offset, value) {
    bytes[offset] = (value >>> 24) & 255;
    bytes[offset + 1] = (value >>> 16) & 255;
    bytes[offset + 2] = (value >>> 8) & 255;
    bytes[offset + 3] = value & 255;
  }

  function crc32(bytes) {
    var crc = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) {
      crc ^= bytes[i];
      for (var bit = 0; bit < 8; bit++) {
        var mask = -(crc & 1);
        crc = (crc >>> 1) ^ (0xedb88320 & mask);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function physChunk(dpi) {
    var ppm = Math.round(dpi / 0.0254);
    var typeAndData = new Uint8Array(13);
    typeAndData[0] = 112;
    typeAndData[1] = 72;
    typeAndData[2] = 89;
    typeAndData[3] = 115;
    writeUint32(typeAndData, 4, ppm);
    writeUint32(typeAndData, 8, ppm);
    typeAndData[12] = 1;
    var chunk = new Uint8Array(21);
    writeUint32(chunk, 0, 9);
    chunk.set(typeAndData, 4);
    writeUint32(chunk, 17, crc32(typeAndData));
    return chunk;
  }

  function concatBytes(parts) {
    var total = 0;
    parts.forEach(function (part) { total += part.length; });
    var merged = new Uint8Array(total);
    var offset = 0;
    parts.forEach(function (part) {
      merged.set(part, offset);
      offset += part.length;
    });
    return merged;
  }

  function withDpi(bytes, dpi) {
    var signature = [137, 80, 78, 71, 13, 10, 26, 10];
    if (bytes.length < 8) return bytes;
    for (var i = 0; i < 8; i++) {
      if (bytes[i] !== signature[i]) return bytes;
    }
    var parts = [bytes.subarray(0, 8)];
    var offset = 8;
    var inserted = false;
    while (offset + 12 <= bytes.length) {
      var length = readUint32(bytes, offset);
      var type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
      var end = offset + 12 + length;
      if (end > bytes.length) break;
      if (type === 'pHYs') {
        offset = end;
        continue;
      }
      parts.push(bytes.subarray(offset, end));
      if (type === 'IHDR' && !inserted) {
        parts.push(physChunk(dpi));
        inserted = true;
      }
      offset = end;
      if (type === 'IEND') break;
    }
    return inserted ? concatBytes(parts) : bytes;
  }

  function toPngBlob(canvas) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (!blob) {
          reject(new Error('png'));
          return;
        }
        blob.arrayBuffer().then(function (buffer) {
          resolve(new Blob([withDpi(new Uint8Array(buffer), DPI)], { type: 'image/png' }));
        }).catch(reject);
      }, 'image/png');
    });
  }

  function qrBox(cardPx) {
    var pad = Math.round(cardPx * 0.08);
    return { pad: pad, qrSize: cardPx - pad * 2 };
  }

  function moduleMetrics(href, ec, cardPx) {
    var qr = QRCode.create(href, { errorCorrectionLevel: ec });
    var count = qr.modules.size;
    var scale = Math.floor(qrBox(cardPx).qrSize / (count + QUIET * 2));
    if (scale < 1) throw new Error('too big');
    return { scale: scale, count: count };
  }

  function chooseEc(href, cardPx) {
    var order = ['H', 'Q', 'M', 'L'];
    var best = null;
    order.forEach(function (ec) {
      if (best && best.scale >= 8) return;
      try {
        var metrics = moduleMetrics(href, ec, cardPx);
        best = { ec: ec, scale: metrics.scale, count: metrics.count };
      } catch (err) {
        /* try the next error-correction level */
      }
    });
    if (!best) throw new Error('too big');
    return best;
  }

  function drawModules(ctx, href, ec, x, y, size) {
    var qr = QRCode.create(href, { errorCorrectionLevel: ec });
    var count = qr.modules.size;
    var total = count + QUIET * 2;
    var scale = Math.max(1, Math.floor(size / total));
    var drawn = scale * total;
    var originX = x + Math.floor((size - drawn) / 2);
    var originY = y + Math.floor((size - drawn) / 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#000000';
    for (var row = 0; row < count; row++) {
      for (var col = 0; col < count; col++) {
        if (qr.modules.get(row, col)) {
          ctx.fillRect(originX + (col + QUIET) * scale, originY + (row + QUIET) * scale, scale, scale);
        }
      }
    }
  }

  function wrapLines(ctx, text, maxWidth, fontSize) {
    ctx.font = '600 ' + fontSize + 'px Fraunces, Georgia, serif';
    var words = text.trim().split(/\s+/);
    var lines = [];
    var current = '';
    words.forEach(function (word) {
      var trial = current ? current + ' ' + word : word;
      if (ctx.measureText(trial).width <= maxWidth) {
        current = trial;
        return;
      }
      if (current) lines.push(current);
      if (ctx.measureText(word).width > maxWidth) {
        lines.push(ellipsisToWidth(ctx, word, maxWidth));
        current = '';
      } else {
        current = word;
      }
    });
    if (current) lines.push(current);
    return lines;
  }

  function ellipsisToWidth(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    var cut = text;
    while (cut.length > 1 && ctx.measureText(cut + '…').width > maxWidth) {
      cut = cut.slice(0, -1);
    }
    return cut + '…';
  }

  function fitCaption(ctx, text, maxWidth, startSize) {
    var size = startSize;
    var lines = wrapLines(ctx, text, maxWidth, size);
    while (lines.length > 2 && size > startSize * 0.62) {
      size = Math.round(size * 0.9);
      lines = wrapLines(ctx, text, maxWidth, size);
    }
    ctx.font = '600 ' + size + 'px Fraunces, Georgia, serif';
    if (lines.length > 2) lines = lines.slice(0, 2);
    return {
      lines: lines.map(function (line) { return ellipsisToWidth(ctx, line, maxWidth); }),
      size: size
    };
  }

  function measureTracked(ctx, text, tracking) {
    var chars = Array.from(text);
    var width = 0;
    chars.forEach(function (ch) { width += ctx.measureText(ch).width; });
    if (chars.length > 1) width += tracking * (chars.length - 1);
    return width;
  }

  function fillTracked(ctx, text, centerX, y, tracking) {
    var chars = Array.from(text);
    var widths = chars.map(function (ch) { return ctx.measureText(ch).width; });
    var total = measureTracked(ctx, text, tracking);
    var x = centerX - total / 2;
    var previous = ctx.textAlign;
    ctx.textAlign = 'left';
    chars.forEach(function (ch, index) {
      ctx.fillText(ch, x, y);
      x += widths[index] + tracking;
    });
    ctx.textAlign = previous;
  }

  function drawHost(ctx, text, centerX, y, fontSize, maxWidth) {
    var upper = text.toUpperCase();
    var size = fontSize;
    var tracking = size * 0.14;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#5c564c';
    for (var attempt = 0; attempt < 10; attempt++) {
      ctx.font = '500 ' + size + 'px Outfit, sans-serif';
      if (measureTracked(ctx, upper, tracking) <= maxWidth) {
        fillTracked(ctx, upper, centerX, y, tracking);
        return;
      }
      if (tracking > 0.4) tracking *= 0.5;
      else size = Math.max(10, Math.round(size * 0.9));
    }
    ctx.textAlign = 'center';
    ctx.fillText(upper, centerX, y);
  }

  function renderCard(canvas, model, width) {
    var height = Math.round(width * CARD_RATIO);
    canvas.width = width;
    canvas.height = height;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    var box = qrBox(width);
    drawModules(ctx, model.href, model.ec, box.pad, box.pad, box.qrSize);

    var maxText = width - box.pad * 2;
    var fitted = fitCaption(ctx, model.caption, maxText, Math.round(width * 0.046));
    var hostSize = Math.max(11, Math.round(width * 0.025));
    var lineHeight = Math.round(fitted.size * 1.18);
    var ruleGap = Math.round(width * 0.04);
    var blockHeight = ruleGap + fitted.lines.length * lineHeight + Math.round(fitted.size * 0.55) + hostSize;
    var textTop = box.pad + box.qrSize;
    var textBottom = height - Math.round(width * 0.055);
    var y = textTop + Math.max(Math.round(width * 0.035), (textBottom - textTop - blockHeight) / 2);

    ctx.strokeStyle = '#141210';
    ctx.lineWidth = Math.max(1, Math.round(width * 0.0025));
    var ruleWidth = Math.round(width * 0.14);
    ctx.beginPath();
    ctx.moveTo((width - ruleWidth) / 2, y);
    ctx.lineTo((width + ruleWidth) / 2, y);
    ctx.stroke();

    ctx.fillStyle = '#141210';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 ' + fitted.size + 'px Fraunces, Georgia, serif';
    var textY = y + Math.round(width * 0.02) + lineHeight / 2;
    fitted.lines.forEach(function (line) {
      ctx.fillText(line, width / 2, textY);
      textY += lineHeight;
    });
    drawHost(ctx, model.hostLabel, width / 2, textY + Math.round(fitted.size * 0.2) + hostSize / 2, hostSize, maxText);
  }

  function renderQrOnly(canvas, model, width) {
    canvas.width = width;
    canvas.height = width;
    var ctx = canvas.getContext('2d');
    drawModules(ctx, model.href, model.ec, 0, 0, width);
  }

  function extractUrl(raw) {
    var trimmed = String(raw || '').trim().replace(/^['"]+|['"]+$/g, '');
    if (!trimmed) return '';
    var match = trimmed.match(/https?:\/\/[^\s<>]+/i);
    var candidate = match ? match[0] : trimmed.split(/\s+/)[0];
    return candidate.replace(/[),.;]+$/, '');
  }

  function isTracking(key) {
    var name = key.toLowerCase();
    return name.indexOf('utm_') === 0 ||
      name === 'fbclid' ||
      name === 'gclid' ||
      name === 'igsh' ||
      name === 'igshid' ||
      name === 'mc_cid' ||
      name === 'mc_eid' ||
      name === 'mibextid';
  }

  function detectKind(hostname) {
    var host = hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'instagram.com' || host.endsWith('.instagram.com')) return 'instagram';
    if (
      host === 'facebook.com' ||
      host.endsWith('.facebook.com') ||
      host === 'fb.com' ||
      host.endsWith('.fb.com') ||
      host === 'fb.watch'
    ) return 'facebook';
    if (
      host === 'drive.google.com' ||
      host === 'docs.google.com' ||
      host === 'sheets.google.com' ||
      host === 'slides.google.com' ||
      host === 'drive.usercontent.google.com'
    ) return 'drive';
    return 'other';
  }

  function hostLabel(hostname, kind) {
    var host = hostname.toLowerCase().replace(/^www\./, '');
    if (kind === 'instagram') return 'instagram.com';
    if (kind === 'facebook') return 'facebook.com';
    if (kind === 'drive' && host !== 'docs.google.com' && host !== 'sheets.google.com' && host !== 'slides.google.com') {
      return 'drive.google.com';
    }
    return host;
  }

  function slugFor(kind, hostname) {
    if (kind !== 'other') return kind;
    var slug = hostname.toLowerCase().replace(/^www\./, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return (slug || 'link').slice(0, 40);
  }

  function destinationNote(kind, url) {
    var path = url.pathname.replace(/\/$/, '') || '/';
    if (kind === 'instagram' && path === '/') {
      return 'This opens Instagram itself. Paste a post or reel link to land on that post.';
    }
    if (kind === 'facebook' && path === '/') {
      return 'This opens Facebook itself. Paste a post link to land on that post.';
    }
    if (kind === 'drive' && (path === '/' || path === '/drive' || path === '/drive/my-drive')) {
      return 'This opens Google Drive itself. Paste a file or folder link to land on that item.';
    }
    return '';
  }

  function applyTracking(url, drop) {
    var keys = [];
    url.searchParams.forEach(function (_value, key) {
      if (isTracking(key) && keys.indexOf(key) === -1) keys.push(key);
    });
    if (!drop || !keys.length) return { href: url.href, hadTracking: keys.length > 0 };
    var next = new URL(url.href);
    keys.forEach(function (key) { next.searchParams.delete(key); });
    return { href: next.href, hadTracking: true };
  }

  function parseInput(raw) {
    var extracted = extractUrl(raw);
    if (!extracted) return { ok: false, empty: true };
    var href = extracted;
    if (href.indexOf('//') === 0) href = 'https:' + href;
    else if (!/^https?:\/\//i.test(href)) href = 'https://' + href;

    var url;
    try {
      url = new URL(href);
    } catch (err) {
      return { ok: false, empty: false, error: 'Enter a full link, like instagram.com/p/… or a Google Drive address.' };
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return { ok: false, empty: false, error: 'Use an http or https link.' };
    }
    if (!url.hostname || (url.hostname.indexOf('.') === -1 && url.hostname !== 'localhost')) {
      return { ok: false, empty: false, error: 'Enter a full link, like instagram.com/p/… or a Google Drive address.' };
    }

    var strippedPassword = false;
    if (url.username || url.password) {
      url.username = '';
      url.password = '';
      strippedPassword = true;
    }

    var kind = detectKind(url.hostname);
    var tracked = applyTracking(url, els.dropTracking.checked);
    if (tracked.href.length > 2000) {
      return { ok: false, empty: false, error: 'That link is too long to print reliably. Try a shorter share link.' };
    }

    return {
      ok: true,
      href: tracked.href,
      hadTracking: tracked.hadTracking,
      kind: kind,
      hostLabel: hostLabel(url.hostname, kind),
      slug: slugFor(kind, url.hostname),
      strippedPassword: strippedPassword,
      pathNote: destinationNote(kind, url)
    };
  }

  function captionFor(kind) {
    var typed = els.caption.value.trim();
    return typed || DEFAULT_CAPTION[kind];
  }

  function fileKey(model) {
    return [model.sizeKey, model.ec, model.href, model.caption].join('|');
  }

  function readForm() {
    var parsed = parseInput(els.link.value);
    if (!parsed.ok) return parsed;
    var sizeKey = selectedSize();
    var cardPx = pixelsFor(SIZES[sizeKey].cm);
    var choice = chooseEc(parsed.href, cardPx);
    return {
      ok: true,
      model: {
        href: parsed.href,
        kind: parsed.kind,
        hostLabel: parsed.hostLabel,
        slug: parsed.slug,
        caption: captionFor(parsed.kind),
        ec: choice.ec,
        scale: choice.scale,
        hadTracking: parsed.hadTracking,
        strippedPassword: parsed.strippedPassword,
        pathNote: parsed.pathNote,
        sizeKey: sizeKey
      }
    };
  }

  function shortUrl(href) {
    var url = new URL(href);
    var path = url.pathname === '/' ? '' : url.pathname;
    var text = url.host.replace(/^www\./, '') + path + url.search + url.hash;
    if (text.length <= 72) return text;
    var side = Math.floor((72 - 1) / 2);
    return text.slice(0, side) + '…' + text.slice(text.length - side);
  }

  function densityNote(scale) {
    if (scale < 4) return 'At this print size the code is too fine to scan reliably. Choose a larger size.';
    if (scale < 8) return 'The squares are small at this size. A larger print will scan more easily.';
    return '';
  }

  function friendlyQrError(err) {
    var message = String((err && err.message) || err || '');
    if (/too big|too long/i.test(message)) {
      return 'That link is too long to print reliably. Try a shorter share link.';
    }
    return 'Couldn’t build a code for that link. Try a shorter one.';
  }

  function clearPrintImage() {
    if (printUrl) URL.revokeObjectURL(printUrl);
    printUrl = null;
    els.printImg.removeAttribute('src');
    els.printImg.alt = '';
    document.body.classList.remove('has-print');
  }

  function clearFile() {
    prepareId += 1;
    prepared = null;
    current = null;
    inflight = null;
    clearPrintImage();
    setButtons(false);
  }

  function showEmpty() {
    clearFile();
    els.card.hidden = true;
    els.stageEmpty.hidden = false;
    els.stageEmpty.textContent = 'Paste a link. The card to print shows up here.';
    els.badge.hidden = true;
    els.resolved.hidden = true;
    els.clean.hidden = true;
    els.warn.hidden = true;
    els.error.textContent = '';
    els.status.textContent = '';
    els.link.removeAttribute('aria-invalid');
    els.access.textContent = ACCESS.empty;
    els.captionHelp.textContent = CAPTION_HELP.empty;
  }

  function showInvalid(message) {
    clearFile();
    els.card.hidden = true;
    els.stageEmpty.hidden = false;
    els.stageEmpty.textContent = 'Fix the link to preview the code.';
    els.badge.hidden = true;
    els.resolved.hidden = true;
    els.clean.hidden = true;
    els.warn.hidden = true;
    els.status.textContent = '';
    els.error.textContent = message;
    els.link.setAttribute('aria-invalid', 'true');
    els.access.textContent = ACCESS.empty;
    els.captionHelp.textContent = CAPTION_HELP.empty;
  }

  function showMeta(model) {
    var notes = [];
    els.error.textContent = '';
    els.link.removeAttribute('aria-invalid');
    els.badge.hidden = false;
    els.badge.textContent = KIND_LABEL[model.kind];
    els.badge.classList.toggle('is-other', model.kind === 'other');
    els.resolved.hidden = false;
    els.resolved.textContent = 'Opens ' + shortUrl(model.href);
    els.resolved.title = model.href;
    els.clean.hidden = !model.hadTracking;
    els.access.textContent = ACCESS[model.kind];
    els.captionHelp.textContent = CAPTION_HELP[model.kind];
    if (model.strippedPassword) {
      notes.push('The username and password in that link were left out. A printed code is a poor place for them.');
    }
    if (model.pathNote) notes.push(model.pathNote);
    if (densityNote(model.scale)) notes.push(densityNote(model.scale));
    els.warn.hidden = notes.length === 0;
    els.warn.textContent = notes.join(' ');
  }

  function previewBitmapWidth() {
    var styles = window.getComputedStyle(els.mat);
    var horizontalPad = parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight);
    var cssWidth = els.mat.clientWidth - horizontalPad;
    if (!cssWidth || cssWidth < 0) cssWidth = 360;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    return Math.max(280, Math.round(cssWidth * dpr));
  }

  function pixelsFor(cm) {
    return Math.round(cm / 2.54 * DPI);
  }

  function setPrintImage(blob, cm, model) {
    if (printUrl) URL.revokeObjectURL(printUrl);
    printUrl = URL.createObjectURL(blob);
    els.printImg.src = printUrl;
    els.printImg.style.width = cm + 'cm';
    els.printImg.alt = 'Printable QR code for ' + model.hostLabel + '. ' + model.caption;
    document.body.classList.add('has-print');
    return els.printImg.decode().catch(function () {});
  }

  function build(model) {
    var id = ++prepareId;
    var key = fileKey(model);
    return loadFonts().then(function () {
      if (id !== prepareId) return null;
      var px = pixelsFor(SIZES[model.sizeKey].cm);
      var card = document.createElement('canvas');
      var qr = document.createElement('canvas');
      renderCard(card, model, px);
      renderQrOnly(qr, model, px);
      return Promise.all([toPngBlob(card), toPngBlob(qr)]);
    }).then(function (blobs) {
      if (!blobs || id !== prepareId) return null;
      var size = SIZES[model.sizeKey];
      var next = {
        key: key,
        cardBlob: blobs[0],
        qrBlob: blobs[1],
        cardName: 'print-qr-' + model.slug + '-' + size.file + '.png',
        qrName: 'qr-' + model.slug + '-' + size.file + '.png',
        cm: size.cm
      };
      prepared = next;
      return setPrintImage(blobs[0], size.cm, model).then(function () {
        return id === prepareId ? next : null;
      });
    });
  }

  function prepare(model) {
    var key = fileKey(model);
    if (prepared && prepared.key === key) return Promise.resolve(prepared);
    if (inflight && inflightKey === key) return inflight;
    inflightKey = key;
    var run = build(model).finally(function () {
      if (inflight === run) inflight = null;
    });
    inflight = run;
    return run;
  }

  function buttonsForInput() {
    try {
      setButtons(readForm().ok);
    } catch (err) {
      setButtons(false);
    }
  }

  function refresh() {
    var id = ++updateId;
    var read;
    try {
      read = readForm();
    } catch (err) {
      if (id !== updateId) return Promise.resolve();
      showInvalid(friendlyQrError(err));
      return Promise.resolve();
    }
    if (!read.ok) {
      if (read.empty) showEmpty();
      else showInvalid(read.error);
      return Promise.resolve();
    }

    var model = read.model;
    showMeta(model);
    return loadFonts().then(function () {
      if (id !== updateId) return null;
      renderCard(els.card, model, previewBitmapWidth());
      return model;
    }).then(function (drawn) {
      if (!drawn || id !== updateId) return null;
      current = model;
      els.card.hidden = false;
      els.stageEmpty.hidden = true;
      els.card.setAttribute('aria-label', 'QR code for ' + model.hostLabel + '. ' + model.caption);
      if (prepared && prepared.key === fileKey(model)) {
        setButtons(true);
        return prepared;
      }
      setButtons(true);
      var slow = setTimeout(function () {
        if (id === updateId && els.status.textContent === '') {
          els.status.textContent = 'Preparing the print file…';
        }
      }, 250);
      return prepare(model).then(function (file) {
        clearTimeout(slow);
        if (id !== updateId) return null;
        if (els.status.textContent === 'Preparing the print file…') els.status.textContent = '';
        setButtons(true);
        return file;
      }).catch(function (err) {
        clearTimeout(slow);
        if (id !== updateId) return null;
        els.error.textContent = friendlyQrError(err);
        setButtons(false);
        return null;
      });
    }).catch(function (err) {
      if (id !== updateId) return null;
      showInvalid(friendlyQrError(err));
      return null;
    });
  }

  function readyFile() {
    var read;
    try {
      read = readForm();
    } catch (err) {
      return null;
    }
    if (!read.ok || !prepared) return null;
    if (prepared.key !== fileKey(read.model)) return null;
    return prepared;
  }

  function saveBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function ensureFile() {
    var quick = readyFile();
    if (quick) return Promise.resolve(quick);
    return refresh().then(function () {
      if (!current || !prepared || prepared.key !== fileKey(current)) {
        if (!current) els.link.focus();
        return null;
      }
      return prepared;
    });
  }

  function downloadCard() {
    var quick = readyFile();
    if (quick) {
      saveBlob(quick.cardBlob, quick.cardName);
      els.status.textContent = 'Downloaded ' + quick.cardName + '.';
      return;
    }
    clearTimeout(inputTimer);
    ensureFile().then(function (file) {
      if (!file) return;
      saveBlob(file.cardBlob, file.cardName);
      els.status.textContent = 'Downloaded ' + file.cardName + '.';
    });
  }

  function downloadQr() {
    var quick = readyFile();
    if (quick) {
      saveBlob(quick.qrBlob, quick.qrName);
      els.status.textContent = 'Downloaded ' + quick.qrName + '.';
      return;
    }
    clearTimeout(inputTimer);
    ensureFile().then(function (file) {
      if (!file) return;
      saveBlob(file.qrBlob, file.qrName);
      els.status.textContent = 'Downloaded ' + file.qrName + '.';
    });
  }

  function printCard() {
    var quick = readyFile();
    if (quick) {
      window.print();
      return;
    }
    clearTimeout(inputTimer);
    ensureFile().then(function (file) {
      if (!file) return;
      window.print();
    });
  }

  function queueRefresh(delay) {
    clearTimeout(inputTimer);
    inputTimer = setTimeout(refresh, delay);
  }

  function init() {
    if (typeof QRCode === 'undefined' || typeof QRCode.create !== 'function') {
      els.stageEmpty.textContent = 'The code generator didn’t load. Refresh the page.';
      els.error.textContent = 'The code generator didn’t load. Refresh the page.';
      return;
    }

    syncSize();
    setButtons(false);

    els.form.addEventListener('submit', function (event) {
      event.preventDefault();
      downloadCard();
    });
    els.qrOnly.addEventListener('click', downloadQr);
    els.print.addEventListener('click', printCard);

    els.link.addEventListener('input', function () {
      els.status.textContent = '';
      if (!els.link.value.trim()) {
        updateId += 1;
        showEmpty();
        return;
      }
      buttonsForInput();
      queueRefresh(220);
    });
    els.link.addEventListener('paste', function () {
      setTimeout(function () {
        if (!els.link.value.trim()) {
          updateId += 1;
          showEmpty();
          return;
        }
        buttonsForInput();
        queueRefresh(0);
      }, 0);
    });
    els.caption.addEventListener('input', function () {
      if (!els.link.value.trim()) return;
      buttonsForInput();
      queueRefresh(80);
    });
    els.dropTracking.addEventListener('change', function () {
      if (!els.link.value.trim()) return;
      buttonsForInput();
      queueRefresh(0);
    });
    document.querySelectorAll('input[name="size"]').forEach(function (input) {
      input.addEventListener('change', function () {
        syncSize();
        if (!els.link.value.trim()) return;
        buttonsForInput();
        queueRefresh(0);
      });
    });
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (!current || els.card.hidden) return;
        try {
          renderCard(els.card, current, previewBitmapWidth());
        } catch (err) {
          /* keep the previous preview */
        }
      }, 150);
    });
  }

  init();
})();
