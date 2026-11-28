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
  var selectedId = '50x50';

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
    els.face.setAttribute('aria-label', sticker.name + ' Marklife sticker');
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
    els.qrOnly.disabled = !enabled;
    els.print.disabled = !enabled;
  }

  function loadFonts() {
    if (!fontsReady) {
      fontsReady = Promise.all([
        document.fonts.load('600 48px "Crimson Text"'),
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
      renderSticker(canvas, null, sticker);
      return;
    }
    var choice;
    try {
      choice = chooseEc(current.href, qrPixelsFor(sticker));
    } catch (err) {
      renderSticker(canvas, null, sticker);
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
    els.printImg.alt = 'Marklife ' + sticker.name + ' sticker for ' + model.hostLabel + '. ' + model.caption;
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
      var qr = document.createElement('canvas');
      card.width = px.width;
      card.height = px.height;
      renderSticker(card, model, sticker);
      renderQrOnly(qr, model, contentBox(sticker, px.width, px.height).size);
      return Promise.all([toPngBlob(card), toPngBlob(qr)]);
    }).then(function (blobs) {
      if (!blobs || id !== prepareId) return null;
      var next = {
        key: key,
        cardBlob: blobs[0],
        qrBlob: blobs[1],
        cardName: 'marklife-' + sticker.file + '-' + model.slug + '.png',
        qrName: 'qr-' + model.slug + '-' + sticker.file + '.png',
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
    showMeta(model);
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
    syncSize();
    paintPreview();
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
      if (!els.link.value.trim()) return;
      buttonsForInput();
      queueRefresh(0);
    });
  }

  init();
})();
