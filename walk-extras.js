/* Adds "Terrain and elevation" to every walk page: a surface bar (from terrain.js)
 * and an elevation profile drawn from the walk's own GPX file.
 * Loaded automatically by edit.js, so the walk pages themselves never need changing. */
(function () {
  "use strict";
  var head = document.querySelector(".walk-head");
  if (!head || document.getElementById("terrain-elev")) return;

  var me = document.currentScript && document.currentScript.src;
  var dir = me ? me.replace(/[^\/]*(\?.*)?$/, "") : "../";
  var idm = /walk-(\d+)(?:-(\d+))?\.html/.exec(location.pathname);
  if (!idm) return;
  var id = String(parseInt(idm[1], 10)) + (idm[2] ? "." + idm[2] : "");
  var gpxLink = document.querySelector('a[href$=".gpx"]');

  /* ---------- styles ---------- */
  var css =
    "#terrain-elev{margin:2rem 0;font-family:var(--sans)}" +
    "#terrain-elev h2{font-family:var(--serif);font-size:1.4rem;margin:0 0 .75rem}" +
    "#terrain-elev h3{font-size:.95rem;margin:1.25rem 0 .4rem;color:var(--muted);font-weight:600}" +
    ".te-surface{display:flex;height:1.6rem;border-radius:3px;overflow:hidden;border:1px solid var(--line)}" +
    ".te-surface span{display:block;height:100%}" +
    ".te-legend{display:flex;flex-wrap:wrap;gap:.35rem 1.25rem;list-style:none;margin:.6rem 0 0;padding:0;font-size:.9rem}" +
    ".te-legend li{display:flex;align-items:center;gap:.4rem}" +
    ".te-legend i{display:inline-block;width:.85rem;height:.85rem;border-radius:2px;border:1px solid rgba(0,0,0,.15)}" +
    ".te-paved{background:#7d8b99}.te-gravel{background:#b98f4a}.te-grass{background:#5e9a55}" +
    ".te-unknown{background:repeating-linear-gradient(45deg,#c7cfcc,#c7cfcc 3px,#aab5b1 3px,#aab5b1 6px)}" +
    "@media (prefers-color-scheme:dark){.te-paved{background:#8d9cab}.te-gravel{background:#c79d58}.te-grass{background:#6fae65}" +
    ".te-unknown{background:repeating-linear-gradient(45deg,#4d5c59,#4d5c59 3px,#3b4846 3px,#3b4846 6px)}}" +
    ".te-note{font-size:.8rem;color:var(--muted);margin:.5rem 0 0}" +
    ".te-chart{width:100%;height:auto;display:block;touch-action:pan-y;user-select:none;-webkit-user-select:none}" +
    ".te-chart text{font:11px var(--sans);fill:var(--muted)}" +
    ".te-grid{stroke:var(--line);stroke-width:1}" +
    ".te-area{fill:var(--heather);opacity:.18}" +
    ".te-line{fill:none;stroke:var(--heather);stroke-width:2;stroke-linejoin:round}" +
    ".te-cursor{stroke:var(--bracken);stroke-width:1.5}.te-dot{fill:var(--bracken);stroke:var(--surface);stroke-width:2}" +
    ".te-read{min-height:1.5rem;margin:.4rem 0 0;font-size:.95rem;color:var(--ink)}" +
    ".te-map{height:clamp(22rem,65vh,42rem);margin:.4rem 0 .2rem;border:1px solid var(--line);border-radius:3px;isolation:isolate;background:var(--surface)}" +
    ".te-map.te-wait{display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:.9rem}" +
    ".te-stats{display:flex;flex-wrap:wrap;gap:.25rem 1.5rem;font-size:.9rem;color:var(--muted);margin:.3rem 0 0}" +
    ".te-stats b{color:var(--ink)}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  /* ---------- helpers ---------- */
  function h(tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }
  function ns(tag, attrs) { var n = document.createElementNS("http://www.w3.org/2000/svg", tag); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function fmt(n) { return Math.round(n).toLocaleString("en-GB"); }

  function surfaceBlock(t) {
    var names = [["Paved", "te-paved"], ["Gravel / track", "te-gravel"], ["Grass / natural", "te-grass"], ["Unknown", "te-unknown"]];
    var total = t.reduce(function (a, b) { return a + b; }, 0);
    if (!(total > 0)) return null;
    /* whole-number percentages that add up to 100 */
    var raw = t.map(function (v) { return v / total * 100; }), pct = raw.map(Math.floor);
    var left = 100 - pct.reduce(function (a, b) { return a + b; }, 0);
    raw.map(function (v, i) { return [v - Math.floor(v), i]; }).sort(function (a, b) { return b[0] - a[0]; })
      .slice(0, left).forEach(function (x) { pct[x[1]]++; });
    var box = h("div");
    box.appendChild(h("h3", null, "Terrain"));
    var bar = h("div", "te-surface"); bar.setAttribute("role", "img");
    var legend = h("ul", "te-legend"), label = [];
    names.forEach(function (n, i) {
      if (!(t[i] > 0)) return;
      var s = h("span", n[1]); s.style.width = (t[i] / total * 100) + "%"; s.title = n[0] + ": " + t[i].toFixed(1) + " mi"; bar.appendChild(s);
      legend.appendChild(h("li", null, '<i class="' + n[1] + '"></i>' + n[0] + ' <b>' + t[i].toFixed(1) + ' mi</b> (' + pct[i] + '%)'));
      label.push(n[0] + " " + pct[i] + "%");
    });
    bar.setAttribute("aria-label", "Terrain: " + label.join(", "));
    box.appendChild(bar); box.appendChild(legend);
    box.appendChild(h("p", "te-note", "Estimated from OpenStreetMap data, so treat it as a guide rather than a survey."));
    return box;
  }

  /* ---------- GPX -> profile ---------- */
  function parseGpx(text) {
    var re = /<trkpt[^>]*?lat="([-\d.]+)"[^>]*?lon="([-\d.]+)"[^>]*>\s*(?:<ele>([-\d.]+)<\/ele>)?/g, m, pts = [];
    while ((m = re.exec(text))) if (m[3] !== undefined) pts.push([parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]) * 3.28084]);
    if (pts.length < 10) return null;
    var d = 0, out = [[0, pts[0][2], pts[0][0], pts[0][1]]], R = 3958.761, rad = Math.PI / 180;
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], dp = (b[0] - a[0]) * rad, dl = (b[1] - a[1]) * rad;
      var q = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dl / 2) * Math.sin(dl / 2);
      d += 2 * R * Math.asin(Math.sqrt(q)); out.push([d, b[2], b[0], b[1]]);
    }
    var sm = out.map(function (p, i) {                       /* light smoothing, 5 points */
      var s = 0, c = 0; for (var k = i - 2; k <= i + 2; k++) if (out[k]) { s += out[k][1]; c++; }
      return [p[0], s / c, p[2], p[3]];
    });
    var step = Math.max(1, Math.floor(sm.length / 500)), red = [];
    for (var j = 0; j < sm.length; j += step) red.push(sm[j]);
    if (red[red.length - 1][0] !== sm[sm.length - 1][0]) red.push(sm[sm.length - 1]);
    return red;
  }

  function niceStep(range) { var s = [10, 20, 25, 50, 100, 200, 250, 500, 1000]; for (var i = 0; i < s.length; i++) if (range / s[i] <= 5) return s[i]; return 1000; }

  function profileBlock(p) {
    var W = 700, H = 230, L = 48, R = 12, T = 12, B = 28;
    var gridBits = [];
    var total = p[p.length - 1][0], lo = Infinity, hi = -Infinity, iLo = 0, iHi = 0;
    p.forEach(function (q, i) { if (q[1] < lo) { lo = q[1]; iLo = i; } if (q[1] > hi) { hi = q[1]; iHi = i; } });
    var step = niceStep(Math.max(hi - lo, 50));
    var yMin = Math.floor((lo - 5) / step) * step, yMax = Math.ceil((hi + 5) / step) * step;
    if (yMax - yMin < step * 2) yMax = yMin + step * 2;
    var x = function (d) { return L + d / total * (W - L - R); }, y = function (e) { return T + (1 - (e - yMin) / (yMax - yMin)) * (H - T - B); };

    var box = h("div");
    box.appendChild(h("h3", null, "Elevation profile <small>(distance in miles)</small>"));
    var svg = ns("svg", { "class": "te-chart", role: "img", "aria-label": "Elevation profile, " + total.toFixed(1) + " miles, from " + fmt(lo) + " to " + fmt(hi) + " feet" });
    var cur, dot;
    function draw() {
      var w = Math.round(box.clientWidth) || 700;
      if (svg.firstChild && w === W) return;
      W = Math.max(280, w); H = W < 520 ? 190 : 230;
      svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.style.height = H + "px";
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      for (var e = yMin; e <= yMax; e += step) {
        svg.appendChild(ns("line", { "class": "te-grid", x1: L, x2: W - R, y1: y(e), y2: y(e) }));
        var tx = ns("text", { x: L - 6, y: y(e) + 4, "text-anchor": "end" }); tx.textContent = fmt(e) + " ft"; svg.appendChild(tx);
      }
      var xs = total > 12 ? 2 : 1;
      for (var m = 0; m <= total; m += xs) {
        var t2 = ns("text", { x: x(m), y: H - 8, "text-anchor": m === 0 ? "start" : "middle" }); t2.textContent = m; svg.appendChild(t2);
      }
      var line = p.map(function (q, i) { return (i ? "L" : "M") + x(q[0]).toFixed(1) + " " + y(q[1]).toFixed(1); }).join("");
      svg.appendChild(ns("path", { "class": "te-area", d: line + "L" + x(total).toFixed(1) + " " + y(yMin) + "L" + x(0) + " " + y(yMin) + "Z" }));
      svg.appendChild(ns("path", { "class": "te-line", d: line }));
      cur = ns("line", { "class": "te-cursor", y1: T, y2: H - B, visibility: "hidden" }); dot = ns("circle", { "class": "te-dot", r: 5, visibility: "hidden" });
      svg.appendChild(cur); svg.appendChild(dot);
    }
    box.appendChild(svg);
    svg.style.width = "100%"; box.draw = draw; window.addEventListener("resize", function () { if (box.isConnected) draw(); });

    var read = h("p", "te-read", "Touch or slide along the graph to see the height at any point.");
    box.appendChild(read);
    box.appendChild(h("p", "te-stats", "<span>Highest <b>" + fmt(hi) + " ft</b> at " + p[iHi][0].toFixed(1) + " mi</span><span>Lowest <b>" + fmt(lo) + " ft</b> at " + p[iLo][0].toFixed(1) + " mi</span>"));

    function at(ev) {
      var r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width * W;
      var d = Math.min(total, Math.max(0, (px - L) / (W - L - R) * total)), i = 0;
      while (i < p.length - 2 && p[i + 1][0] < d) i++;
      var a = p[i], b = p[i + 1], f = b[0] > a[0] ? (d - a[0]) / (b[0] - a[0]) : 0, el = a[1] + (b[1] - a[1]) * f;
      var span = 0.1, j = i; while (j < p.length - 1 && p[j][0] < d + span) j++;
      var k = i; while (k > 0 && p[k][0] > d - span) k--;
      var run = (p[j][0] - p[k][0]) * 5280, grade = run > 0 ? (p[j][1] - p[k][1]) / run * 100 : 0;
      if (box.onMove) box.onMove(a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f);
      cur.setAttribute("x1", x(d)); cur.setAttribute("x2", x(d)); cur.setAttribute("visibility", "visible");
      dot.setAttribute("cx", x(d)); dot.setAttribute("cy", y(el)); dot.setAttribute("visibility", "visible");
      read.innerHTML = "<b>" + d.toFixed(1) + " mi</b> &middot; <b>" + fmt(el) + " ft</b> &middot; " + (Math.abs(grade) < 1 ? "level" : (grade > 0 ? "uphill " : "downhill ") + Math.abs(grade).toFixed(0) + "%");
    }
    svg.addEventListener("pointermove", at); svg.addEventListener("pointerdown", at);
    return box;
  }

  /* ---------- route map (Leaflet is fetched only when the map is about to be seen) ---------- */
  var leafletReady = null;
  function loadLeaflet() {
    if (window.L) return Promise.resolve();
    if (leafletReady) return leafletReady;
    leafletReady = new Promise(function (ok, fail) {
      var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(l);
      var sc = document.createElement("script"); sc.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      sc.onload = ok; sc.onerror = function () { fail(new Error("map library")); }; document.head.appendChild(sc);
    });
    return leafletReady;
  }

  function mapBlock(p) {
    var box = h("div");
    box.appendChild(h("h3", null, "Route"));
    var el = h("div", "te-map te-wait", "Loading map..."); box.appendChild(el);
    var hint = h("p", "te-note", "Slide along the elevation graph below and the marker follows on the map."); box.appendChild(hint);
    var marker = null, map = null, pending = null, started = false;
    box.onMove = function (la, lo) {
      if (!map) { pending = [la, lo]; return; }
      marker.setLatLng([la, lo]);
      if (!map.getBounds().contains([la, lo])) map.panTo([la, lo]);
    };
    function start() {
      if (started) return; started = true;
      loadLeaflet().then(function () {
        el.className = "te-map"; el.textContent = "";
        map = L.map(el, { scrollWheelZoom: false });
        L.tileLayer("https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png", {
          maxZoom: 18, attribution: '&copy; OpenStreetMap contributors | Map style: <a href="https://www.cyclosm.org">CyclOSM</a>'
        }).addTo(map);
        var pts = p.map(function (q) { return [q[2], q[3]]; });
        var line = L.polyline(pts, { color: "#6b4a7a", weight: 4, opacity: .9 }).addTo(map);
        L.circleMarker(pts[0], { radius: 6, color: "#fff", weight: 2, fillColor: "#2e7d32", fillOpacity: 1 }).addTo(map).bindTooltip("Start");
        marker = L.circleMarker(pending || pts[0], { radius: 9, color: "#fff", weight: 3, fillColor: "#e0902a", fillOpacity: 1 }).addTo(map);
        map.fitBounds(line.getBounds(), { padding: [20, 20] });
        if (pending) pending = null;
        window.addEventListener("resize", function () { map.invalidateSize(); });
      }).catch(function () { box.style.display = "none"; });
    }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); start(); } }, { rootMargin: "400px" });
      io.observe(el);
    } else start();
    return box;
  }

  /* ---------- put it on the page ---------- */
  function place(box) {
    var sec = h("section"); sec.id = "terrain-elev";
    sec.appendChild(h("h2", null, "Terrain and elevation"));
    box.forEach(function (b) { if (b) sec.appendChild(b); });
    /* after the Notes, so the photo and notes stay side by side */
    var art = document.querySelector("main > article");
    if (art) art.insertAdjacentElement("afterend", sec);
    else document.querySelector("main").appendChild(sec);
    box.forEach(function (b) { if (b && b.draw) b.draw(); });
  }

  function go() {
    var terrain = (typeof TERRAIN !== "undefined" && TERRAIN[id]) ? surfaceBlock(TERRAIN[id]) : null;
    var profile = null, mapBox = null, done = function () { if (terrain || profile) place([terrain, mapBox, profile]); };
    if (!gpxLink) { done(); return; }
    /* try the page's own GPX link first, then the same name with a dash or dot in the solo-walk number */
    var href = gpxLink.getAttribute("href"), tries = [href];
    var dm = /^(.*walk-\d+)[-.](\d+)\.gpx$/.exec(href);
    if (dm) { tries.push(dm[1] + "." + dm[2] + ".gpx"); tries.push(dm[1] + "-" + dm[2] + ".gpx"); }
    tries = tries.filter(function (u, i) { return tries.indexOf(u) === i; });
    (function next(i) {
      if (i >= tries.length) { done(); return; }
      fetch(tries[i]).then(function (r) { if (!r.ok) throw 0; return r.text(); })
        .then(function (t) { var p = parseGpx(t); if (!p) throw 0; profile = profileBlock(p); mapBox = mapBlock(p); profile.onMove = function (la, lo) { mapBox.onMove(la, lo); }; done(); })
        .catch(function () { next(i + 1); });
    })(0);
  }

  var s = document.createElement("script");
  s.src = dir + "terrain.js"; s.onload = go; s.onerror = go;
  document.head.appendChild(s);
})();
