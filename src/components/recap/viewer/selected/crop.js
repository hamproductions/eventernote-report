const CROP = { image: null, blob: null, url: '', name: '', box: null, ratio: 0, view: null, drag: null, bound: false, session: 0 };
const cropSize = () => {
  const { w, h } = CROP.box, scale = Math.min(1080 / w, 16000 / h, Math.sqrt(16000000 / (w * h)));
  return { width: Math.max(1, Math.floor(w * scale)), height: Math.max(1, Math.floor(h * scale)) };
};
const drawCropper = () => {
  if (!state.crop || !CROP.image) return;
  const canvas = $('#crop-canvas'), area = canvas.getBoundingClientRect(), density = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(area.width * density); canvas.height = Math.round(area.height * density);
  const ctx = canvas.getContext('2d'), image = CROP.image, box = CROP.box;
  const scale = Math.min((area.width - 24) / image.width, (area.height - 24) / image.height);
  const x = (area.width - image.width * scale) / 2, y = (area.height - image.height * scale) / 2;
  CROP.view = { x, y, scale };
  ctx.setTransform(density, 0, 0, density, 0, 0);
  ctx.clearRect(0, 0, area.width, area.height);
  ctx.drawImage(image, x, y, image.width * scale, image.height * scale);
  const left = x + box.x * scale, top = y + box.y * scale, width = box.w * scale, height = box.h * scale;
  ctx.fillStyle = 'rgba(0,0,0,.65)';
  ctx.fillRect(x, y, image.width * scale, top - y);
  ctx.fillRect(x, top + height, image.width * scale, y + image.height * scale - top - height);
  ctx.fillRect(x, top, left - x, height);
  ctx.fillRect(left + width, top, x + image.width * scale - left - width, height);
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.strokeRect(left, top, width, height);
  ctx.fillStyle = getComputedStyle($('#device')).getPropertyValue('--recap-cyan');
  for (const [cx, cy] of [[left, top], [left + width, top], [left, top + height], [left + width, top + height]]) ctx.fillRect(cx - 5, cy - 5, 10, 10);
  const size = cropSize();
  $('#crop-size').textContent = `${size.width} × ${size.height} px`;
};
const cropPreset = value => {
  const image = CROP.image;
  if (!image) return;
  CROP.ratio = value.includes(':') ? value.split(':').map(Number).reduce((a, b) => a / b) : 0;
  if (value !== 'free') {
    const w = CROP.ratio ? Math.min(image.width, image.height * CROP.ratio) : image.width;
    const h = CROP.ratio ? w / CROP.ratio : image.height;
    CROP.box = { x: (image.width - w) / 2, y: (image.height - h) / 2, w, h };
  }
  for (const button of $('#crop-presets').children) button.setAttribute('aria-pressed', String(button.dataset.aspect === value));
  drawCropper();
};
const closeCropper = () => {
  CROP.session++; pauseModal(false); state.crop = false;
  $('#cropper').hidden = true;
  setModalInert(null);
  if (CROP.url) URL.revokeObjectURL(CROP.url);
  Object.assign(CROP, { image: null, blob: null, url: '', drag: null });
  $('#save').focus();
  rebase();
};
const cropPoint = event => {
  const area = $('#crop-canvas').getBoundingClientRect(), view = CROP.view;
  return { x: clamp((event.clientX - area.left - view.x) / view.scale, 0, CROP.image.width), y: clamp((event.clientY - area.top - view.y) / view.scale, 0, CROP.image.height) };
};
const cropRectangle = (anchor, point) => {
  const image = CROP.image, sx = point.x < anchor.x ? -1 : 1, sy = point.y < anchor.y ? -1 : 1;
  let w = Math.max(1, Math.abs(point.x - anchor.x)), h = Math.max(1, Math.abs(point.y - anchor.y));
  if (CROP.ratio) { w = Math.max(w, h * CROP.ratio); h = w / CROP.ratio; }
  const fit = Math.min(1, (sx < 0 ? anchor.x : image.width - anchor.x) / w, (sy < 0 ? anchor.y : image.height - anchor.y) / h);
  w *= fit; h *= fit;
  if (w < 1 || h < 1) return { ...CROP.box };
  return { x: sx < 0 ? anchor.x - w : anchor.x, y: sy < 0 ? anchor.y - h : anchor.y, w, h };
};
const bindCropper = () => {
  if (CROP.bound) return;
  CROP.bound = true;
  const canvas = $('#crop-canvas');
  $('#crop-close').addEventListener('click', closeCropper);
  $('#crop-reset').addEventListener('click', () => cropPreset('full'));
  $('#crop-presets').addEventListener('click', event => { if (event.target.dataset.aspect) cropPreset(event.target.dataset.aspect); });
  new ResizeObserver(drawCropper).observe($('#crop-view'));
  canvas.addEventListener('pointerdown', event => {
    if (!CROP.image) return;
    event.preventDefault(); canvas.focus(); canvas.setPointerCapture(event.pointerId);
    const point = cropPoint(event), box = { ...CROP.box }, tolerance = 14 / CROP.view.scale;
    const corners = [[box.x, box.y, box.x + box.w, box.y + box.h], [box.x + box.w, box.y, box.x, box.y + box.h], [box.x, box.y + box.h, box.x + box.w, box.y], [box.x + box.w, box.y + box.h, box.x, box.y]];
    const corner = corners.find(([x, y]) => Math.hypot(point.x - x, point.y - y) <= tolerance);
    const inside = point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h;
    CROP.drag = corner ? { anchor: { x: corner[2], y: corner[3] } } : inside && (box.w < CROP.image.width || box.h < CROP.image.height) ? { point, box } : { anchor: point };
  });
  canvas.addEventListener('pointermove', event => {
    if (!CROP.drag) return;
    const point = cropPoint(event), drag = CROP.drag;
    if (!CROP.ratio) for (const button of $('#crop-presets').children) button.setAttribute('aria-pressed', String(button.dataset.aspect === 'free'));
    CROP.box = drag.anchor ? cropRectangle(drag.anchor, point) : { ...drag.box, x: clamp(drag.box.x + point.x - drag.point.x, 0, CROP.image.width - drag.box.w), y: clamp(drag.box.y + point.y - drag.point.y, 0, CROP.image.height - drag.box.h) };
    drawCropper();
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { CROP.drag = null; });
  canvas.addEventListener('keydown', event => {
    if (!CROP.image || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation();
    const box = CROP.box, image = CROP.image, dx = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0, dy = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (event.shiftKey && CROP.ratio) {
      const w = clamp(box.w + dx * image.width / 100 + dy * image.height * CROP.ratio / 100, 1, Math.min(image.width - box.x, (image.height - box.y) * CROP.ratio));
      Object.assign(box, { w, h: w / CROP.ratio });
    } else if (event.shiftKey) CROP.box = cropRectangle({ x: box.x, y: box.y }, { x: clamp(box.x + box.w + dx * image.width / 100, box.x + 1, image.width), y: clamp(box.y + box.h + dy * image.height / 100, box.y + 1, image.height) });
    else Object.assign(box, { x: clamp(box.x + dx * image.width / 100, 0, image.width - box.w), y: clamp(box.y + dy * image.height / 100, 0, image.height - box.h) });
    drawCropper();
  });
  $('#crop-download').addEventListener('click', async () => {
    if (!CROP.image) return;
    const button = $('#crop-download'), session = CROP.session, name = CROP.name; button.disabled = true;
    try {
      const box = CROP.box, image = CROP.image;
      let blob = CROP.blob;
      if (box.x || box.y || box.w !== image.width || box.h !== image.height) {
        const output = document.createElement('canvas'), size = cropSize();
        output.width = size.width; output.height = size.height;
        output.getContext('2d').drawImage(image, box.x, box.y, box.w, box.h, 0, 0, output.width, output.height);
        blob = await new Promise(resolve => output.toBlob(resolve, 'image/png'));
      }
      if (!blob) throw new Error('Empty crop');
      if (session !== CROP.session) return;
      downloadTicket(blob, name); closeCropper();
    } catch { $('#crop-size').textContent = UI[state.locale].failed; }
    finally { if (session === CROP.session) button.disabled = false; }
  });
};
const openCropper = async (source, name, paused) => {
  if (state.crop) return;
  const session = ++CROP.session;
  bindCropper(); pauseModal(true); state.crop = true;
  if (typeof paused === 'boolean') state.modalPaused = paused;
  const ja = state.locale === 'ja', dialog = $('#cropper');
  $('#crop-title').textContent = ja ? '保存する範囲' : 'Choose the crop';
  $('#crop-close').textContent = ja ? 'キャンセル' : 'Cancel';
  $('#crop-reset').textContent = ja ? '全体に戻す' : 'Reset';
  $('#crop-download').textContent = ja ? 'この範囲で保存' : 'Download crop';
  $('#crop-help').textContent = ja ? 'ドラッグで範囲を選択。枠の中をドラッグすると移動できます。' : 'Drag to select. Drag inside the frame to move it.';
  $('#crop-full').textContent = ja ? '全体' : 'Full image';
  $('#crop-free').textContent = ja ? '自由' : 'Free';
  $('#crop-size').textContent = UI[state.locale].loading;
  $('#crop-download').disabled = true; $('#crop-reset').disabled = true;
  for (const button of $('#crop-presets').children) button.disabled = true;
  $('#crop-canvas').setAttribute('aria-label', ja ? '切り抜き範囲。矢印キーで移動、Shiftと矢印キーでサイズ変更' : 'Crop selection. Arrow keys move; Shift and arrows resize.');
  dialog.hidden = false; setModalInert(dialog); $('#crop-close').focus(); rebase();
  try {
    const blob = typeof source === 'function' ? await source() : source;
    if (!state.crop || session !== CROP.session) return;
    CROP.url = URL.createObjectURL(blob);
    const image = new Image(); image.src = CROP.url; await image.decode();
    if (!state.crop || session !== CROP.session) return;
    Object.assign(CROP, { image, blob, name, ratio: 0, box: { x: 0, y: 0, w: image.width, h: image.height } });
    $('#crop-download').disabled = false; $('#crop-reset').disabled = false;
    for (const button of $('#crop-presets').children) button.disabled = false;
    cropPreset('full');
  } catch { if (session === CROP.session) { closeCropper(); $('#status').textContent = UI[state.locale].failed; } }
};
const save = () => openCropper(keepsakeBlob, fileName());
