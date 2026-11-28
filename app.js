'use strict';

(function () {
  var THERMAL_DPI = 203;
  var QUIET = 4;
  var STICKERS = [
    { id: '15x30', name: '15 × 30 mm', file: '15x30', widthMm: 15, heightMm: 30, shape: 'rect', group: '15 mm tape' },
    { id: '15x50', name: '15 × 50 mm', file: '15x50', widthMm: 15, heightMm: 50, shape: 'rect', group: '15 mm tape' },
    { id: '40x20', name: '40 × 20 mm', file: '40x20', widthMm: 40, heightMm: 20, shape: 'rect', group: '2 inch roll' },
    { id: '40x30', name: '40 × 30 mm', file: '40x30', widthMm: 40, heightMm: 30, shape: 'rect', group: '2 inch roll' },
    { id: '40round', name: '40 mm round', file: '40mm-round', widthMm: 40, heightMm: 40, shape: 'round', group: '2 inch roll' },
    { id: '40x60', name: '40 × 60 mm', file: '40x60', widthMm: 40, heightMm: 60, shape: 'rect', group: '2 inch roll' },
    { id: '50x30', name: '50 × 30 mm', file: '50x30', widthMm: 50, heightMm: 30, shape: 'rect', group: '2 inch roll' },
    { id: '50x50', name: '50 × 50 mm', file: '50x50', widthMm: 50, heightMm: 50, shape: 'rect', group: '2 inch roll' },
    { id: '50x80', name: '50 × 80 mm', file: '50x80', widthMm: 50, heightMm: 80, shape: 'rect', group: '2 inch roll' }
  ];
  var DEFAULT_CAPTION = {
    instagram: 'Scan to view the post',
    facebook: 'Scan to view the post',
    drive: 'Scan to open the file',
    other: 'Scan to open the link'
  };
  var CAPTION_HELP = {
    empty: 'Optional. A tall sticker prints this under the code.',
    instagram: 'Optional. On a tall sticker, blank prints “Scan to view the post.”',
    facebook: 'Optional. On a tall sticker, blank prints “Scan to view the post.”',
    drive: 'Optional. On a tall sticker, blank prints “Scan to open the file.”',
    other: 'Optional. On a tall sticker, blank prints “Scan to open the link.”'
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
    sticker: document.getElementById('sticker'),
    face: document.getElementById('sticker-face'),
    sheet: document.getElementById('sheet'),
    sheetHint: document.getElementById('sheet-hint'),
    sizeNote: document.getElementById('size-note'),
    printImg: document.getElementById('print-img'),
    modeQr: document.getElementById('mode-qr'),
    modePage: document.getElementById('mode-page'),
    qrFields: document.getElementById('qr-fields'),
    pageFields: document.getElementById('page-fields'),
    emojiTabs: document.getElementById('emoji-tabs'),
    emojiSearch: document.getElementById('emoji-search'),
    emojiTones: document.getElementById('emoji-tones'),
    emojiGrid: document.getElementById('emoji-grid'),
    noteGrid: document.getElementById('note-grid'),
    wordsField: document.getElementById('words-field'),
    wordsLabel: document.getElementById('words-label'),
    words: document.getElementById('words'),
    wordsHelp: document.getElementById('words-help'),
    heartsField: document.getElementById('hearts-field'),
    heartRow: document.getElementById('heart-row'),
    placeTools: document.getElementById('place-tools'),
    placeQuery: document.getElementById('place-query'),
    placeFind: document.getElementById('place-find'),
    placeStatus: document.getElementById('place-status'),
    placeHere: document.getElementById('place-here'),
    placeMapEl: document.getElementById('place-map'),
    placeAddress: document.getElementById('place-address'),
    placeCoords: document.getElementById('place-coords'),
    placeMeta: document.getElementById('place-meta'),
    placeQr: document.getElementById('place-qr')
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
  var selectedId = '50x50';
  var mode = 'qr';
  var selectedDesign = 'emoji';
  var selectedEmoji = '😊';
  var emojiGroup = 'smile';
  var emojiQuery = '';
  var heartCount = 5;
  var drafts = {
    comment: 'Best night',
    date: todayLabel(),
    place: 'The little bar',
    felt: ''
  };

  function stickerById(id) {
    for (var i = 0; i < STICKERS.length; i++) {
      if (STICKERS[i].id === id) return STICKERS[i];
    }
    return STICKERS[7];
  }

  function selectedSize() {
    return selectedId;
  }

  function syncSize() {
    var sticker = stickerById(selectedId);
    if (els.sticker.value !== selectedId) els.sticker.value = selectedId;
    els.face.classList.toggle('is-round', sticker.shape === 'round');
    els.face.setAttribute('role', 'img');
    var faceName = sticker.name + ' Marklife sticker';
    if (mode === 'page') {
      var pageDesign = designById(selectedDesign);
      faceName = (pageDesign.emoji ? selectedEmoji + ' ' : '') + pageDesign.name + ' on a ' + sticker.name + ' sticker';
    }
    els.face.setAttribute('aria-label', faceName);
    els.sizeNote.textContent = sticker.name + ' sticker, at actual size for a Marklife printer.';
    setPageSize(sticker);
  }

  function setPageSize(sticker) {
    var node = document.getElementById('page-size');
    if (!node) {
      node = document.createElement('style');
      node.id = 'page-size';
      document.head.appendChild(node);
    }
    node.textContent = '@page { size: ' + sticker.widthMm + 'mm ' + sticker.heightMm + 'mm; margin: 0; }';
  }

  function setButtons(enabled) {
    els.download.disabled = !enabled;
    els.print.disabled = !enabled;
    els.qrOnly.hidden = mode === 'page';
    els.qrOnly.disabled = mode === 'page' || !enabled;
  }

  function loadFonts() {
    if (!fontsReady) {
      fontsReady = Promise.all([
        document.fonts.load('600 48px "Crimson Text"'),
        document.fonts.load('italic 600 64px "Crimson Text"'),
        document.fonts.load('400 16px "Crimson Text"')
      ]).then(function () {
        return document.fonts.ready;
      }).catch(function () {});
    }
    return fontsReady;
  }

  var markImage = null;
  var markReady = null;

  function loadMark() {
    if (!markReady) {
      markReady = new Promise(function (resolve) {
        var img = new Image();
        img.onload = function () {
          markImage = img;
          resolve(img);
        };
        img.onerror = function () { resolve(null); };
        img.src = 'brand/logo-qr.png';
      });
    }
    return markReady;
  }

  function loadAssets() {
    return Promise.all([loadFonts(), loadMark()]);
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
          resolve(new Blob([withDpi(new Uint8Array(buffer), THERMAL_DPI)], { type: 'image/png' }));
        }).catch(reject);
      }, 'image/png');
    });
  }

  function stickerPixels(sticker) {
    return {
      width: Math.max(1, Math.round(sticker.widthMm / 25.4 * THERMAL_DPI)),
      height: Math.max(1, Math.round(sticker.heightMm / 25.4 * THERMAL_DPI))
    };
  }

  function contentBox(sticker, width, height) {
    if (sticker.shape === 'round') {
      var roundSide = Math.floor(Math.min(width, height) * 0.62);
      return {
        x: Math.floor((width - roundSide) / 2),
        y: Math.floor((height - roundSide) / 2),
        size: roundSide,
        caption: false
      };
    }
    var inset = Math.max(2, Math.round(1.4 / sticker.widthMm * width));
    var innerW = width - inset * 2;
    var innerH = height - inset * 2;
    var captionNeed = Math.round(4.5 / sticker.widthMm * width);
    if (sticker.widthMm >= 30 && innerH >= innerW + captionNeed) {
      return {
        x: inset,
        y: inset,
        size: innerW,
        caption: true,
        captionY: inset + innerW,
        captionH: innerH - innerW
      };
    }
    var side = Math.min(innerW, innerH);
    return {
      x: inset + Math.floor((innerW - side) / 2),
      y: inset + Math.floor((innerH - side) / 2),
      size: side,
      caption: false
    };
  }

  function qrPixelsFor(sticker) {
    var px = stickerPixels(sticker);
    return contentBox(sticker, px.width, px.height).size;
  }

  function moduleMetrics(href, ec, qrPx) {
    var qr = QRCode.create(href, { errorCorrectionLevel: ec });
    var count = qr.modules.size;
    var scale = Math.floor(qrPx / (count + QUIET * 2));
    if (scale < 1) throw new Error('too big');
    return { scale: scale, count: count };
  }

  function chooseEc(href, qrPx) {
    var order = ['H', 'Q', 'M', 'L'];
    var best = null;
    order.forEach(function (ec) {
      if (best && best.scale >= 4) return;
      try {
        var metrics = moduleMetrics(href, ec, qrPx);
        best = { ec: ec, scale: metrics.scale, count: metrics.count };
      } catch (err) {
        /* try the next error-correction level */
      }
    });
    if (!best) throw new Error('too big');
    return best;
  }

  function fillRoundRect(ctx, x, y, w, h, radius) {
    var r = Math.min(radius, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fill();
  }

  function inFinder(row, col, count) {
    if (row < 7 && col < 7) return true;
    if (row < 7 && col >= count - 7) return true;
    if (row >= count - 7 && col < 7) return true;
    return false;
  }

  function drawFinder(ctx, x, y, scale) {
    var radius = Math.max(1, scale * 0.85);
    ctx.fillStyle = '#000000';
    fillRoundRect(ctx, x, y, 7 * scale, 7 * scale, radius);
    ctx.fillStyle = '#ffffff';
    fillRoundRect(ctx, x + scale, y + scale, 5 * scale, 5 * scale, radius * 0.65);
    ctx.fillStyle = '#000000';
    fillRoundRect(ctx, x + scale * 2, y + scale * 2, 3 * scale, 3 * scale, radius * 0.45);
  }

  function logoPlate(count, scale, ec) {
    var widthShare = { H: 0.5, Q: 0.42, M: 0.34, L: 0.26 }[ec] || 0.26;
    var aspect = (markImage && markImage.naturalWidth) ? markImage.naturalWidth / markImage.naturalHeight : 1.5;
    var plateW = Math.round(count * scale * widthShare);
    var plateH = Math.round(plateW / aspect);
    if (plateW < 78 || plateH < 52) return null;
    return { w: plateW, h: plateH };
  }

  function underLogo(col, row, count, scale, plate) {
    if (!plate) return false;
    var mid = count * scale / 2;
    var cx = (col + 0.5) * scale;
    var cy = (row + 0.5) * scale;
    return Math.abs(cx - mid) < plate.w / 2 + scale * 0.3 && Math.abs(cy - mid) < plate.h / 2 + scale * 0.3;
  }

  function drawLogo(ctx, cx, cy, plate) {
    ctx.fillStyle = '#ffffff';
    fillRoundRect(ctx, cx - plate.w / 2, cy - plate.h / 2, plate.w, plate.h, Math.max(4, plate.h * 0.08));
    if (!markImage || !markImage.naturalWidth) return;
    var w = plate.w * 0.92;
    var h = plate.h * 0.92;
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(markImage, cx - w / 2, cy - h / 2, w, h);
  }

  function drawModules(ctx, href, ec, x, y, size) {
    var qr = QRCode.create(href, { errorCorrectionLevel: ec });
    var count = qr.modules.size;
    var total = count + QUIET * 2;
    var scale = Math.max(1, Math.floor(size / total));
    var drawn = scale * total;
    var originX = x + Math.floor((size - drawn) / 2);
    var originY = y + Math.floor((size - drawn) / 2);
    var gridX = originX + QUIET * scale;
    var gridY = originY + QUIET * scale;
    var plate = logoPlate(count, scale, ec);
    var thin = scale >= 3;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#000000';
    if (thin) {
      drawFinder(ctx, gridX, gridY, scale);
      drawFinder(ctx, gridX + (count - 7) * scale, gridY, scale);
      drawFinder(ctx, gridX, gridY + (count - 7) * scale, scale);
    }
    var dot = thin ? Math.max(1, Math.round(scale * 0.7)) : scale;
    var inset = Math.floor((scale - dot) / 2);
    var radius = thin ? Math.max(1, dot * 0.42) : 0;
    for (var row = 0; row < count; row++) {
      for (var col = 0; col < count; col++) {
        if (!qr.modules.get(row, col)) continue;
        if (thin && inFinder(row, col, count)) continue;
        if (underLogo(col, row, count, scale, plate)) continue;
        var cellX = gridX + col * scale + inset;
        var cellY = gridY + row * scale + inset;
        if (radius) fillRoundRect(ctx, cellX, cellY, dot, dot, radius);
        else ctx.fillRect(cellX, cellY, dot, dot);
      }
    }
    if (plate) {
      drawLogo(ctx, gridX + count * scale / 2, gridY + count * scale / 2, plate);
    }
  }

  function wrapLines(ctx, text, maxWidth, fontSize) {
    ctx.font = '600 ' + fontSize + 'px "Crimson Text", Georgia, serif';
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
    ctx.font = '600 ' + size + 'px "Crimson Text", Georgia, serif';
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
      ctx.font = '400 ' + size + 'px "Crimson Text", Georgia, serif';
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

  function renderSticker(canvas, model, sticker) {
    var width = canvas.width;
    var height = canvas.height;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    if (!model) return;
    var box = contentBox(sticker, width, height);
    if (box.size < 8) return;
    drawModules(ctx, model.href, model.ec, box.x, box.y, box.size);
    if (!box.caption) return;
    var fontSize = Math.round(Math.min(box.captionH * 0.34, box.size * 0.1));
    fontSize = Math.max(8, fontSize);
    var centerX = box.x + box.size / 2;
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 ' + fontSize + 'px "Crimson Text", Georgia, serif';
    var line = ellipsisToWidth(ctx, model.caption, box.size);
    if (box.captionH > fontSize * 2.3) {
      ctx.fillText(line, centerX, box.captionY + box.captionH * 0.36);
      ctx.font = '400 ' + Math.max(7, Math.round(fontSize * 0.55)) + 'px "Crimson Text", Georgia, serif';
      ctx.fillText(ellipsisToWidth(ctx, model.hostLabel.toUpperCase(), box.size), centerX, box.captionY + box.captionH * 0.72);
      return;
    }
    ctx.fillText(line, centerX, box.captionY + box.captionH / 2);
  }

  function renderQrOnly(canvas, model, width) {
    canvas.width = width;
    canvas.height = width;
    var ctx = canvas.getContext('2d');
    drawModules(ctx, model.href, model.ec, 0, 0, width);
  }

  var DESIGNS = [
    { id: 'emoji', name: 'Emoji', group: 'mark', emoji: true },
    { id: 'comment', name: 'A comment', group: 'note', field: 'comment', label: 'Comment', help: 'A short note for this date. It prints on the sticker.', placeholder: 'Best night' },
    { id: 'date', name: 'The date', group: 'note', field: 'date', label: 'Date', help: 'How the date should read. 14 February, or Date 4.', placeholder: '14 February', kicker: 'the date' },
    { id: 'place', name: 'The place', group: 'note', field: 'place', label: 'Place', help: 'The name that prints. Find it on the map, paste a maps link, or type it.', placeholder: 'The little bar', place: true },
    { id: 'felt', name: 'How it felt', group: 'note', field: 'felt', hearts: true, label: 'Words', help: 'Optional. A few words under the hearts.', placeholder: 'Still laughing', kicker: 'how it felt' },
    { id: 'ours', name: 'Our story', group: 'note', preset: 'our story' },
    { id: 'tonight', name: 'Date night', group: 'note', preset: 'date night' },
    { id: 'remember', name: 'Remember this', group: 'note', preset: 'remember this' },
    { id: 'here', name: 'We were here', group: 'note', preset: 'we were here' }
  ];

  var HEART_SVG = '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 19.2C7 15.4 2.2 12.1 2.2 7.8 2.2 5 4.4 3 7 3c1.6 0 2.9.8 3.8 2.1C11.7 3.8 13 3 14.6 3c2.6 0 4.8 2 4.8 4.8 0 4.3-4.8 7.6-7.4 11.4z"/></svg>';

  function todayLabel() {
    var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var now = new Date();
    return now.getDate() + ' ' + months[now.getMonth()];
  }

  function designById(id) {
    for (var i = 0; i < DESIGNS.length; i++) {
      if (DESIGNS[i].id === id) return DESIGNS[i];
    }
    return DESIGNS[0];
  }

  function stripPictographs(text) {
    var raw = String(text || '');
    try {
      return raw.replace(/\p{Extended_Pictographic}/gu, '').replace(/[\u200d\ufe0f]/g, '').replace(/\s{2,}/g, ' ').trim();
    } catch (err) {
      return raw.trim();
    }
  }

  var place = {
    address: '',
    lat: null,
    lng: null,
    link: '',
    autoName: 'The little bar',
    printCoords: true
  };
  var placeMap = null;
  var placeMarker = null;
  var placeLookupAt = 0;

  function coordLabel(lat, lng) {
    function part(value, pos, neg) {
      return Math.abs(value).toFixed(4) + '° ' + (value < 0 ? neg : pos);
    }
    return part(lat, 'N', 'S') + '  ' + part(lng, 'E', 'W');
  }

  function mapsLink(lat, lng) {
    return 'https://maps.google.com/?q=' + lat.toFixed(6) + ',' + lng.toFixed(6);
  }

  function placeDetailText(name) {
    var detail = String(place.address || '').trim();
    if (detail && detail.toLowerCase() === String(name || '').trim().toLowerCase()) detail = '';
    var coords = '';
    if (place.printCoords && place.lat != null && place.lng != null) coords = coordLabel(place.lat, place.lng);
    if (detail && coords) return detail + '\n' + coords;
    return detail || coords;
  }

  function pageModel() {
    var design = designById(selectedDesign);
    var raw = design.field ? drafts[design.field] : (design.preset || '');
    var words = stripPictographs(raw);
    return {
      mode: 'page',
      designId: design.id,
      designName: design.name,
      words: words,
      rawWords: String(raw || '').trim(),
      hearts: design.hearts ? heartCount : 0,
      kicker: design.kicker || '',
      ruled: !!design.preset,
      icon: design.icon || '',
      emoji: design.emoji ? selectedEmoji : '',
      placeDetail: design.place ? placeDetailText(words) : '',
      slug: design.id,
      sizeKey: selectedSize()
    };
  }

  function pageWarning(sticker, model) {
    var notes = [];
    if (model.rawWords && !model.words) {
      notes.push('Picture emoji in the note won’t print clearly. Pick one from the emoji panel, or write the note in words.');
    }
    if (model.words && model.words.length > 22 && sticker.widthMm < 30) {
      notes.push('A wider sticker fits a longer note.');
    } else if (model.words && model.words.length > 36 && sticker.heightMm < 40 && !model.icon) {
      notes.push('A taller sticker fits the rest of this note.');
    }
    if (model.hearts && model.words && sticker.heightMm < 36) {
      notes.push('A taller sticker fits the words under the hearts.');
    }
    if (model.placeDetail && sticker.widthMm < 30) {
      notes.push('A wider sticker fits the address under the name.');
    }
    if (model.placeDetail && model.placeDetail.indexOf('\n') !== -1 && sticker.heightMm < 40) {
      notes.push('A taller sticker fits the coordinates under the address.');
    }
    return notes.join(' ');
  }

  function strokeRoundRect(ctx, x, y, w, h, radius) {
    var r = Math.min(radius, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.stroke();
  }

  function heartPath(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(0, r * 0.72);
    ctx.bezierCurveTo(-r * 0.15, r * 0.28, -r, r * 0.12, -r, -r * 0.28);
    ctx.bezierCurveTo(-r, -r * 0.78, -r * 0.42, -r, 0, -r * 0.52);
    ctx.bezierCurveTo(r * 0.42, -r, r, -r * 0.78, r, -r * 0.28);
    ctx.bezierCurveTo(r, r * 0.12, r * 0.15, r * 0.28, 0, r * 0.72);
    ctx.closePath();
  }

  function starPath(ctx, r, points, inner) {
    ctx.beginPath();
    for (var i = 0; i < points * 2; i++) {
      var ang = -Math.PI / 2 + i * Math.PI / points;
      var dist = i % 2 ? r * inner : r;
      var x = Math.cos(ang) * dist;
      var y = Math.sin(ang) * dist;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
  }

  var ICONS = {
    heart: function (ctx, r) {
      heartPath(ctx, r * 0.96);
      ctx.stroke();
    },
    heartFill: function (ctx, r) {
      heartPath(ctx, r);
      ctx.fill();
    },
    heartOutline: function (ctx, r) {
      heartPath(ctx, r * 0.96);
      ctx.stroke();
    },
    smile: function (ctx, r) {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
      ctx.stroke();
      var eye = Math.max(ctx.lineWidth * 0.55, r * 0.065);
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.14, eye, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.3, -r * 0.14, eye, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.4, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();
    },
    laugh: function (ctx, r) {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.02, r * 0.16, 1.18 * Math.PI, 1.82 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.32, -r * 0.02, r * 0.16, 1.18 * Math.PI, 1.82 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, r * 0.08, r * 0.4, 0.16 * Math.PI, 0.84 * Math.PI);
      ctx.stroke();
    },
    star: function (ctx, r) {
      ctx.save();
      ctx.lineJoin = 'miter';
      ctx.miterLimit = 3;
      starPath(ctx, r * 0.9, 5, 0.46);
      ctx.stroke();
      ctx.restore();
    },
    spark: function (ctx, r) {
      ctx.save();
      ctx.lineJoin = 'miter';
      ctx.miterLimit = 2;
      starPath(ctx, r * 0.98, 4, 0.18);
      ctx.fill();
      ctx.restore();
    },
    camera: function (ctx, r) {
      var bw = r * 1.62;
      var bh = r * 1.05;
      var x = -bw / 2;
      var y = -bh / 2 + r * 0.18;
      strokeRoundRect(ctx, x, y, bw, bh, r * 0.22);
      ctx.beginPath();
      ctx.moveTo(-r * 0.22, y);
      ctx.lineTo(-r * 0.06, y - r * 0.26);
      ctx.lineTo(r * 0.36, y - r * 0.26);
      ctx.lineTo(r * 0.5, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, y + bh * 0.55, r * 0.3, 0, Math.PI * 2);
      ctx.stroke();
    },
    coffee: function (ctx, r) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.58, -r * 0.18);
      ctx.lineTo(-r * 0.38, r * 0.46);
      ctx.quadraticCurveTo(0, r * 0.78, r * 0.38, r * 0.46);
      ctx.lineTo(r * 0.58, -r * 0.18);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.58, r * 0.06, r * 0.26, -0.55, 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, -r * 0.36);
      ctx.quadraticCurveTo(0, -r * 0.58, -r * 0.2, -r * 0.8);
      ctx.moveTo(r * 0.12, -r * 0.36);
      ctx.quadraticCurveTo(r * 0.32, -r * 0.58, r * 0.12, -r * 0.8);
      ctx.stroke();
    },
    moon: function (ctx, r) {
      ctx.beginPath();
      ctx.arc(-r * 0.08, 0, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(r * 0.34, -r * 0.04, r * 0.68, 0, Math.PI * 2);
      ctx.fill();
    },
    song: function (ctx, r) {
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, r * 0.4, r * 0.32, r * 0.22, -0.55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.02, r * 0.28);
      ctx.lineTo(-r * 0.02, -r * 0.72);
      ctx.bezierCurveTo(r * 0.35, -r * 0.78, r * 0.78, -r * 0.42, r * 0.48, -r * 0.08);
      ctx.stroke();
    },
    kiss: function (ctx, r) {
      ctx.font = 'italic 600 ' + Math.round(r * 1.7) + 'px "Crimson Text", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('x', 0, r * 0.08);
    },
    pin: function (ctx, r) {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.95);
      ctx.bezierCurveTo(r * 0.78, -r * 0.95, r * 0.78, -r * 0.05, 0, r * 0.9);
      ctx.bezierCurveTo(-r * 0.78, -r * 0.05, -r * 0.78, -r * 0.95, 0, -r * 0.95);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -r * 0.32, r * 0.22, 0, Math.PI * 2);
      ctx.stroke();
    }
  };

  function withIcon(ctx, box, draw, weight) {
    if (!draw) return;
    var side = Math.min(box.w, box.h);
    if (side < 4) return;
    ctx.save();
    ctx.translate(box.x + box.w / 2, box.y + box.h / 2);
    ctx.lineWidth = Math.max(1.6, side * (weight || 0.07));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#000000';
    ctx.fillStyle = '#000000';
    draw(ctx, side * 0.4);
    ctx.restore();
  }

  function pageMetrics(sticker, w, h) {
    if (sticker.shape === 'round') {
      var d = Math.min(w, h);
      var side = d * 0.64;
      return {
        round: true,
        cx: w / 2,
        cy: h / 2,
        radius: d / 2 - Math.max(2, d * 0.025),
        content: { x: (w - side) / 2, y: (h - side) / 2, w: side, h: side }
      };
    }
    var inset = Math.max(4, Math.round(w / sticker.widthMm * 1.7));
    var frame = { x: inset, y: inset, w: w - inset * 2, h: h - inset * 2 };
    var pad = Math.max(4, Math.round(Math.min(frame.w, frame.h) * (sticker.widthMm < 22 ? 0.05 : 0.07)));
    return {
      round: false,
      frame: frame,
      radius: Math.min(frame.w, frame.h) * (sticker.widthMm < 22 ? 0.04 : 0.08),
      content: {
        x: frame.x + pad,
        y: frame.y + pad,
        w: Math.max(4, frame.w - pad * 2),
        h: Math.max(4, frame.h - pad * 2)
      }
    };
  }

  function wrapCurrent(ctx, text, maxWidth) {
    var words = String(text || '').trim().split(/\s+/);
    if (!words.length || !words[0]) return [];
    var lines = [];
    var current = '';
    words.forEach(function (word) {
      var trial = current ? current + ' ' + word : word;
      if (ctx.measureText(trial).width <= maxWidth) {
        current = trial;
        return;
      }
      if (current) lines.push(current);
      current = word;
    });
    if (current) lines.push(current);
    return lines;
  }

  function maxLinesFor(box) {
    var ratio = box.h / Math.max(1, box.w);
    if (ratio < 0.42) return 1;
    if (ratio < 0.75) return 2;
    if (ratio < 1.15) return 3;
    return 4;
  }

  function layoutText(ctx, text, maxWidth, maxHeight, italic, maxLines) {
    var clean = String(text || '').trim();
    if (!clean) return { lines: [], size: 0 };
    var size = Math.floor(Math.min(maxHeight * 0.72, maxWidth * 0.2));
    if (size > 86) size = 86;
    if (size < 12) size = 12;
    var lines = [];
    var guard = 0;
    var font = '';
    while (guard < 22) {
      font = (italic ? 'italic ' : '') + '600 ' + size + 'px "Crimson Text", Georgia, serif';
      ctx.font = font;
      lines = wrapCurrent(ctx, clean, maxWidth);
      var tooMany = lines.length > maxLines;
      var tooTall = lines.length * size * 1.16 > maxHeight;
      var tooWide = false;
      for (var i = 0; i < lines.length; i++) {
        if (ctx.measureText(lines[i]).width > maxWidth) tooWide = true;
      }
      if (!tooMany && !tooTall && !tooWide) break;
      if (size <= 9) break;
      size -= Math.max(1, Math.round(size * 0.08));
      guard += 1;
    }
    ctx.font = (italic ? 'italic ' : '') + '600 ' + size + 'px "Crimson Text", Georgia, serif';
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      lines[maxLines - 1] = ellipsisToWidth(ctx, lines[maxLines - 1], maxWidth);
    } else {
      lines = lines.map(function (line) { return ellipsisToWidth(ctx, line, maxWidth); });
    }
    return { lines: lines, size: size };
  }

  function paintLaid(ctx, laid, cx, top, italic) {
    var lineH = laid.size * 1.16;
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = (italic ? 'italic ' : '') + '600 ' + laid.size + 'px "Crimson Text", Georgia, serif';
    laid.lines.forEach(function (line, index) {
      ctx.fillText(line, cx, top + lineH / 2 + index * lineH);
    });
    return laid.lines.length * lineH;
  }

  function drawTextBlock(ctx, text, box, italic) {
    var laid = layoutText(ctx, text, box.w * 0.96, box.h * 0.96, italic, maxLinesFor(box));
    if (!laid.lines.length) return;
    var blockH = laid.lines.length * laid.size * 1.16;
    paintLaid(ctx, laid, box.x + box.w / 2, box.y + (box.h - blockH) / 2, italic);
  }

  function drawKicker(ctx, text, centerX, y, size, maxWidth) {
    var tracking = size * 0.16;
    var upper = text.toUpperCase();
    ctx.fillStyle = '#000000';
    ctx.textBaseline = 'middle';
    var guard = 0;
    while (guard < 12) {
      ctx.font = '400 ' + size + 'px "Crimson Text", Georgia, serif';
      if (measureTracked(ctx, upper, tracking) <= maxWidth) break;
      if (tracking > 0.6) tracking *= 0.7;
      else size = Math.max(8, size - 1);
      guard += 1;
    }
    fillTracked(ctx, upper, centerX, y, tracking);
  }

  function drawRule(ctx, cx, y, width) {
    ctx.save();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = Math.max(1.25, width * 0.04);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - width / 2, y);
    ctx.lineTo(cx + width / 2, y);
    ctx.stroke();
    ctx.restore();
  }

  function drawLabeled(ctx, kicker, text, box) {
    if (!text) return;
    if (box.h < box.w * 0.7) {
      drawTextBlock(ctx, text, box, true);
      return;
    }
    var laid = layoutText(ctx, text, box.w * 0.92, box.h * 0.62, true, 3);
    if (!laid.lines.length) return;
    var textH = laid.lines.length * laid.size * 1.16;
    var kickerSize = Math.max(13, Math.min(laid.size * 0.42, box.h * 0.1));
    var gap = Math.max(12, laid.size * 0.5);
    var total = kickerSize + gap + textH;
    var top = box.y + (box.h - total) / 2;
    drawKicker(ctx, kicker, box.x + box.w / 2, top + kickerSize / 2, kickerSize, box.w * 0.9);
    paintLaid(ctx, laid, box.x + box.w / 2, top + kickerSize + gap, true);
  }

  function drawPhrase(ctx, text, box) {
    if (!text) return;
    if (box.h < box.w * 0.85) {
      drawTextBlock(ctx, text, box, true);
      return;
    }
    var laid = layoutText(ctx, text, box.w * 0.9, box.h * 0.5, true, 3);
    if (!laid.lines.length) return;
    var textH = laid.lines.length * laid.size * 1.16;
    var gap = Math.max(16, laid.size * 0.65);
    var ruleW = Math.min(box.w * 0.22, laid.size * 1.7);
    var total = textH + gap * 2;
    var top = box.y + (box.h - total) / 2;
    var cx = box.x + box.w / 2;
    drawRule(ctx, cx, top, ruleW);
    paintLaid(ctx, laid, cx, top + gap, true);
    drawRule(ctx, cx, top + gap + textH + gap, ruleW);
  }

  function drawComment(ctx, text, box) {
    if (!text) return;
    var laid = layoutText(ctx, text, box.w * 0.9, box.h * 0.78, true, maxLinesFor(box));
    if (!laid.lines.length) return;
    var textH = laid.lines.length * laid.size * 1.16;
    if (laid.lines.length > 2 || box.h < box.w * 0.85) {
      paintLaid(ctx, laid, box.x + box.w / 2, box.y + (box.h - textH) / 2, true);
      return;
    }
    var gap = Math.max(14, laid.size * 0.45);
    var ruleW = Math.min(box.w * 0.18, laid.size * 1.4);
    var total = gap + textH;
    var top = box.y + (box.h - total) / 2;
    var cx = box.x + box.w / 2;
    drawRule(ctx, cx, top, ruleW);
    paintLaid(ctx, laid, cx, top + gap, true);
  }

  function drawHeartSlots(ctx, box, count) {
    var vertical = box.h > box.w * 1.15;
    var n = 5;
    var cellW = vertical ? box.w : box.w / n;
    var cellH = vertical ? box.h / n : box.h;
    var side = Math.min(cellW, cellH) * 0.78;
    for (var i = 0; i < n; i++) {
      var cx = vertical ? box.x + box.w / 2 : box.x + cellW * (i + 0.5);
      var cy = vertical ? box.y + cellH * (i + 0.5) : box.y + box.h / 2;
      var cell = { x: cx - side / 2, y: cy - side / 2, w: side, h: side };
      if (i < count) withIcon(ctx, cell, ICONS.heartFill, 0.07);
      else withIcon(ctx, cell, ICONS.heartOutline, 0.05);
    }
  }

  function drawFelt(ctx, box, model) {
    var count = Math.max(1, Math.min(5, model.hearts || 1));
    var words = model.words;
    var cramped = box.h < box.w * 0.7;
    if (cramped) {
      drawHeartSlots(ctx, box, count);
      return;
    }
    var labelH = box.h * (words ? 0.2 : 0.22);
    drawKicker(ctx, 'how it felt', box.x + box.w / 2, box.y + labelH * 0.42, Math.max(10, labelH * 0.4), box.w * 0.92);
    if (!words) {
      drawHeartSlots(ctx, { x: box.x, y: box.y + labelH, w: box.w, h: box.h - labelH }, count);
      return;
    }
    var heartH = box.h * 0.4;
    drawHeartSlots(ctx, { x: box.x, y: box.y + labelH, w: box.w, h: heartH }, count);
    drawTextBlock(ctx, words, {
      x: box.x,
      y: box.y + labelH + heartH,
      w: box.w,
      h: box.h - labelH - heartH
    }, true);
  }

  function detailLines(ctx, text, maxWidth) {
    var lines = [];
    String(text || '').split('\n').forEach(function (block) {
      var part = block.trim();
      if (!part) return;
      wrapCurrent(ctx, part, maxWidth).forEach(function (line) { lines.push(line); });
    });
    return lines;
  }

  function drawDetail(ctx, text, box) {
    var size = Math.max(11, Math.min(box.h * 0.42, box.w * 0.09));
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var lines = [];
    var guard = 0;
    while (guard < 14) {
      ctx.font = '400 ' + size + 'px "Crimson Text", Georgia, serif';
      lines = detailLines(ctx, text, box.w * 0.94);
      if (lines.length <= 3 && lines.length * size * 1.2 <= box.h) break;
      if (size <= 9) break;
      size -= 1;
      guard += 1;
    }
    if (!lines.length) return;
    if (lines.length > 3) {
      lines = lines.slice(0, 3);
      lines[2] = ellipsisToWidth(ctx, lines[2], box.w * 0.94);
    }
    var lineH = size * 1.15;
    var blockH = lines.length * lineH;
    var y = box.y + (box.h - blockH) / 2 + lineH / 2;
    lines.forEach(function (line, index) {
      ctx.fillText(ellipsisToWidth(ctx, line, box.w * 0.94), box.x + box.w / 2, y + index * lineH);
    });
  }

  function drawPlace(ctx, box, model) {
    var name = model.words;
    var detail = model.placeDetail || '';
    var wide = box.w > box.h * 1.25;
    var pinBox;
    var textBox;
    if (wide) {
      var pinW = Math.min(box.w * 0.3, box.h);
      pinBox = { x: box.x, y: box.y, w: pinW, h: box.h };
      textBox = { x: box.x + pinW, y: box.y, w: box.w - pinW, h: box.h };
    } else {
      var pinH = box.h * (detail ? 0.36 : 0.5);
      pinBox = { x: box.x, y: box.y, w: box.w, h: pinH };
      textBox = { x: box.x, y: box.y + pinH, w: box.w, h: box.h - pinH };
    }
    withIcon(ctx, pinBox, ICONS.pin, 0.05);
    if (!name && !detail) return;
    if (!detail) {
      drawTextBlock(ctx, name, textBox, true);
      return;
    }
    if (!name) {
      drawDetail(ctx, detail, textBox);
      return;
    }
    if (textBox.h < 36 || textBox.h < textBox.w * 0.38) {
      drawTextBlock(ctx, name, textBox, true);
      return;
    }
    var nameH = textBox.h * 0.58;
    drawTextBlock(ctx, name, { x: textBox.x, y: textBox.y, w: textBox.w, h: nameH }, true);
    drawDetail(ctx, detail, { x: textBox.x, y: textBox.y + nameH, w: textBox.w, h: textBox.h - nameH });
  }

  function drawEmojiMark(ctx, box, emoji) {
    var side = Math.floor(Math.min(box.w, box.h) * 0.9);
    if (side < 8 || !emoji) return;
    var off = document.createElement('canvas');
    off.width = side;
    off.height = side;
    var octx = off.getContext('2d', { willReadFrequently: true });
    octx.clearRect(0, 0, side, side);
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    var font = Math.floor(side * 0.78) + 'px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    octx.font = font;
    octx.fillText(emoji, side / 2, side / 2 + side * 0.06);
    var image;
    try {
      image = octx.getImageData(0, 0, side, side);
    } catch (err) {
      image = null;
    }
    if (image) {
      var data = image.data;
      var minLum = 255;
      var opaque = 0;
      var i;
      for (i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 16) continue;
        opaque += 1;
        var lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        if (lum < minLum) minLum = lum;
      }
      var flat = minLum > 150;
      for (i = 0; i < data.length; i += 4) {
        var alpha = data[i + 3];
        var tone = 255;
        if (alpha >= 16 && opaque > 8) {
          var value = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          if (flat || value < 168) tone = 0;
        }
        data[i] = tone;
        data[i + 1] = tone;
        data[i + 2] = tone;
        data[i + 3] = 255;
      }
      octx.putImageData(image, 0, 0);
    } else {
      octx.fillStyle = '#ffffff';
      octx.fillRect(0, 0, side, side);
      octx.fillStyle = '#000000';
      octx.font = font;
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.fillText(emoji, side / 2, side / 2 + side * 0.06);
    }
    ctx.drawImage(off, box.x + (box.w - side) / 2, box.y + (box.h - side) / 2);
  }

  function renderPageSticker(canvas, model, sticker) {
    var width = canvas.width;
    var height = canvas.height;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    if (!model) return;
    var metrics = pageMetrics(sticker, width, height);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = Math.max(1.5, width / sticker.widthMm * 0.32);
    ctx.lineJoin = 'round';
    if (metrics.round) {
      ctx.beginPath();
      ctx.arc(metrics.cx, metrics.cy, metrics.radius, 0, Math.PI * 2);
      ctx.stroke();
    } else if (metrics.frame) {
      strokeRoundRect(ctx, metrics.frame.x, metrics.frame.y, metrics.frame.w, metrics.frame.h, metrics.radius);
    }
    var box = metrics.content;
    if (model.designId === 'place') {
      drawPlace(ctx, box, model);
      return;
    }
    if (model.emoji) {
      drawEmojiMark(ctx, box, model.emoji);
      return;
    }
    if (model.icon && ICONS[model.icon]) {
      withIcon(ctx, box, ICONS[model.icon], model.icon === 'kiss' ? 0.04 : 0.05);
      return;
    }
    if (model.hearts) {
      drawFelt(ctx, box, model);
      return;
    }
    if (model.kicker) {
      drawLabeled(ctx, model.kicker, model.words, box);
      return;
    }
    if (model.ruled) drawPhrase(ctx, model.words, box);
    else drawComment(ctx, model.words, box);
  }

  function renderCard(canvas, model, sticker) {
    if (model && model.mode === 'page') renderPageSticker(canvas, model, sticker);
    else renderSticker(canvas, model, sticker);
  }

  function showPage(model) {
    els.error.textContent = '';
    els.link.removeAttribute('aria-invalid');
    els.badge.hidden = true;
    els.resolved.hidden = true;
    els.clean.hidden = true;
    els.sheetHint.hidden = true;
    var note = pageWarning(stickerById(model.sizeKey), model);
    els.warn.hidden = !note;
    els.warn.textContent = note;
  }

  function paintDesignButtons() {
    var buttons = els.pageFields.querySelectorAll('[data-design]');
    for (var i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute('data-design') === selectedDesign;
      buttons[i].classList.toggle('is-on', on);
      buttons[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  function paintHeartButtons() {
    var buttons = els.heartRow.children;
    for (var i = 0; i < buttons.length; i++) {
      var on = i < heartCount;
      buttons[i].classList.toggle('is-on', on);
      buttons[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  function parseLatLng(text) {
    var source = String(text || '').trim();
    var at = source.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    if (at) return { lat: +at[1], lng: +at[2] };
    var query = source.match(/[?&](?:ll|q|query|destination)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/i);
    if (query) return { lat: +query[1], lng: +query[2] };
    var mlat = source.match(/[?&]mlat=(-?\d+(?:\.\d+)?)[^#]*[?&]mlon=(-?\d+(?:\.\d+)?)/i);
    if (mlat) return { lat: +mlat[1], lng: +mlat[2] };
    var hash = source.match(/#map=\d+\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/);
    if (hash) return { lat: +hash[1], lng: +hash[2] };
    var pair = source.match(/^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (pair && Math.abs(+pair[1]) <= 90 && Math.abs(+pair[2]) <= 180) {
      return { lat: +pair[1], lng: +pair[2] };
    }
    return null;
  }

  function textFromMapsLink(text) {
    try {
      var url = new URL(String(text || '').trim());
      var q = url.searchParams.get('q') || url.searchParams.get('query') || '';
      if (q && !parseLatLng(q)) return q;
    } catch (err) {
      return '';
    }
    return '';
  }

  function tidyPlacePart(value) {
    var text = String(value || '').trim();
    if (!text || /ward\s*\d+/i.test(text)) return '';
    return text;
  }

  function shortPlace(item) {
    var address = item.address || {};
    var name = String(item.name || '').trim();
    var street = tidyPlacePart([address.house_number, address.road].filter(Boolean).join(' '));
    if (street && name && street.toLowerCase() === name.toLowerCase()) street = '';
    var area = tidyPlacePart(address.suburb || address.neighbourhood || address.quarter || '');
    var city = tidyPlacePart(address.city || address.town || address.village || address.hamlet || address.municipality || '');
    var bits = [];
    if (street) bits.push(street);
    if (area && bits.indexOf(area) === -1) bits.push(area);
    else if (city && bits.indexOf(city) === -1) bits.push(city);
    if (bits.length) return bits.join(', ');
    var parts = String(item.display_name || '').split(',').map(function (part) {
      return tidyPlacePart(part);
    }).filter(function (part) {
      return part && part.toLowerCase() !== name.toLowerCase();
    });
    return parts.slice(0, 2).join(', ');
  }

  function nameFromPlace(item) {
    var address = item.address || {};
    return item.name || address.amenity || address.tourism || address.shop || address.leisure || address.road || shortPlace(item);
  }

  function showPlaceMeta() {
    var known = place.lat != null && place.lng != null;
    els.placeMeta.hidden = !known;
    els.placeQr.hidden = !known;
    if (!known) return;
    els.placeMeta.textContent = coordLabel(place.lat, place.lng) + ' · ' + place.link;
  }

  function pinIcon() {
    return L.divIcon({
      className: 'place-pin',
      html: '<span></span>',
      iconSize: [16, 16],
      iconAnchor: [8, 8]
    });
  }

  function movePlaceMarker(lat, lng, zoom) {
    if (!placeMap) return;
    if (!placeMarker) placeMarker = L.marker([lat, lng], { icon: pinIcon() }).addTo(placeMap);
    else placeMarker.setLatLng([lat, lng]);
    placeMap.setView([lat, lng], zoom || Math.max(placeMap.getZoom(), 16));
  }

  function applyFoundPlace(found) {
    var name = String(found.name || '').trim();
    if (!drafts.place || drafts.place === place.autoName) {
      if (name) {
        drafts.place = name;
        place.autoName = name;
        if (selectedDesign === 'place') els.words.value = name;
      }
    } else if (name) {
      place.autoName = name;
    }
    place.address = String(found.address || '').trim();
    place.lat = found.lat;
    place.lng = found.lng;
    place.link = mapsLink(found.lat, found.lng);
    els.placeAddress.value = place.address;
    showPlaceMeta();
    movePlaceMarker(found.lat, found.lng);
    els.placeStatus.textContent = name
      ? 'Set to ' + name + '. Change the name if you want different words on the sticker.'
      : 'Pin set. Add the name you want on the sticker.';
    if (mode === 'page' && selectedDesign === 'place') {
      previewPage();
      queueRefresh(0);
    }
  }

  function fetchJson(url) {
    return fetch(url, { headers: { 'Accept': 'application/json' } }).then(function (response) {
      if (!response.ok) throw new Error('lookup');
      return response.json();
    });
  }

  function fromPhoton(feature) {
    if (!feature || !feature.geometry) return null;
    var props = feature.properties || {};
    var coords = feature.geometry.coordinates || [];
    if (coords.length < 2 || !isFinite(+coords[0]) || !isFinite(+coords[1])) return null;
    var street = [props.housenumber, props.street].filter(Boolean).join(' ');
    var area = props.district || props.locality || props.city || props.state || '';
    if (street && props.name && street.toLowerCase() === String(props.name).toLowerCase()) street = '';
    var bits = [];
    if (street) bits.push(street);
    if (area && bits.indexOf(area) === -1) bits.push(area);
    return {
      name: props.name || street || area || '',
      address: bits.join(', '),
      lat: +coords[1],
      lng: +coords[0]
    };
  }

  function lookupLatLng(lat, lng) {
    var now = Date.now();
    if (now - placeLookupAt < 700) return;
    placeLookupAt = now;
    els.placeStatus.textContent = 'Looking up that spot…';
    var photon = 'https://photon.komoot.io/reverse?lat=' + encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lng);
    fetchJson('https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=' + encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lng)).then(function (item) {
      if (!item || item.error) {
        applyFoundPlace({ name: '', address: '', lat: lat, lng: lng });
        return;
      }
      applyFoundPlace({
        name: nameFromPlace(item),
        address: shortPlace(item),
        lat: lat,
        lng: lng
      });
    }).catch(function () {
      return fetchJson(photon).then(function (data) {
        var found = fromPhoton(data.features && data.features[0]);
        if (!found) throw new Error('none');
        found.lat = lat;
        found.lng = lng;
        applyFoundPlace(found);
      });
    }).catch(function () {
      applyFoundPlace({ name: '', address: '', lat: lat, lng: lng });
      els.placeStatus.textContent = 'The pin is set. The address lookup didn’t answer, so you can still print the coordinates.';
    });
  }

  function lookupQuery(raw) {
    var text = String(raw || '').trim();
    if (!text) {
      els.placeStatus.textContent = 'Type an address, coordinates, or a maps link.';
      return;
    }
    var coords = parseLatLng(text);
    if (coords) {
      lookupLatLng(coords.lat, coords.lng);
      return;
    }
    var fromLink = /^https?:\/\//i.test(text) ? textFromMapsLink(text) : '';
    var query = fromLink || text;
    if (/^https?:\/\//i.test(query)) {
      els.placeStatus.textContent = 'That link has no coordinates. Paste the full maps address, or search for the place name.';
      return;
    }
    var now = Date.now();
    if (now - placeLookupAt < 700) return;
    placeLookupAt = now;
    els.placeStatus.textContent = 'Searching…';
    var photon = 'https://photon.komoot.io/api/?limit=1&q=' + encodeURIComponent(query);
    fetchJson('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&q=' + encodeURIComponent(query)).then(function (items) {
      var item = items && items[0];
      if (!item) {
        els.placeStatus.textContent = 'Nothing matched. Try a street and a city, or tap the map.';
        return;
      }
      applyFoundPlace({
        name: nameFromPlace(item),
        address: shortPlace(item),
        lat: +item.lat,
        lng: +item.lon
      });
    }).catch(function () {
      return fetchJson(photon).then(function (data) {
        var found = fromPhoton(data.features && data.features[0]);
        if (!found) {
          els.placeStatus.textContent = 'Nothing matched. Try a street and a city, or tap the map.';
          return;
        }
        applyFoundPlace(found);
      });
    }).catch(function () {
      els.placeStatus.textContent = 'The search didn’t answer. Check the connection, or tap the map.';
    });
  }

  function ensurePlaceMap() {
    if (placeMap) {
      setTimeout(function () { placeMap.invalidateSize(); }, 80);
      return;
    }
    if (typeof L === 'undefined') {
      els.placeStatus.textContent = 'The map didn’t load. Search or paste a link still works.';
      return;
    }
    placeMap = L.map(els.placeMapEl, { scrollWheelZoom: false }).setView([20, 0], 2);
    var tiles = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: '&copy; Esri'
    });
    var sawTile = false;
    var announcedTile = false;
    tiles.on('tileload', function () { sawTile = true; });
    tiles.on('tileerror', function () {
      if (sawTile || announcedTile) return;
      announcedTile = true;
      setTimeout(function () {
        if (sawTile) return;
        els.placeStatus.textContent = 'The map pictures didn’t load. Search, paste a link, or type the coordinates still works.';
      }, 1200);
    });
    tiles.addTo(placeMap);
    placeMap.on('click', function (event) {
      lookupLatLng(event.latlng.lat, event.latlng.lng);
    });
    if (place.lat != null && place.lng != null) movePlaceMarker(place.lat, place.lng, 16);
    setTimeout(function () { placeMap.invalidateSize(); }, 120);
  }

  function usePlaceForQr() {
    if (!place.link) return;
    els.link.value = place.link;
    var name = String(drafts.place || '').trim();
    if (name) els.caption.value = name;
    setMode('qr');
  }

  function syncPageFields() {
    var design = designById(selectedDesign);
    els.wordsField.hidden = !design.field;
    els.heartsField.hidden = !design.hearts;
    els.placeTools.hidden = !design.place;
    if (design.field) {
      els.wordsLabel.textContent = design.label;
      els.words.value = drafts[design.field];
      els.words.placeholder = design.placeholder || '';
      els.wordsHelp.textContent = design.help;
    }
    if (design.place) {
      els.placeAddress.value = place.address;
      els.placeCoords.checked = place.printCoords;
      showPlaceMeta();
      ensurePlaceMap();
    }
    paintDesignButtons();
    paintHeartButtons();
    paintEmojiTabs();
    renderEmojiGrid();
  }

  function previewPage() {
    if (mode !== 'page') return;
    current = pageModel();
    syncSize();
    paintPreview();
    showPage(current);
    setButtons(true);
  }

  function selectDesign(id) {
    selectedDesign = id;
    syncPageFields();
    previewPage();
    queueRefresh(0);
  }

  function setMode(next) {
    if (mode === next) return;
    mode = next;
    var page = mode === 'page';
    els.modeQr.classList.toggle('is-on', !page);
    els.modePage.classList.toggle('is-on', page);
    els.modeQr.setAttribute('aria-pressed', page ? 'false' : 'true');
    els.modePage.setAttribute('aria-pressed', page ? 'true' : 'false');
    els.qrFields.hidden = page;
    els.pageFields.hidden = !page;
    els.link.required = !page;
    els.qrOnly.hidden = page;
    syncSize();
    if (page) {
      syncPageFields();
      previewPage();
      refresh();
      return;
    }
    if (!els.link.value.trim()) {
      showEmpty();
      return;
    }
    refresh();
  }

  function emojiCatalog() {
    return (typeof STORY_EMOJI !== 'undefined' && STORY_EMOJI) || [];
  }

  var emojiFitCache = null;

  function emojiFits(glyph) {
    if (!emojiFitCache) emojiFitCache = {};
    if (emojiFitCache[glyph] != null) return emojiFitCache[glyph];
    if (!emojiFits._check) emojiFits._check = createEmojiFitCheck();
    var ok = emojiFits._check(glyph);
    emojiFitCache[glyph] = ok;
    return ok;
  }

  function createEmojiFitCheck() {
    var span = document.createElement('span');
    span.setAttribute('aria-hidden', 'true');
    span.style.cssText = 'position:absolute;left:-9999px;top:0;white-space:nowrap;font-size:32px;line-height:1;font-family:"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif;';
    document.body.appendChild(span);
    span.textContent = '😀';
    var base = span.getBoundingClientRect().width || 32;
    var canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 48;
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.font = '40px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    function snap(text) {
      ctx.clearRect(0, 0, 48, 48);
      ctx.fillText(text, 24, 26);
      return ctx.getImageData(0, 0, 48, 48).data;
    }
    var missing = new Uint8ClampedArray(snap(String.fromCodePoint(0x1FFFE)));
    return function (glyph) {
      span.textContent = glyph;
      var width = span.getBoundingClientRect().width;
      if (!(width > 0 && width <= base * 1.25)) return false;
      var data = snap(glyph);
      for (var i = 0; i < data.length; i += 4) {
        if (data[i] !== missing[i] || data[i + 1] !== missing[i + 1] || data[i + 2] !== missing[i + 2] || data[i + 3] !== missing[i + 3]) {
          return true;
        }
      }
      return false;
    };
  }

  function emojiLabel(item) {
    var words = String(item.k || '').split(' ').filter(Boolean);
    var label = [];
    for (var i = 0; i < words.length && label.length < 4; i++) {
      if (label.indexOf(words[i]) === -1) label.push(words[i]);
    }
    return label.join(' ') || item.e;
  }

  function findEmojiItem(glyph) {
    var groups = emojiCatalog();
    for (var i = 0; i < groups.length; i++) {
      var items = groups[i].items;
      for (var j = 0; j < items.length; j++) {
        var item = items[j];
        if (item.e === glyph) return item;
        if (item.s && item.s.indexOf(glyph) !== -1) return item;
      }
    }
    return null;
  }

  function paintEmojiTabs() {
    var tabs = els.emojiTabs.children;
    for (var i = 0; i < tabs.length; i++) {
      var on = !emojiQuery && tabs[i].getAttribute('data-group') === emojiGroup;
      tabs[i].classList.toggle('is-on', on);
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
  }

  function renderEmojiTones() {
    var family = selectedDesign === 'emoji' ? findEmojiItem(selectedEmoji) : null;
    if (!family || !family.s || !family.s.length) {
      els.emojiTones.hidden = true;
      els.emojiTones.innerHTML = '';
      return;
    }
    var tones = [family.e].concat(family.s).filter(emojiFits);
    if (tones.length < 2) {
      els.emojiTones.hidden = true;
      els.emojiTones.innerHTML = '';
      return;
    }
    els.emojiTones.hidden = false;
    els.emojiTones.innerHTML = '';
    tones.forEach(function (glyph) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'emoji-tone';
      button.textContent = glyph;
      button.title = 'Skin tone';
      button.setAttribute('aria-label', glyph === family.e ? 'Default tone' : 'Skin tone');
      var on = glyph === selectedEmoji;
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.addEventListener('click', function () {
        selectedEmoji = glyph;
        selectDesign('emoji');
      });
      els.emojiTones.appendChild(button);
    });
  }

  function renderEmojiGrid() {
    var groups = emojiCatalog();
    var query = emojiQuery.trim().toLowerCase();
    var picks = [];
    if (!groups.length) {
      els.emojiGrid.innerHTML = '<p class="emoji-empty">The emoji list didn’t load. Refresh the page.</p>';
      return;
    }
    if (query) {
      for (var i = 0; i < groups.length && picks.length < 180; i++) {
        var items = groups[i].items;
        for (var j = 0; j < items.length && picks.length < 180; j++) {
          if (items[j].k.indexOf(query) !== -1 || items[j].e.indexOf(query) !== -1) picks.push(items[j]);
        }
      }
    } else {
      for (var g = 0; g < groups.length; g++) {
        if (groups[g].id === emojiGroup) {
          picks = groups[g].items;
          break;
        }
      }
    }
    picks = picks.filter(function (item) { return emojiFits(item.e); });
    els.emojiGrid.innerHTML = '';
    if (!picks.length) {
      els.emojiGrid.innerHTML = '<p class="emoji-empty">Nothing matches.</p>';
      renderEmojiTones();
      return;
    }
    var frag = document.createDocumentFragment();
    picks.forEach(function (item) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'emoji-btn';
      button.textContent = item.e;
      button.title = emojiLabel(item);
      button.setAttribute('role', 'option');
      button.setAttribute('aria-label', emojiLabel(item));
      var on = selectedDesign === 'emoji' && item.e === selectedEmoji;
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-selected', on ? 'true' : 'false');
      button.addEventListener('click', function () {
        selectedEmoji = item.e;
        selectDesign('emoji');
      });
      frag.appendChild(button);
    });
    els.emojiGrid.appendChild(frag);
    renderEmojiTones();
  }

  function buildEmojiPicker() {
    var groups = emojiCatalog();
    groups.forEach(function (group) {
      var tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'emoji-tab';
      tab.textContent = group.icon;
      tab.title = group.name;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('data-group', group.id);
      tab.setAttribute('aria-label', group.name);
      tab.addEventListener('click', function () {
        emojiGroup = group.id;
        emojiQuery = '';
        els.emojiSearch.value = '';
        paintEmojiTabs();
        renderEmojiGrid();
        els.emojiGrid.scrollTop = 0;
      });
      els.emojiTabs.appendChild(tab);
    });
    paintEmojiTabs();
    renderEmojiGrid();
  }

  function buildCatalog() {
    buildEmojiPicker();
    DESIGNS.forEach(function (design) {
      if (design.group !== 'note') return;
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'note-btn';
      if (design.preset) button.classList.add('is-phrase');
      button.setAttribute('data-design', design.id);
      button.setAttribute('aria-pressed', 'false');
      button.textContent = design.name;
      button.addEventListener('click', function () { selectDesign(design.id); });
      els.noteGrid.appendChild(button);
    });
    for (var n = 1; n <= 5; n++) {
      var heart = document.createElement('button');
      heart.type = 'button';
      heart.className = 'heart-btn';
      heart.setAttribute('aria-label', n + (n === 1 ? ' heart' : ' hearts'));
      heart.innerHTML = HEART_SVG;
      (function (count) {
        heart.addEventListener('click', function () {
          heartCount = count;
          paintHeartButtons();
          previewPage();
          queueRefresh(0);
        });
      })(n);
      els.heartRow.appendChild(heart);
    }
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
    if (model.mode === 'page') {
      return ['page', model.sizeKey, model.designId, model.emoji || '', model.words, model.hearts, model.placeDetail || ''].join('|');
    }
    return [model.sizeKey, model.ec, model.href, model.caption].join('|');
  }

  function readForm() {
    if (mode === 'page') return { ok: true, model: pageModel() };
    var parsed = parseInput(els.link.value);
    if (!parsed.ok) return parsed;
    var sizeKey = selectedSize();
    var choice = chooseEc(parsed.href, qrPixelsFor(stickerById(sizeKey)));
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
    if (scale < 4) return 'This sticker is too small to scan reliably. A 50 × 50 mm label is a safer print.';
    if (scale < 8) return 'The squares are small on this sticker. A larger label will scan more easily.';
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
    els.sheetHint.hidden = false;
    els.badge.hidden = true;
    els.resolved.hidden = true;
    els.clean.hidden = true;
    els.warn.hidden = true;
    els.error.textContent = '';
    els.status.textContent = '';
    els.link.removeAttribute('aria-invalid');
    els.access.textContent = ACCESS.empty;
    els.captionHelp.textContent = CAPTION_HELP.empty;
    paintPreview();
  }

  function showInvalid(message) {
    clearFile();
    els.sheetHint.hidden = false;
    els.badge.hidden = true;
    els.resolved.hidden = true;
    els.clean.hidden = true;
    els.warn.hidden = true;
    els.status.textContent = '';
    els.error.textContent = message;
    els.link.setAttribute('aria-invalid', 'true');
    els.access.textContent = ACCESS.empty;
    els.captionHelp.textContent = CAPTION_HELP.empty;
    paintPreview();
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
    els.sheetHint.hidden = true;
    if (model.strippedPassword) {
      notes.push('The username and password in that link were left out. A printed code is a poor place for them.');
    }
    if (model.pathNote) notes.push(model.pathNote);
    if (densityNote(model.scale)) notes.push(densityNote(model.scale));
    els.warn.hidden = notes.length === 0;
    els.warn.textContent = notes.join(' ');
  }

  function previewSize(sticker) {
    var sheetWidth = els.sheet.clientWidth || 320;
    var maxW = Math.max(140, sheetWidth - 48);
    var maxH = 460;
    var perMm = Math.min(maxW / sticker.widthMm, maxH / sticker.heightMm);
    return {
      cssW: Math.max(18, Math.round(sticker.widthMm * perMm)),
      cssH: Math.max(18, Math.round(sticker.heightMm * perMm))
    };
  }

  function paintPreview() {
    var sticker = stickerById(selectedId);
    var canvas = els.face;
    var size = previewSize(sticker);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = size.cssW + 'px';
    canvas.style.height = size.cssH + 'px';
    canvas.width = Math.round(size.cssW * dpr);
    canvas.height = Math.round(size.cssH * dpr);
    if (!current) {
      renderCard(canvas, null, sticker);
      return;
    }
    if (current.mode === 'page') {
      renderPageSticker(canvas, current, sticker);
      return;
    }
    var choice;
    try {
      choice = chooseEc(current.href, qrPixelsFor(sticker));
    } catch (err) {
      renderCard(canvas, null, sticker);
      return;
    }
    renderSticker(canvas, {
      href: current.href,
      ec: choice.ec,
      caption: current.caption,
      hostLabel: current.hostLabel
    }, sticker);
  }

  function setPrintImage(blob, sticker, model) {
    if (printUrl) URL.revokeObjectURL(printUrl);
    printUrl = URL.createObjectURL(blob);
    els.printImg.src = printUrl;
    els.printImg.style.width = sticker.widthMm + 'mm';
    els.printImg.style.height = sticker.heightMm + 'mm';
    els.printImg.alt = model.mode === 'page'
      ? 'Marklife ' + sticker.name + ' sticker, ' + model.designName + (model.words ? '. ' + model.words : '')
      : 'Marklife ' + sticker.name + ' sticker for ' + model.hostLabel + '. ' + model.caption;
    document.body.classList.add('has-print');
    setPageSize(sticker);
    return els.printImg.decode().catch(function () {});
  }

  function build(model) {
    var id = ++prepareId;
    var key = fileKey(model);
    var sticker = stickerById(model.sizeKey);
    return loadAssets().then(function () {
      if (id !== prepareId) return null;
      var px = stickerPixels(sticker);
      var card = document.createElement('canvas');
      card.width = px.width;
      card.height = px.height;
      renderCard(card, model, sticker);
      var jobs = [toPngBlob(card)];
      if (model.mode !== 'page') {
        var qr = document.createElement('canvas');
        renderQrOnly(qr, model, contentBox(sticker, px.width, px.height).size);
        jobs.push(toPngBlob(qr));
      }
      return Promise.all(jobs);
    }).then(function (blobs) {
      if (!blobs || id !== prepareId) return null;
      var next = {
        key: key,
        cardBlob: blobs[0],
        qrBlob: blobs[1] || null,
        cardName: 'marklife-' + sticker.file + '-' + model.slug + '.png',
        qrName: model.mode === 'page' ? '' : 'qr-' + model.slug + '-' + sticker.file + '.png',
        sticker: sticker
      };
      prepared = next;
      return setPrintImage(blobs[0], sticker, model).then(function () {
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
    if (model.mode === 'page') showPage(model);
    else showMeta(model);
    return loadAssets().then(function () {
      if (id !== updateId) return null;
      current = model;
      paintPreview();
      return model;
    }).then(function (drawn) {
      if (!drawn || id !== updateId) return null;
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
      els.sheetHint.textContent = 'The code generator didn’t load. Refresh the page.';
      els.error.textContent = 'The code generator didn’t load. Refresh the page.';
      return;
    }

    buildStickerMenu();
    buildCatalog();
    syncSize();
    paintPreview();
    setButtons(false);

    els.modeQr.addEventListener('click', function () { setMode('qr'); });
    els.modePage.addEventListener('click', function () { setMode('page'); });
    els.words.addEventListener('input', function () {
      var design = designById(selectedDesign);
      if (!design.field) return;
      drafts[design.field] = els.words.value;
      if (mode !== 'page') return;
      previewPage();
      queueRefresh(80);
    });
    els.placeFind.addEventListener('click', function () { lookupQuery(els.placeQuery.value); });
    els.placeQuery.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      lookupQuery(els.placeQuery.value);
    });
    els.placeHere.addEventListener('click', function () {
      if (!navigator.geolocation) {
        els.placeStatus.textContent = 'This browser can’t share where you are. Search or tap the map.';
        return;
      }
      els.placeStatus.textContent = 'Finding where you are…';
      navigator.geolocation.getCurrentPosition(function (pos) {
        lookupLatLng(pos.coords.latitude, pos.coords.longitude);
      }, function () {
        els.placeStatus.textContent = 'The location was blocked. Search or tap the map.';
      }, { enableHighAccuracy: true, timeout: 8000 });
    });
    els.placeAddress.addEventListener('input', function () {
      place.address = els.placeAddress.value;
      if (mode === 'page' && selectedDesign === 'place') {
        previewPage();
        queueRefresh(80);
      }
    });
    els.placeCoords.addEventListener('change', function () {
      place.printCoords = els.placeCoords.checked;
      if (mode === 'page' && selectedDesign === 'place') {
        previewPage();
        queueRefresh(0);
      }
    });
    els.emojiSearch.addEventListener('input', function () {
      emojiQuery = els.emojiSearch.value;
      paintEmojiTabs();
      renderEmojiGrid();
    });
    els.emojiSearch.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') event.preventDefault();
    });
    els.placeQr.addEventListener('click', usePlaceForQr);

    els.form.addEventListener('submit', function (event) {
      event.preventDefault();
      downloadCard();
    });
    els.qrOnly.addEventListener('click', downloadQr);
    els.print.addEventListener('click', printCard);

    els.link.addEventListener('input', function () {
      if (mode === 'page') return;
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
      if (mode === 'page') return;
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
      if (mode === 'page' || !els.link.value.trim()) return;
      buttonsForInput();
      queueRefresh(80);
    });
    els.dropTracking.addEventListener('change', function () {
      if (mode === 'page' || !els.link.value.trim()) return;
      buttonsForInput();
      queueRefresh(0);
    });
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        try {
          paintPreview();
        } catch (err) {
          /* keep the previous stickers */
        }
      }, 150);
    });
  }

  function buildStickerMenu() {
    var groups = ['15 mm tape', '2 inch roll'];
    groups.forEach(function (title) {
      var group = document.createElement('optgroup');
      group.label = title;
      STICKERS.forEach(function (sticker) {
        if (sticker.group !== title) return;
        var option = document.createElement('option');
        option.value = sticker.id;
        option.textContent = sticker.name;
        if (sticker.id === selectedId) option.selected = true;
        group.appendChild(option);
      });
      els.sticker.appendChild(group);
    });
    els.sticker.addEventListener('change', function () {
      selectedId = els.sticker.value;
      syncSize();
      paintPreview();
      if (mode !== 'page' && !els.link.value.trim()) return;
      buttonsForInput();
      queueRefresh(0);
    });
  }

  init();
})();
