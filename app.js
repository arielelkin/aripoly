const fileInput = document.getElementById('fileInput');
const dropzone = document.getElementById('dropzone');
const generateBtn = document.getElementById('generateBtn');
const exportSvgBtn = document.getElementById('exportSvgBtn');
const exportPngBtn = document.getElementById('exportPngBtn');
const countRange = document.getElementById('countRange');
const maxSidesRange = document.getElementById('maxSidesRange');
const jitterRange = document.getElementById('jitterRange');
const countLabel = document.getElementById('countLabel');
const maxSidesLabel = document.getElementById('maxSidesLabel');
const jitterLabel = document.getElementById('jitterLabel');
const statusEl = document.getElementById('status');
const placeholder = document.getElementById('placeholder');
const canvas = document.getElementById('renderCanvas');
const preview = document.getElementById('preview');
const sourcePreviewImg = document.getElementById('sourcePreviewImg');

let sourceImage = null;
let imageCanvas = null;
let imageCtx = null;
let polygons = [];
let svgString = '';

function updateLabels() {
  countLabel.textContent = countRange.value;
  maxSidesLabel.textContent = maxSidesRange.value;
  jitterLabel.textContent = Number(jitterRange.value).toFixed(2);
}
updateLabels();

dropzone.addEventListener('click', () => {
  fileInput.value = '';
  fileInput.click();
});
dropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropzone.style.borderColor = 'rgba(125,229,229,0.6)';
});
dropzone.addEventListener('dragleave', () => {
  dropzone.style.borderColor = 'var(--stroke)';
});
dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone.style.borderColor = 'var(--stroke)';
  const file = e.dataTransfer.files[0];
  if (file) handleFile(file);
});
fileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) handleFile(file);
});
generateBtn.addEventListener('click', () => {
  if (sourceImage) {
    generateTiling();
  }
});
exportSvgBtn.addEventListener('click', downloadSvg);
exportPngBtn.addEventListener('click', downloadPng);
countRange.addEventListener('input', updateLabels);
maxSidesRange.addEventListener('input', updateLabels);
jitterRange.addEventListener('input', updateLabels);
['dragover', 'drop'].forEach((evt) => {
  window.addEventListener(
    evt,
    (e) => {
      e.preventDefault();
    },
    false
  );
});

function setStatus(msg) {
  statusEl.textContent = msg;
}

async function handleFile(file) {
  const reader = new FileReader();
  reader.onload = (e) => loadImage(e.target.result);
  reader.readAsDataURL(file);
}

async function loadImage(src) {
  setStatus('Loading image…');
  const img = new Image();
  img.onload = () => {
    sourceImage = img;
    imageCanvas = document.createElement('canvas');
    imageCanvas.width = img.width;
    imageCanvas.height = img.height;
    imageCtx = imageCanvas.getContext('2d');
    imageCtx.drawImage(img, 0, 0);
    generateBtn.disabled = false;
    setStatus(`Image loaded (${img.width}×${img.height}). Ready to generate.`);
    sourcePreviewImg.src = src;
    sourcePreviewImg.style.display = 'block';
    placeholder.style.display = 'none';
    canvas.style.display = 'block';
    preview.style.minHeight = img.height > 640 ? 640 : 420;
  };
  img.onerror = () => {
    setStatus('Could not load image.');
  };
  img.src = src;
  img.crossOrigin = 'anonymous';
}

function generatePoints(count, jitter, width, height) {
  const pts = [];
  const aspect = width / height;
  let cols = Math.ceil(Math.sqrt(count * aspect));
  let rows = Math.ceil(count / cols);
  const cellW = width / cols;
  const cellH = height / rows;
  const jitterScale = Math.min(cellW, cellH) * 0.5 * jitter;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const baseX = cellW * (x + 0.5);
      const baseY = cellH * (y + 0.5);
      const jx = (Math.random() - 0.5) * jitterScale * 2;
      const jy = (Math.random() - 0.5) * jitterScale * 2;
      pts.push({ x: clamp(baseX + jx, 0, width), y: clamp(baseY + jy, 0, height) });
    }
  }
  while (pts.length > count) {
    const idx = Math.floor(Math.random() * pts.length);
    pts.splice(idx, 1);
  }
  return pts;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function bowyerWatson(points, width, height) {
  const pts = points.map((p) => ({ x: p.x, y: p.y }));
  const n = pts.length;
  const maxDim = Math.max(width, height);
  const margin = maxDim * 10;
  const cx = width / 2;
  const cy = height / 2;
  const superA = { x: cx - 2 * margin, y: cy - margin };
  const superB = { x: cx, y: cy + 2 * margin };
  const superC = { x: cx + 2 * margin, y: cy - margin };
  pts.push(superA, superB, superC);
  let triangles = [{ a: n, b: n + 1, c: n + 2 }];

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const bad = [];
    for (const tri of triangles) {
      if (pointInCircumcircle(p, tri, pts)) bad.push(tri);
    }
    const polygon = [];
    for (const tri of bad) {
      const edges = [
        [tri.a, tri.b],
        [tri.b, tri.c],
        [tri.c, tri.a],
      ];
      for (const edge of edges) {
        const shared = bad.some(
          (other) =>
            other !== tri &&
            (edgeEquals(edge, [other.a, other.b]) ||
              edgeEquals(edge, [other.b, other.c]) ||
              edgeEquals(edge, [other.c, other.a]))
        );
        if (!shared) polygon.push(edge);
      }
    }
    triangles = triangles.filter((t) => !bad.includes(t));
    for (const edge of polygon) {
      triangles.push({ a: edge[0], b: edge[1], c: i });
    }
  }

  triangles = triangles.filter((t) => t.a < n && t.b < n && t.c < n);
  return { triangles, points: pts.slice(0, n) };
}

function edgeEquals(e1, e2) {
  return (e1[0] === e2[0] && e1[1] === e2[1]) || (e1[0] === e2[1] && e1[1] === e2[0]);
}

function pointInCircumcircle(p, tri, pts) {
  const ax = pts[tri.a].x - p.x;
  const ay = pts[tri.a].y - p.y;
  const bx = pts[tri.b].x - p.x;
  const by = pts[tri.b].y - p.y;
  const cx = pts[tri.c].x - p.x;
  const cy = pts[tri.c].y - p.y;
  const det =
    (ax * ax + ay * ay) * (bx * cy - cx * by) -
    (bx * bx + by * by) * (ax * cy - cx * ay) +
    (cx * cx + cy * cy) * (ax * by - bx * ay);
  return det > 0;
}

function buildNeighborMap(triangles, count) {
  const neighbors = Array.from({ length: count }, () => new Set());
  for (const t of triangles) {
    neighbors[t.a].add(t.b);
    neighbors[t.a].add(t.c);
    neighbors[t.b].add(t.a);
    neighbors[t.b].add(t.c);
    neighbors[t.c].add(t.a);
    neighbors[t.c].add(t.b);
  }
  return neighbors.map((set) => Array.from(set));
}

function buildNearestNeighborMap(points, k = 12) {
  const neighbors = Array.from({ length: points.length }, () => []);
  for (let i = 0; i < points.length; i++) {
    const dists = [];
    for (let j = 0; j < points.length; j++) {
      if (i === j) continue;
      const dx = points[i].x - points[j].x;
      const dy = points[i].y - points[j].y;
      dists.push({ j, d2: dx * dx + dy * dy });
    }
    dists.sort((a, b) => a.d2 - b.d2);
    neighbors[i] = dists.slice(0, k).map((d) => d.j);
  }
  return neighbors;
}

function clipPolygonWithBisector(p, q, poly) {
  const midX = (p.x + q.x) * 0.5;
  const midY = (p.y + q.y) * 0.5;
  const nx = q.x - p.x;
  const ny = q.y - p.y;
  const inside = (pt) => (pt.x - midX) * nx + (pt.y - midY) * ny <= 0;
  const output = [];
  for (let i = 0; i < poly.length; i++) {
    const current = poly[i];
    const prev = poly[(i + poly.length - 1) % poly.length];
    const currInside = inside(current);
    const prevInside = inside(prev);
    if (currInside !== prevInside) {
      const intersection = lineIntersection(prev, current, { x: midX, y: midY }, { x: midX + ny, y: midY - nx });
      if (intersection) output.push(intersection);
    }
    if (currInside) output.push(current);
  }
  return output;
}

function lineIntersection(p1, p2, p3, p4) {
  const denom = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x);
  if (Math.abs(denom) < 1e-9) return null;
  const x =
    ((p1.x * p2.y - p1.y * p2.x) * (p3.x - p4.x) - (p1.x - p2.x) * (p3.x * p4.y - p3.y * p4.x)) / denom;
  const y =
    ((p1.x * p2.y - p1.y * p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x * p4.y - p3.y * p4.x)) / denom;
  return { x, y };
}

function polygonCentroid(vertices) {
  const sum = vertices.reduce(
    (acc, v) => {
      acc.x += v.x;
      acc.y += v.y;
      return acc;
    },
    { x: 0, y: 0 }
  );
  return { x: sum.x / vertices.length, y: sum.y / vertices.length };
}

function subdividePolygon(vertices, maxSides) {
  if (vertices.length <= maxSides) return [vertices];
  const centroid = polygonCentroid(vertices);
  const loop = [...vertices, vertices[0]];
  const chunk = Math.max(1, maxSides - 2);
  const pieces = [];
  for (let start = 0; start < loop.length - 1; start += chunk) {
    const end = Math.min(start + chunk, loop.length - 1);
    const slice = loop.slice(start, end + 1);
    pieces.push([centroid, ...slice]);
  }
  return pieces;
}

function buildCells(points, neighbors, width, height, maxSides) {
  const cells = [];
  const bounds = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];

  for (let i = 0; i < points.length; i++) {
    let poly = bounds;
    for (const nb of neighbors[i]) {
      poly = clipPolygonWithBisector(points[i], points[nb], poly);
      if (!poly.length) break;
    }
    if (poly.length >= 3) {
      const pieces = subdividePolygon(poly, maxSides);
      for (const piece of pieces) {
        cells.push({ vertices: piece, sourceIndex: i });
      }
    }
  }
  return cells;
}

function sampleColorAtPoint(x, y) {
  const ix = Math.max(0, Math.min(Math.floor(x), imageCanvas.width - 1));
  const iy = Math.max(0, Math.min(Math.floor(y), imageCanvas.height - 1));
  const data = imageCtx.getImageData(ix, iy, 1, 1).data;
  return `rgb(${data[0]}, ${data[1]}, ${data[2]})`;
}

function generatePolygonColor(vertices) {
  const centroid = polygonCentroid(vertices);
  return sampleColorAtPoint(centroid.x, centroid.y);
}

function renderToCanvas(polys, width, height) {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);
  for (const poly of polys) {
    const verts = poly.vertices;
    ctx.beginPath();
    ctx.moveTo(verts[0].x, verts[0].y);
    for (let i = 1; i < verts.length; i++) {
      ctx.lineTo(verts[i].x, verts[i].y);
    }
    ctx.closePath();
    ctx.fillStyle = poly.color;
    ctx.fill();
  }
  exportPngBtn.disabled = false;
}

function createSvg(polys, width, height) {
  const xmlns = 'http://www.w3.org/2000/svg';
  const svgEl = document.createElementNS(xmlns, 'svg');
  svgEl.setAttribute('width', width);
  svgEl.setAttribute('height', height);
  svgEl.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svgEl.setAttribute('xmlns', xmlns);
  svgEl.setAttribute('shape-rendering', 'crispEdges');
  for (const poly of polys) {
    const points = poly.vertices.map((v) => `${v.x},${v.y}`).join(' ');
    const polygonEl = document.createElementNS(xmlns, 'polygon');
    polygonEl.setAttribute('points', points);
    polygonEl.setAttribute('fill', poly.color);
    svgEl.appendChild(polygonEl);
  }
  return svgEl;
}

function serializeSvg(svgEl) {
  const serializer = new XMLSerializer();
  let str = serializer.serializeToString(svgEl);
  if (!str.match(/^<\?xml/)) {
    str = '<?xml version="1.0" standalone="no"?>\n' + str;
  }
  return str;
}

function downloadSvg() {
  if (!svgString) return;
  const blob = new Blob([svgString], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'tiling.svg';
  a.click();
  URL.revokeObjectURL(url);
}

function downloadPng() {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tiling.png';
    a.click();
    URL.revokeObjectURL(url);
  });
}

function generateTiling() {
  if (!sourceImage || !imageCanvas) return;
  const count = parseInt(countRange.value, 10);
  const maxSides = parseInt(maxSidesRange.value, 10);
  const jitter = parseFloat(jitterRange.value);
  setStatus('Generating points and triangulation…');
  const { width, height } = imageCanvas;
  const pts = generatePoints(count, jitter, width, height);
  const { triangles, points } = bowyerWatson(pts, width, height);
  let neighbors = buildNeighborMap(triangles, points.length);
  const avgNeighbors = neighbors.reduce((sum, nbs) => sum + nbs.length, 0) / Math.max(1, neighbors.length);
  if (!triangles.length || avgNeighbors < 3) {
    neighbors = buildNearestNeighborMap(points, 16);
  }
  setStatus('Building polygons and sampling colours…');
  const cells = buildCells(points, neighbors, width, height, maxSides);
  polygons = cells.map((cell) => ({
    vertices: cell.vertices,
    color: generatePolygonColor(cell.vertices),
  }));
  renderToCanvas(polygons, width, height);
  sourcePreviewImg.style.display = 'none';
  const svgEl = createSvg(polygons, width, height);
  preview.querySelectorAll('svg').forEach((el) => el.remove());
  svgString = serializeSvg(svgEl);
  svgEl.style.maxWidth = '100%';
  svgEl.style.maxHeight = '100%';
  preview.appendChild(svgEl);
  exportSvgBtn.disabled = false;
  setStatus(`Done. Generated ${polygons.length} polygons.`);
}
