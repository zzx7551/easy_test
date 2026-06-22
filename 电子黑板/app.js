(function () {
  const bgCanvas = document.getElementById('boardBg');
  const bgCtx = bgCanvas.getContext('2d');
  const canvas = document.getElementById('blackboard');
  const ctx = canvas.getContext('2d');
  const brushSizeInput = document.getElementById('brushSize');
  const brushSizeLabel = document.getElementById('brushSizeLabel');
  const colorPalette = document.getElementById('colorPalette');
  const chalkHint = document.querySelector('.chalk-hint');

  let tool = 'pen';
  let color = '#f5f5f0';
  let brushSize = 4;
  let isDrawing = false;
  let lastX = 0;
  let lastY = 0;
  let history = [];
  let historyStep = -1;
  const MAX_HISTORY = 50;

  function getLogicalSize() {
    const rect = canvas.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  }

  function setupCanvasSize(cvs, context) {
    const rect = cvs.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    cvs.width = rect.width * dpr;
    cvs.height = rect.height * dpr;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width: rect.width, height: rect.height };
  }

  function drawBoardBackground(context, w, h) {
    const gradient = context.createLinearGradient(0, 0, w, h);
    gradient.addColorStop(0, '#1a3a2a');
    gradient.addColorStop(0.5, '#1b4332');
    gradient.addColorStop(1, '#163d2b');
    context.fillStyle = gradient;
    context.fillRect(0, 0, w, h);

    context.save();
    context.globalAlpha = 0.04;
    for (let i = 0; i < 800; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = Math.random() * 1.5 + 0.3;
      context.beginPath();
      context.arc(x, y, r, 0, Math.PI * 2);
      context.fillStyle = Math.random() > 0.5 ? '#fff' : '#000';
      context.fill();
    }
    context.restore();

    context.strokeStyle = 'rgba(255,255,255,0.03)';
    context.lineWidth = 1;
    for (let y = 0; y < h; y += 4) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(w, y);
      context.stroke();
    }
  }

  function clearDrawLayer() {
    const { width, height } = getLogicalSize();
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, width, height);
  }

  function resizeCanvas() {
    const savedDraw = historyStep >= 0 ? history[historyStep] : null;
    const { width, height } = setupCanvasSize(bgCanvas, bgCtx);
    setupCanvasSize(canvas, ctx);

    drawBoardBackground(bgCtx, width, height);
    clearDrawLayer();

    if (savedDraw) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, width, height);
      };
      img.src = savedDraw;
    }
  }

  function saveState() {
    historyStep++;
    history = history.slice(0, historyStep);
    history.push(canvas.toDataURL('image/png'));
    if (history.length > MAX_HISTORY) {
      history.shift();
      historyStep--;
    }
  }

  function restoreState(step) {
    const { width, height } = getLogicalSize();
    clearDrawLayer();

    if (step < 0) {
      chalkHint.classList.remove('hidden');
      return;
    }

    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, width, height);
    };
    img.src = history[step];
  }

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  function startDraw(e) {
    e.preventDefault();
    isDrawing = true;
    const pos = getPos(e);
    lastX = pos.x;
    lastY = pos.y;

    ctx.beginPath();
    ctx.moveTo(lastX, lastY);

    if (tool === 'pen') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = color;
      ctx.lineWidth = brushSize;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = color;
      ctx.shadowBlur = brushSize * 0.3;
    } else {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = brushSize * 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowBlur = 0;
    }

    chalkHint.classList.add('hidden');
  }

  function draw(e) {
    if (!isDrawing) return;
    e.preventDefault();
    const pos = getPos(e);

    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();

    lastX = pos.x;
    lastY = pos.y;
  }

  function endDraw(e) {
    if (!isDrawing) return;
    e.preventDefault();
    isDrawing = false;
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'source-over';
    saveState();
  }

  function exportImage() {
    const { width, height } = getLogicalSize();
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = canvas.width;
    exportCanvas.height = canvas.height;
    const exportCtx = exportCanvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    exportCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    exportCtx.drawImage(bgCanvas, 0, 0, width, height);
    exportCtx.drawImage(canvas, 0, 0, width, height);

    const link = document.createElement('a');
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
    link.download = `电子黑板-${timestamp}.png`;
    link.href = exportCanvas.toDataURL('image/png');
    link.click();
  }

  function clearBoard() {
    if (!confirm('确定要清空黑板吗？')) return;
    historyStep = -1;
    history = [];
    clearDrawLayer();
    saveState();
    chalkHint.classList.remove('hidden');
  }

  function undo() {
    if (historyStep <= 0) {
      historyStep = -1;
      clearDrawLayer();
      chalkHint.classList.remove('hidden');
      return;
    }
    historyStep--;
    restoreState(historyStep);
  }

  document.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-tool]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      tool = btn.dataset.tool;
      canvas.classList.toggle('eraser-cursor', tool === 'eraser');
    });
  });

  colorPalette.addEventListener('click', (e) => {
    const btn = e.target.closest('.color-btn');
    if (!btn) return;
    colorPalette.querySelectorAll('.color-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    color = btn.dataset.color;
    if (tool === 'eraser') {
      document.querySelector('[data-tool="pen"]').click();
    }
  });

  brushSizeInput.addEventListener('input', () => {
    brushSize = parseInt(brushSizeInput.value, 10);
    brushSizeLabel.textContent = `${brushSize}px`;
  });

  document.getElementById('exportBtn').addEventListener('click', exportImage);
  document.getElementById('clearBtn').addEventListener('click', clearBoard);
  document.getElementById('undoBtn').addEventListener('click', undo);

  canvas.addEventListener('mousedown', startDraw);
  canvas.addEventListener('mousemove', draw);
  canvas.addEventListener('mouseup', endDraw);
  canvas.addEventListener('mouseleave', endDraw);

  canvas.addEventListener('touchstart', startDraw, { passive: false });
  canvas.addEventListener('touchmove', draw, { passive: false });
  canvas.addEventListener('touchend', endDraw);

  window.addEventListener('resize', resizeCanvas);

  resizeCanvas();
  saveState();
})();
