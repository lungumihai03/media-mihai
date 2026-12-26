
/*
 * snow.js
 * Ninsoare, acumulare de zăpadă și curățare prin mișcarea mouse-ului.
 * Activ între 14 decembrie și 14 ianuarie, inclusiv.
 */

(() => {
  "use strict";

  function isNewYearClose() {
    const date = new Date();
    const month = date.getMonth();
    const day = date.getDate();

    return (month === 11 && day >= 14) ||
           (month === 0 && day <= 14);
  }

  if (!isNewYearClose()) return;

  const canvas = document.getElementById("snow-overlay");

  if (!canvas) {
    console.warn('[Snow] Canvas #snow-overlay nu a fost găsit.');
    return;
  }

  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  // Configurare
  const CELL_SIZE = 3;
  const MAX_SNOW_DEPTH = 78;
  const ERASE_RADIUS = 43;
  const FLAKES_PER_SECOND = reducedMotion ? 9 : 38;
  const MAX_FLAKES = reducedMotion ? 100 : 260;

  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let previousTime = 0;
  let spawnAccumulator = 0;

  let flakes = [];
  let snowHeights = new Float32Array(1);
  let lastPointer = null;

  const random = (min, max) =>
    min + Math.random() * (max - min);

  // Redimensionarea canvas-ului
  function resizeCanvas() {
    const oldHeights = snowHeights;

    width = window.innerWidth;
    height = window.innerHeight;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);

    canvas.style.width = width + "px";
    canvas.style.height = height + "px";

    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    const newLength = Math.ceil(width / CELL_SIZE) + 2;
    snowHeights = new Float32Array(newLength);

    // Păstrează zăpada acumulată la redimensionare.
    const copyLength = Math.min(
      oldHeights.length,
      snowHeights.length
    );

    for (let i = 0; i < copyLength; i++) {
      snowHeights[i] = oldHeights[i];
    }
  }

  // Crearea fulgilor
  function createFlake(initial = false) {
    const radius = random(1, 3.1);

    return {
      x: random(-10, width + 10),
      y: initial ? random(-height, -5) : random(-25, -5),
      radius,
      speed: random(25, 72) * (1.65 / (radius + 0.8)),
      drift: random(-12, 12),
      sway: random(5, 18),
      phase: random(0, Math.PI * 2),
      opacity: random(0.5, 0.95)
    };
  }

  function getSnowIndex(x) {
    return Math.max(
      0,
      Math.min(
        snowHeights.length - 1,
        Math.round(x / CELL_SIZE)
      )
    );
  }

  // Acumularea zăpezii
  function depositSnow(x, amount) {
    const center = getSnowIndex(x);

    for (let offset = -3; offset <= 3; offset++) {
      const index = center + offset;

      if (index < 0 || index >= snowHeights.length) {
        continue;
      }

      const weight = Math.exp(-(offset * offset) / 5);

      snowHeights[index] = Math.min(
        MAX_SNOW_DEPTH,
        snowHeights[index] + amount * weight
      );
    }
  }

  // Curățarea zăpezii
  function eraseSnowAt(x) {
    const center = getSnowIndex(x);
    const radiusInCells = Math.ceil(
      ERASE_RADIUS / CELL_SIZE
    );

    for (
      let offset = -radiusInCells;
      offset <= radiusInCells;
      offset++
    ) {
      const index = center + offset;

      if (index < 0 || index >= snowHeights.length) {
        continue;
      }

      const distance = Math.abs(offset * CELL_SIZE);

      if (distance >= ERASE_RADIUS) continue;

      const strength =
        (1 - distance / ERASE_RADIUS) * 8;

      snowHeights[index] = Math.max(
        0,
        snowHeights[index] - strength
      );
    }
  }

  // Detectarea mișcării mouse-ului sau degetului
  function handlePointerMove(event) {
    if (event.pointerType === "pen") return;

    const current = {
      x: event.clientX,
      y: event.clientY
    };

    if (lastPointer) {
      const dx = current.x - lastPointer.x;
      const dy = current.y - lastPointer.y;

      const distance = Math.hypot(dx, dy);
      const steps = Math.max(1, Math.ceil(distance / 9));

      // Interpolare pentru mișcări rapide.
      for (let step = 0; step <= steps; step++) {
        const progress = step / steps;

        const x = lastPointer.x + dx * progress;

        eraseSnowAt(x);
      }
    }

    lastPointer = current;
  }

  // Desenarea stratului de zăpadă
  function drawSnowbank() {
    ctx.beginPath();
    ctx.moveTo(0, height);

    for (let i = 0; i < snowHeights.length; i++) {
      ctx.lineTo(
        i * CELL_SIZE,
        height - snowHeights[i]
      );
    }

    ctx.lineTo(width, height);
    ctx.closePath();

    const gradient = ctx.createLinearGradient(
      0,
      height - MAX_SNOW_DEPTH,
      0,
      height
    );

    gradient.addColorStop(
      0,
      "rgba(250, 252, 255, 0.98)"
    );

    gradient.addColorStop(
      0.38,
      "rgba(229, 236, 246, 0.96)"
    );

    gradient.addColorStop(
      1,
      "rgba(190, 204, 222, 0.98)"
    );

    ctx.fillStyle = gradient;
    ctx.shadowColor = "rgba(235, 244, 255, 0.25)";
    ctx.shadowBlur = 12;

    ctx.fill();

    ctx.shadowBlur = 0;

    // Marginea luminoasă a zăpezii.
    ctx.beginPath();

    for (let i = 0; i < snowHeights.length; i++) {
      const x = i * CELL_SIZE;
      const y = height - snowHeights[i];

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }

    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Desenarea unui fulg
  function drawFlake(flake) {
    ctx.beginPath();

    ctx.arc(
      flake.x,
      flake.y,
      flake.radius,
      0,
      Math.PI * 2
    );

    ctx.fillStyle =
      `rgba(255, 255, 255, ${flake.opacity})`;

    ctx.shadowColor = "rgba(255, 255, 255, 0.55)";
    ctx.shadowBlur = flake.radius * 2;

    ctx.fill();

    ctx.shadowBlur = 0;
  }

  // Animația principală
  function animate(timestamp) {
    const delta = Math.min(
      0.04,
      (timestamp - (previousTime || timestamp)) / 1000
    );

    previousTime = timestamp;

    ctx.clearRect(0, 0, width, height);

    // Generarea fulgilor noi.
    spawnAccumulator += delta * FLAKES_PER_SECOND;

    while (
      spawnAccumulator >= 1 &&
      flakes.length < MAX_FLAKES
    ) {
      flakes.push(createFlake());
      spawnAccumulator -= 1;
    }

    // Actualizarea fulgilor existenți.
    for (let i = flakes.length - 1; i >= 0; i--) {
      const flake = flakes[i];

      flake.phase += delta * 1.2;

      flake.x += (
        flake.drift +
        Math.sin(flake.phase) * flake.sway
      ) * delta;

      flake.y += flake.speed * delta;

      // Reintroducere laterală.
      if (flake.x < -12) {
        flake.x = width + 12;
      }

      if (flake.x > width + 12) {
        flake.x = -12;
      }

      const index = getSnowIndex(flake.x);
      const snowSurface = height - snowHeights[index];

      // Fulgul atinge zăpada și se acumulează.
      if (flake.y + flake.radius >= snowSurface) {
        depositSnow(
          flake.x,
          Math.max(0.35, flake.radius * 0.48)
        );

        flakes.splice(i, 1);
        continue;
      }

      if (flake.y > height + 10) {
        flakes.splice(i, 1);
        continue;
      }

      drawFlake(flake);
    }

    drawSnowbank();

    requestAnimationFrame(animate);
  }

  // Inițializare
  resizeCanvas();

  const initialFlakeCount = Math.min(
    MAX_FLAKES,
    Math.round(
      (width * height) /
      (reducedMotion ? 19000 : 11500)
    )
  );

  for (let i = 0; i < initialFlakeCount; i++) {
    flakes.push(createFlake(true));
  }

  window.addEventListener(
    "resize",
    resizeCanvas,
    { passive: true }
  );

  window.addEventListener(
    "pointermove",
    handlePointerMove,
    { passive: true }
  );

  window.addEventListener("pointerleave", () => {
    lastPointer = null;
  });

  window.addEventListener("blur", () => {
    lastPointer = null;
  });

  requestAnimationFrame(animate);

})();
