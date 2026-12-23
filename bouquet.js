(() => {
  const FPS = 24;
  const SPIN_SPEED = 0.6;
  const TILT = 0.3;
  const CAMERA_DISTANCE = 4;
  const PIVOT_Y = 0.2;
  const SHADE = ".:-=+*%@";
  const PETAL_SHADE = "+*#%";

  const PALETTES = {
    white: [244, 248, 251, 254, 255, 231],
    pink: [125, 162, 168, 205, 211, 218, 225],
    red: [52, 88, 124, 160, 196, 203],
    purple: [54, 91, 97, 134, 140, 183],
    yellow: [136, 178, 214, 220, 226, 229],
    orange: [130, 166, 202, 208, 214, 216],
    goldCenter: [94, 136, 178, 214, 220],
    darkCenter: [52, 58, 94, 130, 136],
    greens: [22, 28, 34, 35, 71, 77, 114],
    paper: [101, 144, 187, 223, 230, 231],
    ribbon: [88, 125, 161, 197, 204, 211],
    hearts: [161, 197, 204, 205, 211, 218]
  };
  const LILY_PALETTES = [
    PALETTES.white, PALETTES.pink, PALETTES.red, PALETTES.purple,
    PALETTES.yellow, PALETTES.orange, PALETTES.pink, PALETTES.white,
    PALETTES.yellow, PALETTES.purple
  ];

  const DEFAULT_TEXT = {
    topLine: "",
    mainTitle: "Ein kleines Bouqettt",
    subtitle: "Handgepflückt  natürlich :b",
    noteTitle: "Hey Noriiiii",
    openButton: "Eine kleine Nachricht (Mich drücken bitti)",
    openedButton: "tadaaaaaaaa!",
    signature: "Muahhhh ♥"
  };
  const TEXT_LIMIT = 180;
  const DEFAULT_GIFT = {
    to: "forrr YOU",
    message: "Du meintest letztens das ist voll cool; ich hab mal ein wenig rumprobiert und hoffe es gefälllltttt dirrr... Hihiiiii"
  };

  const $ = (selector) => document.querySelector(selector);
  const status = $("#status");
  const params = new URLSearchParams(window.location.search);
  const gift = {
    to: params.get("to") || DEFAULT_GIFT.to,
    message: params.get("message") || DEFAULT_GIFT.message,
    text: { ...DEFAULT_TEXT }
  };

  let linkWarning = "";
  const encodedText = params.get("copy");
  if (encodedText) {
    if (encodedText.length > 5000) {
      linkWarning = "Some shared text was too long to load and has been reset.";
    } else {
      try {
        const sharedText = JSON.parse(encodedText);
        if (!sharedText || typeof sharedText !== "object" || Array.isArray(sharedText)) {
          throw new TypeError("Shared text settings must be an object.");
        }
        for (const key of Object.keys(DEFAULT_TEXT)) {
          const value = sharedText[key];
          if (typeof value === "string" && value.length <= TEXT_LIMIT) {
            gift.text[key] = value;
          } else if (value !== undefined) {
            linkWarning = "Some shared text was invalid and has been reset.";
          }
        }
      } catch (error) {
        console.error("Could not load shared bouquet text:", error);
        linkWarning = "Shared text could not be loaded and has been reset.";
      }
    }
  }

  function renderText() {
    $("#eyebrow").textContent = gift.text.topLine;
    const heading = gift.text.mainTitle.split("{name}").join(gift.to);
    const hasNameToken = gift.text.mainTitle.includes("{name}");
    $("#greeting").textContent = hasNameToken ? heading : `${heading} — ${gift.to}`;
    $("#intro").textContent = gift.text.subtitle;
    $("#note-title").textContent = gift.text.noteTitle.split("{name}").join(gift.to);
    $("#note-message").textContent = gift.message;
    $("#open-button").textContent = gift.text.openButton;
    $("#bouquet-signature").textContent = gift.text.signature;
    document.title = hasNameToken ? heading : `${heading} — ${gift.to}`;
  }

  renderText();
  if (linkWarning) status.textContent = linkWarning;

  $("#open-button").addEventListener("click", () => {
    $("#note").hidden = false;
    $("#open-button").textContent = gift.text.openedButton;
  });

  const canvas = $("#bouquet-canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser does not support the bouquet canvas.");

  const xtermColors = makeXtermColors();
  const scene = buildScene();
  const hearts = [];
  let canvasSize = { width: 0, height: 0, columns: 0, rows: 0, cellWidth: 0, lineHeight: 0 };
  let lastFrame = 0;
  let startTime = performance.now();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function makeXtermColors() {
    const colors = [
      [0, 0, 0], [205, 0, 0], [0, 205, 0], [205, 205, 0],
      [0, 0, 238], [205, 0, 205], [0, 205, 205], [229, 229, 229],
      [127, 127, 127], [255, 0, 0], [0, 255, 0], [255, 255, 0],
      [92, 92, 255], [255, 0, 255], [0, 255, 255], [255, 255, 255]
    ];
    const levels = [0, 95, 135, 175, 215, 255];
    for (let index = 16; index <= 231; index++) {
      const cube = index - 16;
      colors.push([
        levels[Math.floor(cube / 36)],
        levels[Math.floor(cube % 36 / 6)],
        levels[cube % 6]
      ]);
    }
    for (let index = 232; index <= 255; index++) {
      const gray = 8 + (index - 232) * 10;
      colors.push([gray, gray, gray]);
    }
    return colors.map(([red, green, blue]) => `rgb(${red}, ${green}, ${blue})`);
  }

  function seededRandom(seed) {
    let value = seed >>> 0;
    return () => {
      value += 0x6d2b79f5;
      let next = value;
      next = Math.imul(next ^ (next >>> 15), next | 1);
      next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
      return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
    };
  }

  function norm(vector) {
    const length = Math.hypot(vector[0], vector[1], vector[2]) || 1;
    return vector.map((value) => value / length);
  }

  function cross(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }

  function basis(axis) {
    const helper = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm(cross(helper, axis));
    return [u, cross(axis, u)];
  }

  function addScaled(point, direction, distance) {
    return point.map((value, index) => value + direction[index] * distance);
  }

  function addPoint(points, position, normal, palette, tone = 0, twoSided = true, glyph = null, depth = 0) {
    points.push({ position, normal, palette, tone, twoSided, glyph, depth });
  }

  function buildLily(points, position, axis, palette, centerPalette, scale, seed) {
    const [u, v] = basis(axis);
    const petalCount = 6;
    const petalLength = 0.19 * scale;
    const petalWidth = 0.072 * scale;
    for (let petal = 0; petal < petalCount; petal++) {
      const angle = seed + petal * Math.PI * 2 / petalCount;
      const radial = norm([
        u[0] * Math.cos(angle) + v[0] * Math.sin(angle),
        u[1] * Math.cos(angle) + v[1] * Math.sin(angle),
        u[2] * Math.cos(angle) + v[2] * Math.sin(angle)
      ]);
      const side = norm(cross(axis, radial));
      for (let step = 0; step <= 14; step++) {
        const t = step / 14;
        const width = petalWidth * Math.pow(Math.sin(Math.PI * t), 0.72);
        for (let acrossStep = -3; acrossStep <= 3; acrossStep++) {
          const across = acrossStep / 3;
          const petalPoint = [
            position[0] + axis[0] * (0.008 + 0.026 * Math.sin(Math.PI * t) * (1 - across * across))
              + radial[0] * petalLength * t + side[0] * width * across,
            position[1] + axis[1] * (0.008 + 0.026 * Math.sin(Math.PI * t) * (1 - across * across))
              + radial[1] * petalLength * t + side[1] * width * across,
            position[2] + axis[2] * (0.008 + 0.026 * Math.sin(Math.PI * t) * (1 - across * across))
              + radial[2] * petalLength * t + side[2] * width * across
          ];
          const normal = norm([
            axis[0] * 1.15 + radial[0] * 0.35 + side[0] * across * 0.8,
            axis[1] * 1.15 + radial[1] * 0.35 + side[1] * across * 0.8,
            axis[2] * 1.15 + radial[2] * 0.35 + side[2] * across * 0.8
          ]);
          const edgeShade = Math.abs(across) > 0.68 ? -0.12 : 0;
          const ridge = Math.abs(across) < 0.17 ? 0.06 : 0;
          const tone = 0.04 * (1 - Math.abs(across)) + 0.03 * Math.sin(Math.PI * t) + edgeShade + ridge;
          addPoint(points, petalPoint, normal, palette, tone, true, "P");
          const hasSpots = palette === PALETTES.white || palette === PALETTES.pink;
          if (
            hasSpots && t > 0.48 && t < 0.92 && Math.abs(across) < 0.68 &&
            (step + petal * 5 + acrossStep * 3) % 11 === 0
          ) {
            addPoint(points, petalPoint, normal, PALETTES.darkCenter, -0.04, true, ".", 0.002);
          }
        }
      }
    }

    for (let ring = 0; ring <= 4; ring++) {
      const radius = 0.043 * scale * Math.sqrt(ring / 4);
      for (let dot = 0; dot < 20; dot++) {
        const angle = dot * Math.PI * 2 / 20;
        const offsetU = u.map((value) => value * radius * Math.cos(angle));
        const offsetV = v.map((value) => value * radius * Math.sin(angle));
        const center = addScaled(position, axis, 0.045 * scale);
        const diskPoint = center.map((value, index) => value + offsetU[index] + offsetV[index]);
        const glyph = ring === 0 ? "@" : ring < 2 ? "o" : ".";
        addPoint(points, diskPoint, axis, centerPalette, 0.18, true, glyph, 0.055);
      }
    }

    for (let filament = 0; filament < 6; filament++) {
      const angle = seed + filament * Math.PI * 2 / 6 + 0.25;
      const direction = norm([
        u[0] * Math.cos(angle) + v[0] * Math.sin(angle),
        u[1] * Math.cos(angle) + v[1] * Math.sin(angle),
        u[2] * Math.cos(angle) + v[2] * Math.sin(angle)
      ]);
      for (let step = 0; step <= 7; step++) {
        const t = step / 7;
        const center = addScaled(position, axis, (0.05 + 0.075 * t) * scale);
        const stamen = addScaled(center, direction, 0.065 * t * scale);
        addPoint(points, stamen, axis, centerPalette, 0.2, true, step === 7 ? "@" : "|", 0.09);
      }
    }
  }

  function buildScene() {
    const random = seededRandom(21);
    const points = [];
    const center = [0, 0.12, 0];
    const neck = [0, -0.12, 0];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let index = 0; index < 10; index++) {
      const elevation = (88 - 60 * Math.sqrt(index / 9)) * Math.PI / 180;
      const azimuth = index * goldenAngle;
      const direction = norm([
        Math.cos(elevation) * Math.cos(azimuth),
        Math.sin(elevation),
        Math.cos(elevation) * Math.sin(azimuth)
      ]);
      const scale = 0.92 + random() * 0.13;
      const position = addScaled(center, direction, 0.64 * scale);
      const palette = LILY_PALETTES[index];
      const centerPalette = index % 4 === 2 ? PALETTES.darkCenter : PALETTES.goldCenter;
      buildLily(points, position, direction, palette, centerPalette, scale, random() * Math.PI * 2);

      const base = addScaled(position, direction, -0.03);
      for (let step = 0; step < 58; step++) {
        const t = step / 57;
        const stem = base.map((value, axis) => value + (neck[axis] - value) * t);
        addPoint(points, stem, [direction[0], 0, direction[2]], PALETTES.greens, -0.15, true);
      }
    }

    for (let leaf = 0; leaf < 8; leaf++) {
      const angle = (leaf + 0.4) / 8 * Math.PI * 2;
      const cosine = Math.cos(angle);
      const sine = Math.sin(angle);
      const base = [0.26 * cosine, 0.30, 0.26 * sine];
      const direction = norm([cosine, 0.15, sine]);
      const side = [-sine, 0, cosine];
      const normal = norm(cross(side, direction));
      for (let step = 0; step < 28; step++) {
        const t = step / 27;
        for (let acrossStep = -4; acrossStep <= 4; acrossStep++) {
          const across = acrossStep / 4;
          const curl = 0.025 * across * across;
          const point = [
            base[0] + direction[0] * 0.30 * t + side[0] * 0.07 * Math.sin(Math.PI * t) * across + normal[0] * curl,
            base[1] + direction[1] * 0.30 * t - 0.10 * t * t + normal[1] * curl,
            base[2] + direction[2] * 0.30 * t + side[2] * 0.07 * Math.sin(Math.PI * t) * across + normal[2] * curl
          ];
          addPoint(points, point, normal, PALETTES.greens, acrossStep === 0 ? -0.25 : 0, true);
        }
      }
    }

    const y0 = -0.20;
    const y1 = 0.30;
    const r0 = 0.06;
    const r1 = 0.36;
    const slope = (r1 - r0) / (y1 - y0);
    for (let ring = 0; ring < 48; ring++) {
      const t = ring / 47;
      const radius = r0 + (r1 - r0) * t;
      const count = Math.max(8, Math.floor(170 * radius));
      for (let sample = 0; sample < count; sample++) {
        const angle = (sample + random()) / count * Math.PI * 2;
        const cosine = Math.cos(angle);
        const sine = Math.sin(angle);
        let y = y0 + (y1 - y0) * t;
        if (t > 0.9) y += 0.03 * Math.sin(9 * angle);
        const normal = norm([cosine, -slope, sine]);
        const fold = 0.3 * (Math.abs(Math.sin(5 * angle)) - 0.6);
        addPoint(points, [radius * cosine, y, radius * sine], normal, PALETTES.paper, fold, false);
      }
    }

    for (let stem = 0; stem < 7; stem++) {
      const angle = stem / 7 * Math.PI * 2;
      const startX = 0.025 * Math.cos(angle);
      const startZ = 0.025 * Math.sin(angle);
      for (let step = 0; step < 32; step++) {
        const t = step / 31;
        addPoint(
          points,
          [startX * (1 + 1.2 * t), -0.20 - 0.30 * t, startZ * (1 + 1.2 * t)],
          [Math.cos(angle), 0, Math.sin(angle)],
          PALETTES.greens,
          -0.1,
          true
        );
      }
    }

    const ribbonY = -0.12;
    const ribbonRadius = r0 + slope * (ribbonY - y0) + 0.01;
    for (let sample = 0; sample < 90; sample++) {
      const angle = sample / 90 * Math.PI * 2;
      for (const offset of [-0.012, 0, 0.012]) {
        addPoint(
          points,
          [ribbonRadius * Math.cos(angle), ribbonY + offset, ribbonRadius * Math.sin(angle)],
          [Math.cos(angle), 0, Math.sin(angle)],
          PALETTES.ribbon
        );
      }
    }
    const knot = [0, ribbonY, ribbonRadius + 0.01];
    for (const side of [-1, 1]) {
      for (let sample = 0; sample < 60; sample++) {
        const angle = sample / 60 * Math.PI * 2;
        const loopX = side * (0.07 + 0.07 * Math.cos(angle));
        const loopY = 0.04 * Math.sin(angle) + 0.02 * (0.07 + 0.07 * Math.cos(angle)) / 0.14;
        for (const fill of [1, 0.7]) {
          addPoint(
            points,
            [knot[0] + loopX * fill, knot[1] + loopY * fill, knot[2] + 0.01],
            [side * 0.3, 0.2, 0.93],
            PALETTES.ribbon,
            0.1,
            true
          );
        }
      }
      for (let step = 0; step < 30; step++) {
        const t = step / 29;
        addPoint(
          points,
          [knot[0] + side * 0.06 * t, knot[1] - 0.15 * t, knot[2] + 0.015],
          [side * 0.2, 0, 0.98],
          PALETTES.ribbon,
          -0.05 + 0.05 * Math.sin(t * 9),
          true
        );
      }
    }
    for (const offset of [-0.01, 0, 0.01]) {
      addPoint(points, [offset, ribbonY, knot[2] + 0.02], [0, 0, 1], PALETTES.ribbon, 0.2, true, "@");
    }

    const babies = [];
    for (let index = 0; index < 90; index++) {
      const angle = random() * Math.PI * 2;
      const elevation = 0.3 + random() * 1.1;
      const radius = 0.40 + random() * 0.18;
      babies.push([
        radius * Math.cos(angle) * Math.cos(elevation),
        center[1] + radius * Math.sin(elevation),
        radius * Math.sin(angle) * Math.cos(elevation),
        random() * Math.PI * 2
      ]);
    }

    const sparkles = [];
    for (let index = 0; index < 30; index++) {
      const angle = random() * Math.PI * 2;
      const radius = 0.75 + random() * 0.20;
      sparkles.push([
        radius * Math.cos(angle),
        -0.3 + random() * 1.3,
        radius * Math.sin(angle),
        random() * Math.PI * 2,
        1.5 + random() * 2.5
      ]);
    }

    return { points, babies, sparkles };
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * ratio));
    canvas.height = Math.max(1, Math.round(rect.height * ratio));
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const fontSize = Math.max(6, Math.min(9, rect.width / 56));
    ctx.font = `700 ${fontSize}px "SFMono-Regular", Consolas, "Liberation Mono", monospace`;
    const cellWidth = ctx.measureText("M").width;
    const lineHeight = fontSize * 1.38;
    canvasSize = {
      width: rect.width,
      height: rect.height,
      columns: Math.max(20, Math.floor(rect.width / cellWidth)),
      rows: Math.max(14, Math.floor(rect.height / lineHeight)),
      cellWidth,
      lineHeight
    };
    drawScene(0);
  }

  function rotateProject(position, angle, tiltCosine, tiltSine, scale, centerX, centerY, horizontalScale) {
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    const rotatedX = position[0] * cosine - position[2] * sine;
    const rotatedZ = position[0] * sine + position[2] * cosine;
    const shiftedY = position[1] - PIVOT_Y;
    const tiltedY = shiftedY * tiltCosine - rotatedZ * tiltSine;
    const depth = shiftedY * tiltSine + rotatedZ * tiltCosine;
    const perspective = CAMERA_DISTANCE / (CAMERA_DISTANCE - depth);
    return [
      Math.round(centerX + rotatedX * perspective * horizontalScale),
      Math.round(centerY - tiltedY * perspective * scale),
      depth
    ];
  }

  function drawScene(time) {
    const { width, height, columns, rows, cellWidth, lineHeight } = canvasSize;
    if (!width || !height || !columns || !rows) return;
    ctx.clearRect(0, 0, width, height);
    ctx.font = `700 ${Math.max(6, Math.min(9, width / 56))}px "SFMono-Regular", Consolas, "Liberation Mono", monospace`;
    ctx.textBaseline = "top";

    const viewRows = rows - 2;
    const scale = Math.max(1, Math.min((viewRows - 2) / 1.45, (columns - 2) / 2.7));
    const horizontalScale = scale * 3.2;
    const centerX = columns / 2;
    const centerY = 1 + 0.78 * scale;
    const angle = time * SPIN_SPEED;
    const tiltCosine = Math.cos(TILT);
    const tiltSine = Math.sin(TILT);
    const chars = Array.from({ length: rows }, () => new Array(columns).fill(" "));
    const colorIndexes = new Uint16Array(rows * columns);
    const depths = new Float32Array(rows * columns);
    depths.fill(-Infinity);

    function plot(column, row, depth, glyph, color) {
      if (row < 0 || row >= viewRows || column < 0 || column >= columns) return;
      const index = row * columns + column;
      if (depth > depths[index]) {
        depths[index] = depth;
        chars[row][column] = glyph;
        colorIndexes[index] = color;
      }
    }

    while (hearts.length < 18) {
      hearts.push([
        Math.random(),
        1 + Math.random(),
        0.03 + Math.random() * 0.05,
        Math.random() * Math.PI * 2,
        PALETTES.hearts[Math.floor(Math.random() * PALETTES.hearts.length)]
      ]);
    }
    for (const heart of hearts) {
      const column = Math.floor((heart[0] + 0.015 * Math.sin(time * 1.2 + heart[3])) * columns) % columns;
      plot(column, Math.floor(heart[1] * viewRows), -50, "♥", heart[4]);
    }

    const light = norm([-0.45, 0.6, 0.66]);
    for (const point of scene.points) {
      const [column, row, depth] = rotateProject(
        point.position, angle, tiltCosine, tiltSine, scale, centerX, centerY, horizontalScale
      );
      const nx = point.normal[0] * Math.cos(angle) - point.normal[2] * Math.sin(angle);
      const nz = point.normal[0] * Math.sin(angle) + point.normal[2] * Math.cos(angle);
      const nyTilted = point.normal[1] * tiltCosine - nz * tiltSine;
      const nzTilted = point.normal[1] * tiltSine + nz * tiltCosine;
      let brightness = nx * light[0]
        + nyTilted * light[1] + nzTilted * light[2];
      if (point.twoSided && brightness < 0) brightness *= -0.55;
      brightness = Math.max(0, Math.min(0.999, 0.25 + 0.75 * brightness + point.tone));
      const paletteIndex = Math.min(
        point.palette.length - 1,
        Math.floor(brightness * point.palette.length)
      );
      const glyphs = point.glyph === "P" ? PETAL_SHADE : SHADE;
      const glyph = point.glyph && point.glyph !== "P"
        ? point.glyph
        : glyphs[Math.min(glyphs.length - 1, Math.floor(brightness * glyphs.length))];
      plot(column, row, depth + point.depth, glyph, point.palette[paletteIndex]);
    }

    for (const baby of scene.babies) {
      const [column, row, depth] = rotateProject(
        baby, angle, tiltCosine, tiltSine, scale, centerX, centerY, horizontalScale
      );
      const bright = Math.sin(time * 2 + baby[3]) > 0.6;
      plot(column, row, depth + 0.02, bright ? "*" : "·", bright ? 231 : 255);
    }

    for (const sparkle of scene.sparkles) {
      const [column, row, depth] = rotateProject(
        sparkle, angle, tiltCosine, tiltSine, scale, centerX, centerY, horizontalScale
      );
      const twinkle = Math.sin(time * sparkle[4] + sparkle[3]);
      if (twinkle > 0.85) plot(column, row, depth, "*", 231);
      else if (twinkle > 0.4) plot(column, row, depth, "+", 225);
      else if (twinkle > 0) plot(column, row, depth, "·", 218);
    }

    for (let row = 0; row < viewRows; row++) {
      let column = 0;
      while (column < columns) {
        while (column < columns && chars[row][column] === " ") column++;
        if (column >= columns) break;
        const color = colorIndexes[row * columns + column];
        let text = "";
        while (
          column < columns &&
          chars[row][column] !== " " &&
          colorIndexes[row * columns + column] === color
        ) {
          text += chars[row][column];
          column++;
        }
        ctx.fillStyle = xtermColors[color];
        ctx.fillText(text, (column - text.length) * cellWidth, row * lineHeight);
      }
    }
  }

  function updateHearts(deltaTime) {
    for (const heart of hearts) {
      heart[1] -= heart[2] * deltaTime;
      if (heart[1] < 0) {
        heart[0] = Math.random();
        heart[1] = 1;
        heart[4] = PALETTES.hearts[Math.floor(Math.random() * PALETTES.hearts.length)];
      }
    }
  }

  function animate(now) {
    const deltaTime = lastFrame ? Math.min((now - lastFrame) / 1000, 0.1) : 0;
    updateHearts(deltaTime);
    if (now - lastFrame >= 1000 / FPS) {
      lastFrame = now;
      drawScene((now - startTime) / 1000);
    }
    requestAnimationFrame(animate);
  }

  resizeCanvas();
  if (!reducedMotion) requestAnimationFrame(animate);
  if ("ResizeObserver" in window) {
    new ResizeObserver(resizeCanvas).observe(canvas);
  } else {
    window.addEventListener("resize", resizeCanvas);
  }

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch((error) => {
        console.error("Offline support could not be enabled:", error);
      });
    });
  }
})();
