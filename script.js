(function () {
  "use strict";

  var EMAIL = "sunnyarelli@gmail.com";

  document.getElementById("year").textContent = new Date().getFullYear();

  /* ---------- Mobile menu ---------- */

  var menuBtn = document.getElementById("menu-btn");
  var navLinks = document.getElementById("nav-links");
  function setMenu(open) {
    navLinks.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }
  menuBtn.addEventListener("click", function () { setMenu(!navLinks.classList.contains("open")); });
  navLinks.addEventListener("click", function (e) { if (e.target.tagName === "A") setMenu(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });

  /* ---------- Contact ---------- */

  var copyBtn = document.getElementById("copy");
  copyBtn.addEventListener("click", function () {
    var done = function () {
      copyBtn.textContent = "Copied";
      setTimeout(function () { copyBtn.textContent = "Copy"; }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(EMAIL).then(done, function () { window.prompt("Copy this address:", EMAIL); });
    } else {
      window.prompt("Copy this address:", EMAIL);
    }
  });

  var form = document.getElementById("consult");
  var note = document.getElementById("form-note");
  var sendBtn = document.getElementById("send");
  var ENDPOINT = "https://formsubmit.co/ajax/" + EMAIL;

  function say(text, kind) {
    note.textContent = text;
    note.className = "fine" + (kind ? " " + kind : "");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = form.elements;
    var ok = true;
    [f.name, f.email, f.message].forEach(function (el) {
      var v = el.value.trim();
      var bad = !v || (el === f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
      el.classList.toggle("invalid", bad);
      if (bad && ok) { el.focus(); ok = false; }
    });
    if (!ok) return say("Please add your name, a valid email address and a message.", "err");
    if (f._honey.value) return say("Thank you. Your message has been sent.", "ok");

    var failed = function () {
      sendBtn.disabled = false;
      sendBtn.textContent = "Send message";
      say("Sorry, the message could not be sent. Please email " + EMAIL + " directly.", "err");
    };

    sendBtn.disabled = true;
    sendBtn.textContent = "Sending...";
    say("Sending your message...");

    fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        name: f.name.value.trim(),
        email: f.email.value.trim(),
        company: f.org.value.trim() || "-",
        topic: f.topic.value,
        message: f.message.value.trim(),
        _subject: "QuantComp UK enquiry: " + f.topic.value,
        _template: "table"
      })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (String(d.success) !== "true") return failed();
      form.reset();
      sendBtn.disabled = false;
      sendBtn.textContent = "Send message";
      say("Thank you. Your message has been sent and we'll reply by email.", "ok");
    }).catch(failed);
  });

  /* ---------- Bloch sphere ---------- */

  var canvas = document.getElementById("bloch");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var state = [0, 0, 1];          // Bloch vector, z up = |0>
  var anim = null;                // {from, axis, angle, t0, dur}
  var queue = [];
  var trail = [];
  var yaw = -0.6;
  var TILT = 0.36;
  var size = 520;

  var S2 = Math.SQRT1_2;
  var GATES = {
    X: { axis: [1, 0, 0], angle: Math.PI },
    Z: { axis: [0, 0, 1], angle: Math.PI },
    H: { axis: [S2, 0, S2], angle: Math.PI },
    S: { axis: [0, 0, 1], angle: Math.PI / 2 }
  };

  function rotate(v, k, a) {
    var c = Math.cos(a), s = Math.sin(a);
    var d = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
    var cx = k[1] * v[2] - k[2] * v[1];
    var cy = k[2] * v[0] - k[0] * v[2];
    var cz = k[0] * v[1] - k[1] * v[0];
    return [
      v[0] * c + cx * s + k[0] * d * (1 - c),
      v[1] * c + cy * s + k[1] * d * (1 - c),
      v[2] * c + cz * s + k[2] * d * (1 - c)
    ];
  }

  function normalize(v) {
    var n = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / n, v[1] / n, v[2] / n];
  }

  // Shortest rotation taking unit vector a to unit vector b.
  function rotationBetween(a, b) {
    var dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
    var axis = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    if (Math.hypot(axis[0], axis[1], axis[2]) < 1e-6) {
      axis = Math.abs(a[0]) < 0.9 ? [0, -a[2], a[1]] : [-a[2], 0, a[0]];
    }
    return { axis: normalize(axis), angle: Math.acos(dot) };
  }

  function start(rot, dur) {
    if (rot.angle < 1e-6) return next();
    if (reduced) {
      state = normalize(rotate(state, rot.axis, rot.angle));
      updateReadout();
      return next();
    }
    anim = { from: state.slice(), axis: rot.axis, angle: rot.angle, t0: performance.now(), dur: dur };
  }

  function next() {
    anim = null;
    if (!queue.length) return;
    var g = queue.shift();
    if (g === "R") {
      start(rotationBetween(state, [0, 0, 1]), 450);
    } else if (g === "M") {
      var p0 = (1 + state[2]) / 2;
      var target = Math.random() < p0 ? [0, 0, 1] : [0, 0, -1];
      trail = [];
      start(rotationBetween(state, target), 260);
    } else {
      start(GATES[g], 620);
    }
  }

  function press(g) {
    if (queue.length > 6) return;
    queue.push(g);
    if (!anim) next();
    if (reduced) draw();
  }

  document.querySelectorAll(".gates button").forEach(function (b) {
    b.addEventListener("click", function () { press(b.dataset.gate); });
  });
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target.tagName;
    if (t === "INPUT" || t === "TEXTAREA" || t === "SELECT") return;
    var k = e.key.toUpperCase();
    if (GATES[k]) press(k);
  });

  var p0 = document.getElementById("p0"), p1 = document.getElementById("p1");
  var p0t = document.getElementById("p0t"), p1t = document.getElementById("p1t");
  var lastPct = -1;
  function updateReadout() {
    var pct = Math.round(((1 + state[2]) / 2) * 100);
    if (pct === lastPct) return;
    lastPct = pct;
    p0.style.width = pct + "%";
    p1.style.width = (100 - pct) + "%";
    p0t.textContent = pct + "%";
    p1t.textContent = (100 - pct) + "%";
  }

  function fit() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    size = canvas.clientWidth || 520;
    canvas.width = canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Returns [screenX, screenY, depth]; depth > 0 is toward the viewer.
  function project(v) {
    var c = Math.cos(yaw), s = Math.sin(yaw);
    var x = v[0] * c - v[1] * s;
    var y = v[0] * s + v[1] * c;
    var ct = Math.cos(TILT), st = Math.sin(TILT);
    var R = size * 0.36, o = size / 2;
    return [o + R * x, o - R * (v[2] * ct + y * st), -y * ct + v[2] * st];
  }

  function ring(fn, color) {
    var N = 72, prev = project(fn(0));
    for (var i = 1; i <= N; i++) {
      var cur = project(fn((i / N) * Math.PI * 2));
      var front = (prev[2] + cur[2]) / 2 > 0;
      ctx.strokeStyle = color;
      ctx.globalAlpha = front ? 0.5 : 0.14;
      ctx.beginPath();
      ctx.moveTo(prev[0], prev[1]);
      ctx.lineTo(cur[0], cur[1]);
      ctx.stroke();
      prev = cur;
    }
    ctx.globalAlpha = 1;
  }

  function label(text, v) {
    var p = project([v[0] * 1.2, v[1] * 1.2, v[2] * 1.2]);
    ctx.fillStyle = "#98a6bd";
    ctx.fillText(text, p[0], p[1]);
  }

  function draw() {
    var o = size / 2, R = size * 0.36;
    ctx.clearRect(0, 0, size, size);

    var glow = ctx.createRadialGradient(o - R * 0.3, o - R * 0.4, R * 0.1, o, o, R);
    glow.addColorStop(0, "rgba(155,140,255,0.16)");
    glow.addColorStop(1, "rgba(94,234,212,0.03)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(o, o, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "rgba(152,166,189,0.45)";
    ctx.stroke();

    ctx.lineWidth = 1;
    ring(function (a) { return [Math.cos(a), Math.sin(a), 0]; }, "#98a6bd");
    ring(function (a) { return [Math.cos(a), 0, Math.sin(a)]; }, "#6f7fa0");
    ring(function (a) { return [0, Math.cos(a), Math.sin(a)]; }, "#6f7fa0");

    ctx.strokeStyle = "rgba(152,166,189,0.22)";
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach(function (a) {
      var p = project(a), q = project([-a[0], -a[1], -a[2]]);
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(q[0], q[1]);
      ctx.stroke();
    });

    ctx.font = "500 " + Math.max(12, size * 0.03) + "px ui-monospace, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    label("|0⟩", [0, 0, 1]);
    label("|1⟩", [0, 0, -1]);
    label("|+⟩", [1, 0, 0]);

    for (var i = 1; i < trail.length; i++) {
      var a = project(trail[i - 1]), b = project(trail[i]);
      ctx.strokeStyle = "#9b8cff";
      ctx.globalAlpha = (i / trail.length) * 0.7;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    var tip = project(state);
    ctx.strokeStyle = "#5eead4";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(o, o);
    ctx.lineTo(tip[0], tip[1]);
    ctx.stroke();

    ctx.shadowColor = "#5eead4";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#5eead4";
    ctx.beginPath();
    ctx.arc(tip[0], tip[1], 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = "#e9eef8";
    ctx.beginPath();
    ctx.arc(o, o, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  var visible = true;
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(now - last, 60);
    last = now;
    if (visible) {
      yaw += dt * 0.00018;
      if (anim) {
        var t = Math.min((now - anim.t0) / anim.dur, 1);
        var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        state = rotate(anim.from, anim.axis, anim.angle * e);
        trail.push(state.slice());
        if (trail.length > 70) trail.shift();
        if (t >= 1) { state = normalize(state); next(); }
        updateReadout();
      } else if (trail.length) {
        trail.shift();
      }
      draw();
    }
    requestAnimationFrame(frame);
  }

  fit();
  updateReadout();
  draw();
  window.addEventListener("resize", function () { fit(); draw(); });

  if (!reduced) {
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(canvas);
    }
    requestAnimationFrame(frame);
  }
})();
