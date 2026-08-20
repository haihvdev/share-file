/**
 * Animated cadastral (land-registry) background for the tools-worker pages.
 *
 * Ported from G:\haihvdev\keywind\src\data\cadastralBackground.ts
 * Ngày port: 2026-08-15
 *
 * Khác biệt duy nhất so với nguồn:
 *   - Dark-mode dùng class `dark` trên <html> + MutationObserver
 *     thay vì prefers-color-scheme media query (tools-worker kiểm soát
 *     theme bằng class, không dùng media query).
 *   - Selector canvas đổi từ #kc-cadastral-background thành
 *     #tools-cadastral-background.
 *   - Code được bọc trong IIFE, bỏ toàn bộ type/interface TypeScript.
 *
 * Xem plan: plans/2026-08-15/09-51-doi-nen-tools-worker-nhu-login-keywind.md
 *   (Gói 1 — Port canvas cadastral thành static asset)
 *
 * Giai đoạn 2 (2026-08-15): Lớp nền Voronoi + grid trắc địa + station
 * đã được thay bằng:
 *   - Lưới kinh-vĩ tuyến toàn thế giới (orthographic, tâm Việt Nam).
 *   - Bản đồ 99 phường/xã tỉnh Bắc Ninh (nguồn GeoJSON VNLIS,
 *     xem public/vbdlis/js/bacninh-geo.js).
 *   Các đối tượng khác (entities, links, spotlight, hover ring, pulses,
 *   reduced-motion, resize) giữ nguyên hành vi và thông số.
 *
 * Renders an HTML5 canvas with two background layers:
 *   1) A graticule globe (orthographic, centred on Vietnam) drawn with
 *      palette.grid colour at low alpha. Radius covers the full viewport
 *      so the latitude/longitude grid is visible across the entire screen.
 *   2) A flat equirectangular map of Bac Ninh province (99 communes)
 *      rendered as transparent mesh strokes (grid colour); hover lights up
 *      the commune and shows its name.
 * Entity badges drift across the canvas, are attracted to the cursor,
 * and are linked like a network. Parcels pulse, and hover shows a ring.
 *
 * The canvas is transparent, pointer-events: none, and drawn behind the
 * page content. It respects `prefers-reduced-motion` (renders a single
 * static frame) and dark/light palettes controlled by the `dark` class
 * on <html>.
 */
(function () {
  'use strict';

  var PALETTE_LIGHT = {
    grid: [13, 148, 136], // teal-600
    parcelFill: [16, 185, 129], // emerald-500
    parcelStroke: [4, 120, 87], // emerald-700
    stake: [4, 120, 87],
    ring: [4, 120, 87],
    entity: [29, 78, 216], // blue-700
    link: [37, 99, 235], // blue-600
    spotlight: [13, 148, 136],
  };

  var PALETTE_DARK = {
    grid: [94, 234, 212], // teal-300
    parcelFill: [52, 211, 153], // emerald-400
    parcelStroke: [52, 211, 153],
    stake: [110, 231, 183], // emerald-300
    ring: [52, 211, 153],
    entity: [147, 197, 253], // blue-300
    link: [96, 165, 250], // blue-400
    spotlight: [45, 212, 191], // teal-400
  };

  // --- Giai đoạn 2: lưới kinh-vĩ tuyến ---
  var GRATICULE_STEP = 15; // bước lưới (độ) — giá trị khởi tạo, sẽ hiệu chỉnh mật độ sau khi xem trên view thực tế

  // --- Pulse ---
  var PULSE_LIFETIME = 4600;
  var PULSE_SPAWN_BASE = 900;
  var PULSE_MAX = 8;

  // --- Entity / interaction (giữ nguyên giá trị cũ) ---
  var ENTITY_COUNT = 14;
  var ENTITY_SPEED = 26; // px/s
  var WANDER_FORCE = 18;
  var WANDER_TURN = 2.4; // rad/s of heading jitter
  var MOUSE_PULL = 60; // px/s^2 toward the cursor
  var MOUSE_ARRIVE = 130; // entities ease off inside this radius
  var SEPARATION_DIST = 95;
  var SEPARATION_FORCE = 34;
  var LINK_DIST = 250;
  var BOUND_MARGIN = 70;
  var BOUND_FORCE = 45;
  var SPOTLIGHT_RADIUS = 280;
  var MOUSE_IDLE_MS = 1800;
  var HOVER_ENTER_MS = 250;
  var HOVER_RING_MS = 500;

  /** Fixed entities for the reduced-motion still frame. */
  var STATIC_ENTITIES = [
    [0.18, 0.3, 'database'],
    [0.42, 0.68, 'person'],
    [0.64, 0.24, 'organization'],
    [0.82, 0.56, 'government'],
    [0.3, 0.46, 'location'],
    [0.12, 0.72, 'document'],
    [0.55, 0.85, 'ledger'],
    [0.88, 0.2, 'signature'],
    [0.7, 0.75, 'certificate'],
  ];

  var ENTITY_KINDS = [
    'database',
    'person',
    'organization',
    'government',
    'location',
    'document',
    'ledger',
    'signature',
    'certificate',
  ];

  /** Deterministic pseudo-random in [0, 1) from two integer coordinates. */
  function hash(x, y) {
    var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function smoothstep(t) {
    var clamped = Math.min(1, Math.max(0, t));
    return clamped * clamped * (3 - 2 * clamped);
  }

  function rgba(rgb, alpha) {
    return 'rgba(' + rgb[0] + ', ' + rgb[1] + ', ' + rgb[2] + ', ' + alpha + ')';
  }

  // ================================================================
  // Giai đoạn 2 — Lưới kinh-vĩ tuyến (orthographic, tâm Việt Nam)
  // ================================================================

  var GRATICULE_LON0 = 105.8;
  var GRATICULE_LAT0 = 21.3;
  var GRATICULE_LON0_RAD = GRATICULE_LON0 * Math.PI / 180;
  var GRATICULE_LAT0_RAD = GRATICULE_LAT0 * Math.PI / 180;
  var GRATICULE_SIN_PHI0 = Math.sin(GRATICULE_LAT0_RAD);
  var GRATICULE_COS_PHI0 = Math.cos(GRATICULE_LAT0_RAD);

  /**
   * Orthographic projection: geographic (lon, lat in degrees) to screen (x, y).
   * Returns null if the point is on the far side of the globe (not visible).
   */
  function orthoProject(lonDeg, latDeg, cx, cy, R) {
    var lambda = lonDeg * Math.PI / 180;
    var phi = latDeg * Math.PI / 180;
    var cosPhi = Math.cos(phi);
    var sinPhi = Math.sin(phi);
    var dl = lambda - GRATICULE_LON0_RAD;
    var cosDl = Math.cos(dl);
    var sinDl = Math.sin(dl);
    // Visibility check: dot product with view direction
    var vis = GRATICULE_SIN_PHI0 * sinPhi + GRATICULE_COS_PHI0 * cosPhi * cosDl;
    if (vis < 0) return null;
    var x = cx + R * cosPhi * sinDl;
    var y = cy - R * (GRATICULE_COS_PHI0 * sinPhi - GRATICULE_SIN_PHI0 * cosPhi * cosDl);
    return [x, y];
  }

  // ================================================================
  // Giai đoạn 2 — Bản đồ Bắc Ninh (equirectangular fit-width)
  // ================================================================

  var bacninhRaw = (window.__BACNINH_GEO__ && window.__BACNINH_GEO__.communes) || null;

  /**
   * Chiếu equirectangular fit-width cho 99 polygon phường/xã Bắc Ninh.
   * view: { zoom, panX, panY, center } — center = căn giữa (trang /map và embed).
   * Trả về { parcels, cx, cy, centerY, k0 } hoặc null nếu thiếu dữ liệu.
   */
  function projectBacNinh(width, height, view) {
    if (!bacninhRaw || bacninhRaw.length < 1) return null;
    view = view || {};
    var zoom = view.zoom || 1;
    var panX = view.panX || 0;
    var panY = view.panY || 0;
    var centerMap = !!view.center;

    var bbox = window.__BACNINH_GEO__.bbox;
    var minLon = bbox[0], minLat = bbox[1], maxLon = bbox[2], maxLat = bbox[3];
    var midLon = (minLon + maxLon) / 2;
    var midLat = (minLat + maxLat) / 2;
    var cosMid = Math.cos(midLat * Math.PI / 180);

    var k0 = width / ((maxLon - minLon) * cosMid);
    if (k0 * (maxLat - minLat) > 0.8 * height) {
      k0 = 0.8 * height / (maxLat - minLat);
    }
    var k = k0 * zoom;
    var mapPixelHeight0 = (maxLat - minLat) * k0;

    var headerEl = document.querySelector('header');
    var headerH = headerEl ? (headerEl.getBoundingClientRect().height || 64) : 0;
    var footerEl = document.querySelector('footer');
    var footerH = footerEl ? footerEl.getBoundingClientRect().height : 0;
    var centerY;
    if (centerMap) {
      centerY = headerH + (height - headerH - footerH) / 2;
    } else {
      centerY = headerH + 8 + mapPixelHeight0 / 2;
    }
    var cx = width / 2 + panX;
    var cy = centerY + panY;

    var parcels = [];
    for (var ci = 0; ci < bacninhRaw.length; ci++) {
      var ring = bacninhRaw[ci];
      var flat = [];
      for (var pi = 0; pi < ring.length; pi++) {
        flat.push(
          cx + (ring[pi][0] - midLon) * cosMid * k,
          cy - (ring[pi][1] - midLat) * k
        );
      }
      parcels.push(flat);
    }

    return { parcels: parcels, cx: cx, cy: cy, centerY: centerY, k0: k0 };
  }

  function spawnEntities(geometry) {
    var entities = [];
    for (var i = 0; i < ENTITY_COUNT; i++) {
      var angle = Math.random() * Math.PI * 2;
      entities.push({
        x: BOUND_MARGIN + Math.random() * (geometry.width - BOUND_MARGIN * 2),
        y: BOUND_MARGIN + Math.random() * (geometry.height - BOUND_MARGIN * 2),
        vx: Math.cos(angle) * ENTITY_SPEED * 0.5,
        vy: Math.sin(angle) * ENTITY_SPEED * 0.5,
        wander: angle,
        kind: ENTITY_KINDS[i % ENTITY_KINDS.length],
        size: 10 + Math.random() * 3,
      });
    }
    return entities;
  }

  function initCadastralBackground() {
    var canvas = document.querySelector('#tools-cadastral-background');
    if (!canvas) return;

    var hideFloat = canvas.getAttribute('data-hide-float') === '1';
    var isEmbed = canvas.getAttribute('data-embed') === '1';
    var allowZoom = canvas.getAttribute('data-map-zoom') === '1' || isEmbed;
    var centerMap = isEmbed || allowZoom || /\/vbdlis\/map(?:\/|$)/.test(location.pathname);
    var view = { zoom: 1, panX: 0, panY: 0, center: centerMap };
    var ZOOM_MIN = 1;
    var ZOOM_MAX = 6;

    var context = canvas.getContext('2d');
    if (!context) return;

    var root = document.documentElement;
    var isDark = function () { return root.classList.contains('dark'); };

    var reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    var palette = isDark() ? PALETTE_DARK : PALETTE_LIGHT;

    var bacninh = projectBacNinh(window.innerWidth, window.innerHeight, view);
    var geometry = bacninh
      ? { width: window.innerWidth, height: window.innerHeight, parcels: bacninh.parcels }
      : { width: window.innerWidth, height: window.innerHeight, parcels: [] };

    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    var pulses = [];
    var entities = [];
    var hover = null;
    var nextSpawn = 0;
    var frame = 0;
    var lastNow = 0;
    var mouse = {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
      sx: window.innerWidth / 2,
      sy: window.innerHeight / 2,
      strength: 0,
      lastMove: -Infinity,
    };

    // ================================================================
    // Resize
    // ================================================================

    var reproject = function () {
      bacninh = projectBacNinh(geometry.width, geometry.height, view);
      geometry.parcels = bacninh ? bacninh.parcels : [];
      pulses = pulses.filter(function (p) { return p.parcel < geometry.parcels.length; });
    };

    var applyZoomAt = function (mx, my, nextZoom) {
      nextZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, nextZoom));
      if (nextZoom === view.zoom) return;
      var centerY = bacninh && bacninh.centerY != null
        ? bacninh.centerY
        : geometry.height / 2;
      var wx = (mx - geometry.width / 2 - view.panX) / view.zoom;
      var wy = (my - centerY - view.panY) / view.zoom;
      view.zoom = nextZoom;
      if (view.zoom <= ZOOM_MIN) {
        view.zoom = ZOOM_MIN;
        view.panX = 0;
        view.panY = 0;
      } else {
        view.panX = mx - geometry.width / 2 - wx * view.zoom;
        view.panY = my - centerY - wy * view.zoom;
      }
      reproject();
      if (reducedMotionQuery.matches) drawStatic();
    };

    var resize = function () {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      var width = window.innerWidth;
      var height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      geometry.width = width;
      geometry.height = height;
      reproject();
      for (var i = 0; i < entities.length; i++) {
        var entity = entities[i];
        entity.x = Math.min(Math.max(entity.x, BOUND_MARGIN), geometry.width - BOUND_MARGIN);
        entity.y = Math.min(Math.max(entity.y, BOUND_MARGIN), geometry.height - BOUND_MARGIN);
      }
      if (reducedMotionQuery.matches) {
        drawStatic();
      }
    };

    // ================================================================
    // Trace polygon — flat vertex array [x1,y1,x2,y2,...]
    // ================================================================

    var traceParcel = function (index) {
      var vertices = geometry.parcels[index];
      context.beginPath();
      context.moveTo(vertices[0], vertices[1]);
      for (var i = 2; i < vertices.length; i += 2) {
        context.lineTo(vertices[i], vertices[i + 1]);
      }
      context.closePath();
    };

    /** Point-in-polygon test (ray casting — works for any simple polygon). */
    var pointInParcel = function (index, x, y) {
      var vertices = geometry.parcels[index];
      var count = vertices.length / 2;
      var inside = false;
      for (var i = 0, j = count - 1; i < count; j = i++) {
        var xi = vertices[i * 2];
        var yi = vertices[i * 2 + 1];
        var xj = vertices[j * 2];
        var yj = vertices[j * 2 + 1];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) {
          inside = !inside;
        }
      }
      return inside;
    };

    var parcelAt = function (x, y) {
      for (var i = 0; i < geometry.parcels.length; i++) {
        if (pointInParcel(i, x, y)) return i;
      }
      return -1;
    };

    // ================================================================
    // Graticule — lưới kinh-vĩ tuyến orthographic tâm Việt Nam
    // ================================================================

    var drawGraticule = function () {
      var cx = geometry.width / 2;
      var cy = geometry.height / 2;
      // Ưu tiên hiện rõ lưới kinh-vĩ tuyến toàn màn, không cần thấy trọn viền cầu
      var R = 0.9 * Math.max(geometry.width, geometry.height);
      var step = GRATICULE_STEP;

      // Đĩa cầu rất nhẹ — viền đĩa dùng alpha grid cũ (0.1 dark, 0.13 light)
      context.fillStyle = rgba(palette.grid, 0.03);
      context.beginPath();
      context.arc(cx, cy, R, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = rgba(palette.grid, isDark() ? 0.1 : 0.13);
      context.lineWidth = 1;
      context.stroke();

      // Kinh tuyến (meridian): λ = λ0 + k*step — đậm hơn 1 chút theo yêu cầu (0.2 light / 0.16 dark)
      context.lineWidth = 1;
      context.strokeStyle = rgba(palette.grid, isDark() ? 0.16 : 0.2);
      for (var km = -Math.floor(180 / step); km <= Math.floor(180 / step); km++) {
        if (km === 0) continue; // bỏ trùng λ0
        var lon = GRATICULE_LON0 + km * step;
        context.beginPath();
        var started = false;
        for (var phi = -88; phi <= 88; phi += 2) {
          var pt = orthoProject(lon, phi, cx, cy, R);
          if (pt) {
            if (!started) { context.moveTo(pt[0], pt[1]); started = true; }
            else context.lineTo(pt[0], pt[1]);
          } else {
            started = false;
          }
        }
        context.stroke();
      }

      // Vĩ tuyến (parallel): φ = k*step
      for (var kp = -Math.floor(90 / step); kp <= Math.floor(90 / step); kp++) {
        var lat = kp * step;
        context.beginPath();
        var started2 = false;
        for (var lambda = GRATICULE_LON0 - 180; lambda <= GRATICULE_LON0 + 180; lambda += 2) {
          var pt2 = orthoProject(lambda, lat, cx, cy, R);
          if (pt2) {
            if (!started2) { context.moveTo(pt2[0], pt2[1]); started2 = true; }
            else context.lineTo(pt2[0], pt2[1]);
          } else {
            started2 = false;
          }
        }
        context.stroke();
      }
    };

    // ================================================================
    // Mesh xã — stroke từng polygon phường/xã
    // ================================================================

    var drawCommuneMesh = function () {
      if (!geometry.parcels.length) return;
      // Ranh giới xã đậm hơn lưới cầu 1 chút để không bị lưới làm mờ ở viền màn
      context.strokeStyle = rgba(palette.grid, isDark() ? 0.18 : 0.22);
      context.lineWidth = 1.2;
      for (var i = 0; i < geometry.parcels.length; i++) {
        traceParcel(i);
        context.stroke();
      }
    };

    // ================================================================
    // Pulse — giữ nguyên hành vi cũ, giờ parcel = polygon xã
    // ================================================================

    var pulseAlpha = function (pulse, now) {
      var progress = (now - pulse.start) / PULSE_LIFETIME;
      if (progress < 0 || progress > 1) return 0;
      return smoothstep(progress / 0.22) * smoothstep((1 - progress) / 0.3);
    };

    var spawnPulses = function (now) {
      if (now < nextSpawn || pulses.length >= PULSE_MAX) return;
      nextSpawn = now + PULSE_SPAWN_BASE + hash(pulses.length, Math.floor(now / 1000)) * 700;

      for (var attempt = 0; attempt < 12; attempt++) {
        var parcel = Math.floor(hash(attempt, Math.floor(now / 37)) * geometry.parcels.length);
        var duplicate = false;
        for (var p = 0; p < pulses.length; p++) {
          if (pulses[p].parcel === parcel) { duplicate = true; break; }
        }
        if (duplicate) continue;
        pulses.push({ parcel: parcel, start: now });
        return;
      }
    };

    var drawPulses = function (now) {
      pulses = pulses.filter(function (pulse) { return pulseAlpha(pulse, now) > 0; });

      for (var pi = 0; pi < pulses.length; pi++) {
        var pulse = pulses[pi];
        var alpha = pulseAlpha(pulse, now);
        if (alpha <= 0) continue;

        // Đổ fill polygon xã — alpha cũ: dark 0.12, light 0.1
        traceParcel(pulse.parcel);
        context.fillStyle = rgba(palette.parcelFill, alpha * (isDark() ? 0.12 : 0.1));
        context.fill();

        // Viền polygon xã — alpha cũ: dark 0.5, light 0.55
        context.strokeStyle = rgba(palette.parcelStroke, alpha * (isDark() ? 0.5 : 0.55));
        context.lineWidth = 1.5;
        context.stroke();

        // Corner stakes ở mọi đỉnh polygon
        var vertices = geometry.parcels[pulse.parcel];
        context.fillStyle = rgba(palette.stake, alpha * 0.75);
        for (var i = 0; i < vertices.length; i += 2) {
          context.beginPath();
          context.arc(vertices[i], vertices[i + 1], 2.5, 0, Math.PI * 2);
          context.fill();
        }

        // Ring mở rộng tại tâm chuột (giữ nguyên giá trị cũ)
        var progress = (now - pulse.start) / PULSE_LIFETIME;
        if (progress < 0.4) {
          var ringProgress = progress / 0.4;
          context.beginPath();
          context.arc(mouse.sx, mouse.sy, 4 + ringProgress * 22, 0, Math.PI * 2);
          context.strokeStyle = rgba(palette.ring, (1 - ringProgress) * alpha * 0.5);
          context.lineWidth = 1.5;
          context.stroke();
        }
      }
    };

    // ================================================================
    // Spotlight, mouse, hover — giữ nguyên hành vi cũ
    // ================================================================

    var drawSpotlight = function () {
      if (mouse.strength <= 0.01) return;
      var gradient = context.createRadialGradient(mouse.sx, mouse.sy, 0, mouse.sx, mouse.sy, SPOTLIGHT_RADIUS);
      gradient.addColorStop(0, rgba(palette.spotlight, mouse.strength * (isDark() ? 0.09 : 0.1)));
      gradient.addColorStop(1, rgba(palette.spotlight, 0));
      context.fillStyle = gradient;
      context.fillRect(mouse.sx - SPOTLIGHT_RADIUS, mouse.sy - SPOTLIGHT_RADIUS, SPOTLIGHT_RADIUS * 2, SPOTLIGHT_RADIUS * 2);
    };

    var updateMouse = function (now, dt) {
      var target = now - mouse.lastMove < MOUSE_IDLE_MS ? 1 : 0;
      mouse.strength += (target - mouse.strength) * Math.min(1, dt * 4);
      var follow = Math.min(1, dt * 8);
      mouse.sx += (mouse.x - mouse.sx) * follow;
      mouse.sy += (mouse.y - mouse.sy) * follow;
    };

    /** Track which commune the pointer is over; resets the enter animation on change. */
    var updateHover = function (now) {
      if (mouse.strength <= 0.01) {
        hover = null;
        return;
      }
      var parcel = parcelAt(mouse.x, mouse.y);
      if (parcel < 0) {
        hover = null;
        return;
      }
      if (!hover || hover.parcel !== parcel) {
        hover = { parcel: parcel, start: now };
      }
    };

    /**
     * The commune under the cursor lights up: fill, boundary, corner stakes,
     * and an expanding ring at the cursor position.
     */
    var drawHover = function (now) {
      if (!hover) return;
      if (hover.parcel >= geometry.parcels.length) {
        hover = null;
        return;
      }
      var alpha = smoothstep((now - hover.start) / HOVER_ENTER_MS) * mouse.strength;
      if (alpha <= 0) return;

      traceParcel(hover.parcel);
      context.fillStyle = rgba(palette.parcelFill, alpha * (isDark() ? 0.16 : 0.14));
      context.fill();
      context.strokeStyle = rgba(palette.parcelStroke, alpha * (isDark() ? 0.6 : 0.7));
      context.lineWidth = 1.5;
      context.stroke();

      var vertices = geometry.parcels[hover.parcel];
      context.fillStyle = rgba(palette.stake, alpha * 0.8);
      for (var i = 0; i < vertices.length; i += 2) {
        context.beginPath();
        context.arc(vertices[i], vertices[i + 1], 2.5, 0, Math.PI * 2);
        context.fill();
      }

      var ringProgress = Math.min((now - hover.start) / HOVER_RING_MS, 1);
      if (ringProgress < 1) {
        context.beginPath();
        context.arc(mouse.sx, mouse.sy, 4 + ringProgress * 22, 0, Math.PI * 2);
        context.strokeStyle = rgba(palette.ring, (1 - ringProgress) * alpha * 0.5);
        context.lineWidth = 1.5;
        context.stroke();
      }

      // Hiển thị tên xã khi hover
      var bacninhNames = window.__BACNINH_GEO__ && window.__BACNINH_GEO__.names;
      if (bacninhNames && hover.parcel < bacninhNames.length) {
        var communeName = bacninhNames[hover.parcel];
        if (communeName) {
          context.font = '600 12px system-ui, -apple-system, "Segoe UI", sans-serif';
          var textWidth = context.measureText(communeName).width;
          var tx = mouse.x + 14;
          var ty = mouse.y - 14;
          // Lật sang trái chuột nếu tràn mép phải viewport
          if (tx + textWidth > geometry.width) {
            tx = mouse.x - 14 - textWidth;
          }
          // Vẽ dưới chuột nếu y quá gần mép trên
          if (ty < 20) {
            ty = mouse.y + 20;
          }
          // Halo strokeText tương phản
          context.lineJoin = 'round';
          context.lineWidth = 3;
          context.strokeStyle = isDark() ? 'rgba(2,6,23,0.75)' : 'rgba(255,255,255,0.75)';
          context.strokeText(communeName, tx, ty);
          context.fillStyle = rgba(palette.parcelStroke, 0.95);
          context.fillText(communeName, tx, ty);
        }
      }
    };

    // ================================================================
    // Entities — giữ nguyên hành vi cũ
    // ================================================================

    var updateEntities = function (dt) {
      for (var i = 0; i < entities.length; i++) {
        var entity = entities[i];
        var wanderScale = 1 - 0.6 * mouse.strength;
        entity.wander += (Math.random() - 0.5) * WANDER_TURN * dt;

        var ax = Math.cos(entity.wander) * WANDER_FORCE * wanderScale;
        var ay = Math.sin(entity.wander) * WANDER_FORCE * wanderScale;

        // Attraction toward the cursor, easing off near it ("arrive" behavior)
        if (mouse.strength > 0.01) {
          var dx = mouse.sx - entity.x;
          var dy = mouse.sy - entity.y;
          var dist = Math.hypot(dx, dy) || 1;
          var pull = MOUSE_PULL * mouse.strength * smoothstep(Math.min(dist / MOUSE_ARRIVE, 1));
          ax += (dx / dist) * pull;
          ay += (dy / dist) * pull;
        }

        // Steer back toward the visible area
        if (entity.x < BOUND_MARGIN) ax += BOUND_FORCE * (1 - entity.x / BOUND_MARGIN);
        if (entity.x > geometry.width - BOUND_MARGIN) ax -= BOUND_FORCE * (1 - (geometry.width - entity.x) / BOUND_MARGIN);
        if (entity.y < BOUND_MARGIN) ay += BOUND_FORCE * (1 - entity.y / BOUND_MARGIN);
        if (entity.y > geometry.height - BOUND_MARGIN) ay -= BOUND_FORCE * (1 - (geometry.height - entity.y) / BOUND_MARGIN);

        entity.vx += ax * dt;
        entity.vy += ay * dt;
      }

      // Mild repulsion so entities do not stack on top of each other
      for (var i = 0; i < entities.length; i++) {
        for (var j = i + 1; j < entities.length; j++) {
          var a = entities[i];
          var b = entities[j];
          var dx = b.x - a.x;
          var dy = b.y - a.y;
          var dist = Math.hypot(dx, dy);
          if (dist >= SEPARATION_DIST || dist === 0) continue;
          var push = SEPARATION_FORCE * (1 - dist / SEPARATION_DIST) * dt;
          a.vx -= (dx / dist) * push;
          a.vy -= (dy / dist) * push;
          b.vx += (dx / dist) * push;
          b.vy += (dy / dist) * push;
        }
      }

      for (var i = 0; i < entities.length; i++) {
        var entity = entities[i];
        var speed = Math.hypot(entity.vx, entity.vy);
        if (speed > ENTITY_SPEED) {
          entity.vx *= ENTITY_SPEED / speed;
          entity.vy *= ENTITY_SPEED / speed;
        }
        entity.x += entity.vx * dt;
        entity.y += entity.vy * dt;
      }
    };

    // ================================================================
    // Entity icons — giữ nguyên 100% từ bản cũ
    // ================================================================

    var drawEntityIcon = function (kind, cx, cy, s) {
      var iconAlpha = isDark() ? 0.9 : 0.8;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.lineWidth = 1.5;

      // Badge disc so the icon stays legible over the grid
      context.beginPath();
      context.arc(cx, cy, s * 1.45, 0, Math.PI * 2);
      context.fillStyle = rgba(palette.entity, isDark() ? 0.08 : 0.07);
      context.fill();
      context.strokeStyle = rgba(palette.entity, isDark() ? 0.35 : 0.3);
      context.lineWidth = 1;
      context.stroke();

      context.strokeStyle = rgba(palette.entity, iconAlpha);
      context.fillStyle = rgba(palette.entity, iconAlpha);
      context.lineWidth = 1.5;

      switch (kind) {
        case 'database': {
          var rx = s * 0.5;
          var ry = s * 0.2;
          var top = cy - s * 0.55;
          var bottom = cy + s * 0.55;
          context.beginPath();
          context.ellipse(cx, top, rx, ry, 0, 0, Math.PI * 2);
          context.stroke();
          context.beginPath();
          context.moveTo(cx - rx, top);
          context.lineTo(cx - rx, bottom);
          context.moveTo(cx + rx, top);
          context.lineTo(cx + rx, bottom);
          context.stroke();
          context.beginPath();
          context.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
          context.stroke();
          context.beginPath();
          context.ellipse(cx, bottom, rx, ry, 0, 0, Math.PI);
          context.stroke();
          break;
        }
        case 'person': {
          context.beginPath();
          context.arc(cx, cy - s * 0.34, s * 0.26, 0, Math.PI * 2);
          context.stroke();
          context.beginPath();
          context.arc(cx, cy + s * 0.82, s * 0.58, Math.PI * 1.18, Math.PI * 1.82);
          context.stroke();
          break;
        }
        case 'organization': {
          var w = s * 0.52;
          context.strokeRect(cx - w, cy - s * 0.62, w * 2, s * 1.24);
          var offsets = [
            [-0.24, -0.32],
            [0.24, -0.32],
            [-0.24, 0.08],
            [0.24, 0.08],
          ];
          for (var oi = 0; oi < offsets.length; oi++) {
            var ox = offsets[oi][0];
            var oy = offsets[oi][1];
            context.fillRect(cx + ox * s - s * 0.09, cy + oy * s - s * 0.09, s * 0.18, s * 0.18);
          }
          break;
        }
        case 'government': {
          var baseY = cy + s * 0.6;
          var lintelY = cy - s * 0.26;
          context.beginPath();
          context.moveTo(cx - s * 0.72, lintelY);
          context.lineTo(cx + s * 0.72, lintelY);
          context.moveTo(cx - s * 0.72, baseY);
          context.lineTo(cx + s * 0.72, baseY);
          context.moveTo(cx - s * 0.6, lintelY);
          context.lineTo(cx, cy - s * 0.72);
          context.lineTo(cx + s * 0.6, lintelY);
          context.stroke();
          context.beginPath();
          var govOffsets = [-0.42, -0.14, 0.14, 0.42];
          for (var gi = 0; gi < govOffsets.length; gi++) {
            context.moveTo(cx + govOffsets[gi] * s, lintelY);
            context.lineTo(cx + govOffsets[gi] * s, baseY);
          }
          context.stroke();
          break;
        }
        case 'location': {
          context.beginPath();
          context.arc(cx, cy - s * 0.3, s * 0.34, 0, Math.PI * 2);
          context.stroke();
          context.beginPath();
          context.moveTo(cx, cy + s * 0.72);
          context.lineTo(cx - s * 0.24, cy - s * 0.02);
          context.lineTo(cx + s * 0.24, cy - s * 0.02);
          context.closePath();
          context.fill();
          context.beginPath();
          context.arc(cx, cy - s * 0.3, s * 0.11, 0, Math.PI * 2);
          context.fill();
          break;
        }
        case 'document': {
          // Page with a folded top-right corner and text lines
          context.beginPath();
          context.moveTo(cx - s * 0.42, cy - s * 0.62);
          context.lineTo(cx + s * 0.18, cy - s * 0.62);
          context.lineTo(cx + s * 0.5, cy - s * 0.3);
          context.lineTo(cx + s * 0.5, cy + s * 0.65);
          context.lineTo(cx - s * 0.42, cy + s * 0.65);
          context.closePath();
          context.stroke();
          context.beginPath();
          context.moveTo(cx + s * 0.18, cy - s * 0.62);
          context.lineTo(cx + s * 0.18, cy - s * 0.3);
          context.lineTo(cx + s * 0.5, cy - s * 0.3);
          var docYOffsets = [-0.02, 0.22, 0.46];
          for (var di = 0; di < docYOffsets.length; di++) {
            context.moveTo(cx - s * 0.24, cy + docYOffsets[di] * s);
            context.lineTo(cx + s * 0.3, cy + docYOffsets[di] * s);
          }
          context.stroke();
          break;
        }
        case 'ledger': {
          // Bound register: cover, spine, ruled rows
          context.strokeRect(cx - s * 0.5, cy - s * 0.6, s, s * 1.2);
          context.beginPath();
          context.moveTo(cx - s * 0.28, cy - s * 0.6);
          context.lineTo(cx - s * 0.28, cy + s * 0.6);
          var ledgerYOffsets = [-0.15, 0.2];
          for (var li = 0; li < ledgerYOffsets.length; li++) {
            context.moveTo(cx - s * 0.14, cy + ledgerYOffsets[li] * s);
            context.lineTo(cx + s * 0.36, cy + ledgerYOffsets[li] * s);
          }
          context.stroke();
          break;
        }
        case 'signature': {
          // Handwritten squiggle over a signing line
          context.beginPath();
          context.moveTo(cx - s * 0.55, cy + s * 0.3);
          context.bezierCurveTo(cx - s * 0.3, cy - s * 0.15, cx - s * 0.15, cy + s * 0.5, cx + s * 0.05, cy + s * 0.05);
          context.bezierCurveTo(cx + s * 0.2, cy - s * 0.25, cx + s * 0.4, cy + s * 0.2, cx + s * 0.55, cy - s * 0.1);
          context.stroke();
          context.beginPath();
          context.moveTo(cx - s * 0.5, cy + s * 0.6);
          context.lineTo(cx + s * 0.5, cy + s * 0.6);
          context.stroke();
          break;
        }
        case 'certificate': {
          // Landscape diploma with a seal and ribbons at the bottom right
          context.strokeRect(cx - s * 0.65, cy - s * 0.5, s * 1.3, s * 0.95);
          context.beginPath();
          context.moveTo(cx - s * 0.4, cy - s * 0.24);
          context.lineTo(cx + s * 0.05, cy - s * 0.24);
          context.moveTo(cx - s * 0.4, cy - s * 0.02);
          context.lineTo(cx - s * 0.08, cy - s * 0.02);
          context.stroke();
          // Ribbon tails
          context.beginPath();
          context.moveTo(cx + s * 0.24, cy + s * 0.14);
          context.lineTo(cx + s * 0.16, cy + s * 0.62);
          context.moveTo(cx + s * 0.38, cy + s * 0.14);
          context.lineTo(cx + s * 0.44, cy + s * 0.62);
          context.stroke();
          // Seal
          context.beginPath();
          context.arc(cx + s * 0.31, cy + s * 0.05, s * 0.22, 0, Math.PI * 2);
          context.stroke();
          break;
        }
      }
    };

    var drawEntityLinks = function () {
      var baseAlpha = isDark() ? 0.4 : 0.42;
      context.lineWidth = 1;
      for (var i = 0; i < entities.length; i++) {
        for (var j = i + 1; j < entities.length; j++) {
          var a = entities[i];
          var b = entities[j];
          var dist = Math.hypot(b.x - a.x, b.y - a.y);
          if (dist >= LINK_DIST) continue;
          context.strokeStyle = rgba(palette.link, (1 - dist / LINK_DIST) * baseAlpha);
          context.beginPath();
          context.moveTo(a.x, a.y);
          context.lineTo(b.x, b.y);
          context.stroke();
        }
      }

      // Brighter tether from the cursor to nearby entities
      if (mouse.strength > 0.02) {
        var reach = LINK_DIST * 1.1;
        for (var i = 0; i < entities.length; i++) {
          var entity = entities[i];
          var dist = Math.hypot(mouse.sx - entity.x, mouse.sy - entity.y);
          if (dist >= reach) continue;
          context.strokeStyle = rgba(palette.link, (1 - dist / reach) * 0.55 * mouse.strength);
          context.beginPath();
          context.moveTo(mouse.sx, mouse.sy);
          context.lineTo(entity.x, entity.y);
          context.stroke();
        }
      }
    };

    var drawEntities = function () {
      drawEntityLinks();
      for (var i = 0; i < entities.length; i++) {
        var entity = entities[i];
        drawEntityIcon(entity.kind, entity.x, entity.y, entity.size);
      }
    };

    // ================================================================
    // Main draw frame — thứ tự lớp: graticule → mesh →
    //   spotlight → hover → pulses → entities
    // ================================================================

    var drawFrame = function (now) {
      var dt = lastNow === 0 ? 0 : Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;

      context.clearRect(0, 0, geometry.width, geometry.height);
      updateMouse(now, dt);
      drawGraticule();    // Lớp dưới: lưới kinh-vĩ tuyến thế giới
      drawCommuneMesh();  // Mesh xã
      drawSpotlight();
      updateHover(now);
      drawHover(now);
      spawnPulses(now);
      drawPulses(now);
      if (!hideFloat) {
        updateEntities(dt);
        drawEntities();
      }
    };

    /** Single still frame for users who prefer reduced motion. */
    var drawStatic = function () {
      context.clearRect(0, 0, geometry.width, geometry.height);

      // Lớp nền: graticule + mesh
      drawGraticule();
      drawCommuneMesh();

      // Sáng cố định 3 polygon xã (giữ nguyên kiểu pulse fill cũ)
      var staticParcelIndices = [0, 49, 98];
      for (var si = 0; si < staticParcelIndices.length; si++) {
        var idx = staticParcelIndices[si];
        if (idx >= geometry.parcels.length) continue;
        traceParcel(idx);
        context.fillStyle = rgba(palette.parcelFill, 0.1);
        context.fill();
        context.strokeStyle = rgba(palette.parcelStroke, 0.5);
        context.lineWidth = 1.5;
        context.stroke();
      }

      if (!hideFloat) {
      // STATIC_ENTITIES + links — giữ đúng cấu trúc cũ
      var placed = STATIC_ENTITIES.map(function (item) {
        return {
          x: item[0] * geometry.width,
          y: item[1] * geometry.height,
          kind: item[2],
          size: 11,
        };
      });
      context.lineWidth = 1;
      for (var i = 0; i < placed.length; i++) {
        for (var j = i + 1; j < placed.length; j++) {
          var dist = Math.hypot(placed[j].x - placed[i].x, placed[j].y - placed[i].y);
          if (dist >= LINK_DIST) continue;
          context.strokeStyle = rgba(palette.link, (1 - dist / LINK_DIST) * (isDark() ? 0.4 : 0.42));
          context.beginPath();
          context.moveTo(placed[i].x, placed[i].y);
          context.lineTo(placed[j].x, placed[j].y);
          context.stroke();
        }
      }
      for (var i = 0; i < placed.length; i++) {
        drawEntityIcon(placed[i].kind, placed[i].x, placed[i].y, placed[i].size);
      }
      }

    };

    var tick = function (now) {
      drawFrame(now);
      frame = requestAnimationFrame(tick);
    };

    var start = function () {
      if (frame !== 0) cancelAnimationFrame(frame);
      frame = 0;
      lastNow = 0;
      if (reducedMotionQuery.matches) {
        drawStatic();
        return;
      }
      // No pulses at load; the spawner brings the map to life after a pause.
      pulses = [];
      nextSpawn = performance.now() + PULSE_SPAWN_BASE;
      frame = requestAnimationFrame(tick);
    };

    var onMouseMove = function (event) {
      mouse.x = event.clientX;
      mouse.y = event.clientY;
      mouse.lastMove = performance.now();
    };

    var onMouseLeave = function () {
      mouse.lastMove = -Infinity;
    };

    var onSchemeChange = function () {
      palette = isDark() ? PALETTE_DARK : PALETTE_LIGHT;
      if (reducedMotionQuery.matches) drawStatic();
    };

    new MutationObserver(onSchemeChange).observe(root, { attributes: true, attributeFilter: ['class'] });
    reducedMotionQuery.addEventListener('change', start);
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onMouseMove);
    document.documentElement.addEventListener('mouseleave', onMouseLeave);

    if (allowZoom) {
      var isChromeTarget = function (event) {
        var t = event.target;
        return !!(t && t.closest && t.closest('header, footer, a, button, nav, input, label'));
      };
      var onWheel = function (event) {
        if (isChromeTarget(event)) return;
        event.preventDefault();
        var factor = event.deltaY > 0 ? 1 / 1.12 : 1.12;
        applyZoomAt(event.clientX, event.clientY, view.zoom * factor);
      };
      window.addEventListener('wheel', onWheel, { passive: false });

      var dragging = false;
      var lastPx = 0;
      var lastPy = 0;
      var onPointerDown = function (event) {
        if (event.pointerType === 'touch') return;
        if (event.button != null && event.button !== 0) return;
        if (isChromeTarget(event)) return;
        if (view.zoom <= ZOOM_MIN) return;
        dragging = true;
        lastPx = event.clientX;
        lastPy = event.clientY;
      };
      var onPointerMove = function (event) {
        if (!dragging) return;
        view.panX += event.clientX - lastPx;
        view.panY += event.clientY - lastPy;
        lastPx = event.clientX;
        lastPy = event.clientY;
        reproject();
      };
      var onPointerUp = function () {
        dragging = false;
      };
      var onDblClick = function (event) {
        if (isChromeTarget(event)) return;
        event.preventDefault();
        view.zoom = ZOOM_MIN;
        view.panX = 0;
        view.panY = 0;
        reproject();
        if (reducedMotionQuery.matches) drawStatic();
      };
      window.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
      window.addEventListener('dblclick', onDblClick);

      var pinchStartDist = 0;
      var pinchStartZoom = 1;
      var pinchWx = 0;
      var pinchWy = 0;
      var pinchCx = 0;
      var pinchCy = 0;
      var lastTouch = null;
      var touchDist = function (a, b) {
        return Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
      };
      window.addEventListener('touchstart', function (event) {
        if (isChromeTarget(event)) return;
        if (event.touches.length === 2) {
          event.preventDefault();
          lastTouch = null;
          pinchStartDist = touchDist(event.touches[0], event.touches[1]);
          pinchStartZoom = view.zoom;
          pinchCx = (event.touches[0].clientX + event.touches[1].clientX) / 2;
          pinchCy = (event.touches[0].clientY + event.touches[1].clientY) / 2;
          var centerY = bacninh && bacninh.centerY != null ? bacninh.centerY : geometry.height / 2;
          pinchWx = (pinchCx - geometry.width / 2 - view.panX) / view.zoom;
          pinchWy = (pinchCy - centerY - view.panY) / view.zoom;
        } else if (event.touches.length === 1 && view.zoom > ZOOM_MIN) {
          lastTouch = { x: event.touches[0].clientX, y: event.touches[0].clientY };
        }
      }, { passive: false });
      window.addEventListener('touchmove', function (event) {
        if (event.touches.length === 2 && pinchStartDist > 0) {
          event.preventDefault();
          var dist = touchDist(event.touches[0], event.touches[1]);
          var next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, pinchStartZoom * (dist / pinchStartDist)));
          view.zoom = next;
          if (view.zoom <= ZOOM_MIN) {
            view.zoom = ZOOM_MIN;
            view.panX = 0;
            view.panY = 0;
          } else {
            var centerY = bacninh && bacninh.centerY != null ? bacninh.centerY : geometry.height / 2;
            view.panX = pinchCx - geometry.width / 2 - pinchWx * view.zoom;
            view.panY = pinchCy - centerY - pinchWy * view.zoom;
          }
          reproject();
        } else if (event.touches.length === 1 && lastTouch && view.zoom > ZOOM_MIN) {
          event.preventDefault();
          view.panX += event.touches[0].clientX - lastTouch.x;
          view.panY += event.touches[0].clientY - lastTouch.y;
          lastTouch = { x: event.touches[0].clientX, y: event.touches[0].clientY };
          reproject();
        }
      }, { passive: false });
      window.addEventListener('touchend', function () {
        pinchStartDist = 0;
        lastTouch = null;
      });
    }

    resize();
    if (!hideFloat) entities = spawnEntities(geometry);
    start();
  }

  initCadastralBackground();
})();
