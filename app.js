(function () {
  "use strict";
  var LS = "cnc-operator-board-v1";
  var state = { machines: [], mine: null, showAll: false, settings: { employee: "", step: "005", combo: { sep: "enter", wo: true, step: true, emp: true, mach: true } } };
  var P = window.TravelerParser;
  var SHOP_MACHINES = ["5-14","5-15","5-16","5-17","5-18","5-19","5-20","5-21","5-24","5-25","5-29","5-30",
    "5-31","5-32","5-33","5-34","5-35","5-36","5-37","5-38","5-39","5-40","5-41"];
  function shopList(keep) {
    var jobs = {};
    (keep || []).forEach(function (m) { if (m.job) jobs[m.name] = m.job; });
    return SHOP_MACHINES.map(function (n) { return { id: "m-" + n, name: n, job: jobs[n] || null }; });
  }

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function load() {
    try {
      var r = localStorage.getItem(LS);
      if (!r) { state.machines = shopList(); save(); return; }
      var s = JSON.parse(r);
      state.machines = shopList(Array.isArray(s.machines) ? s.machines : []);
      state.mine = Array.isArray(s.mine) ? s.mine : null;
      state.showAll = !!s.showAll;
      state.materials = Array.isArray(s.materials) ? s.materials : [];
      state.settings = Object.assign(state.settings, s.settings || {});
      state.settings.combo = Object.assign({ sep: "enter", wo: true, step: true, emp: true, mach: true }, state.settings.combo || {});
    } catch (e) {}
    state.machines.sort(natural);
  }
  var saveFailed = false;
  function save() {
    try { localStorage.setItem(LS, JSON.stringify(state)); saveFailed = false; }
    catch (e) { saveFailed = true; }
  }
  function natural(a, b) { return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }); }

  /* ---------- machines ---------- */
  function visibleMachines() {
    if (state.showAll) return state.machines;
    var mine = state.mine || [];
    return state.machines.filter(function (m) { return mine.indexOf(m.name) !== -1; });
  }

  function renderMachines() {
    var host = $("machines"); host.textContent = "";
    var list = visibleMachines();
    var n = list.length, running = list.filter(function (m) { return m.job && !m.job.finished; }).length, finished = list.filter(function (m) { return m.job && m.job.finished; }).length;
    $("count").textContent = n ? running + " running · " + finished + " finished · " + (n - running - finished) + " idle" : "";
    if (!n) {
      var box = el("div", "empty");
      box.appendChild(el("h2", null, "Pick your machines"));
      box.appendChild(el("p", null, "Choose the machines you run. They show up here as tiles you can tap when a job arrives."));
      var b1 = el("button", "btn primary", "Pick my machines"); b1.type = "button"; b1.onclick = function () { openPicker(false); };
      box.appendChild(b1); host.appendChild(box);
      return;
    }
    var g = el("div", "grid");
    list.forEach(function (m) {
      var fin = !!(m.job && m.job.finished);
      var scanned = !!(m.job && m.job.scannedIn && !m.job.scannedOut);
      var card = el("div", "card" + (m.job ? " hasjob" : "") + (fin ? " done" : "") + (scanned ? " scanned" : ""));
      var t = el("button", "tile" + (m.job ? (fin ? " done" : " run") : "")); t.type = "button";
      t.appendChild(el("span", "name", m.name));
      if (m.job) {
        t.appendChild(el("span", "st", (fin ? "Finished \u2713" : "Running") + (scanned ? " · Scanned in" : (m.job.scannedOut ? " · Scanned out" : ""))));
        t.appendChild(el("span", "wo", "W/O " + m.job.wo));
        t.appendChild(el("span", "q", "Order " + m.job.orderQty + " · Mfg " + m.job.manfQty));
        if (m.job.loc) t.appendChild(el("span", "q", "Mat: " + m.job.loc));
        if (m.job.material || m.job.heat) t.appendChild(el("span", "q", [m.job.material, m.job.heat ? "Heat " + m.job.heat : ""].filter(Boolean).join(" · ")));
        if (fin && m.job.finalCount) t.appendChild(el("span", "q", "Count " + m.job.finalCount));
        if (fin && m.job.finishedBy) t.appendChild(el("span", "q", "By " + m.job.finishedBy));
      } else {
        t.appendChild(el("span", "st", "Idle"));
        t.appendChild(el("span", "q", "Tap to add a job"));
      }
      t.onclick = function () { openMachine(m.id); };
      card.appendChild(t);
      if (m.job) card.appendChild(finishBox(m, "fin-" + m.id, "fin"));
      g.appendChild(card);
    });
    host.appendChild(g);
  }

  /* ---------- shared board (Firebase) ---------- */
  var SB = window.SharedBoard, firstLive = true;
  function whoAmI() { return state.settings.employee ? "Emp " + state.settings.employee : "Operator"; }
  function pushJob(m) { if (SB) SB.setJob(m.name, m.job).catch(function () {}); }
  function finishBox(m, id, cls) {
    var lab = el("label", cls || "chk"), box = document.createElement("input");
    box.type = "checkbox"; box.id = id; box.checked = !!m.job.finished;
    lab.appendChild(box);
    var txt = "Finished";
    if (m.job.finished && cls !== "fin") {
      var bits = [];
      if (m.job.finishedBy) bits.push(m.job.finishedBy);
      if (m.job.finishedAt) bits.push(new Date(m.job.finishedAt).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }));
      if (bits.length) txt += " (" + bits.join(", ") + ")";
    }
    lab.appendChild(el("span", null, txt));
    box.onchange = function () {
      if (!box.checked) { setFinished(m, false, ""); return; }
      box.checked = false; // stays unticked until a final count is saved
      askCount(m, function (count) { setFinished(m, true, count); });
    };
    return lab;
  }
  // Scanned in / Scanned out ticks. Shared with every phone; a scanned-in machine gets a highlight.
  // Ticking one clears the other, so a machine is either scanned in or scanned out.
  // "Scanned in" / "Scanned out" button under the code. Tapping it marks the machine (shared with
  // every phone; scanned in = highlighted) and goes back to the machine board.
  function scanBox(m, field) {
    var isIn = field === "scannedIn";
    var wrap = el("div", "scanact");
    var btn = el("button", "btn scanbtn " + (isIn ? "in" : "out"));
    btn.type = "button"; btn.id = "sc-" + field;
    btn.appendChild(el("span", "en", isIn ? "Scanned in \u2713" : "Scanned out \u2713"));
    btn.appendChild(el("span", "es", isIn ? "Entrada registrada" : "Salida registrada"));
    wrap.appendChild(btn);
    if (!m.job) { btn.disabled = true; wrap.appendChild(el("p", "note", "Save the job first.")); return wrap; }
    if (m.job[field]) wrap.appendChild(el("p", "note", isIn ? "This machine is already marked scanned in." : "This machine is already marked scanned out."));
    btn.onclick = function () {
      var f = {}; f.scannedIn = isIn; f.scannedOut = !isIn;
      Object.keys(f).forEach(function (k) { m.job[k] = f[k]; });
      save(); closeLayer(); renderAll();
      if (SB) SB.setFields(m.name, f).catch(function () { pushJob(m); });
    };
    return wrap;
  }
  // Asks In or Out before showing the scan code, in English and Spanish.
  function askInOut(m, done) {
    var box = el("div", "scrim prompt"), card = el("div", "sheet");
    card.appendChild(el("h2", null, m.name + (m.job && m.job.wo ? " \u00b7 W/O " + m.job.wo : "")));
    card.appendChild(el("p", "ask", "Are you scanning this job In or Out?"));
    card.appendChild(el("p", "ask es", "\u00bfEst\u00e1 escaneando este trabajo de Entrada o de Salida?"));
    var row = el("div", "iorow");
    function pick(which, en, es) {
      var b = el("button", "btn iobtn " + which); b.type = "button";
      b.appendChild(el("span", "en", en)); b.appendChild(el("span", "es", es));
      b.onclick = function () { box.remove(); done(which); };
      row.appendChild(b);
    }
    pick("in", "IN", "ENTRADA");
    pick("out", "OUT", "SALIDA");
    card.appendChild(row);
    if (m.job && (m.job.scannedIn || m.job.scannedOut)) {
      card.appendChild(el("p", "note", m.job.scannedIn ? "Last tick: Scanned in \u00b7 \u00daltimo: Entrada" : "Last tick: Scanned out \u00b7 \u00daltimo: Salida"));
    }
    var no = el("button", "btn", "Cancel \u00b7 Cancelar"); no.type = "button";
    no.onclick = function () { box.remove(); };
    card.appendChild(no);
    box.addEventListener("click", function (e) { if (e.target === box) box.remove(); });
    box.appendChild(card); document.body.appendChild(box);
  }
  function setFinished(m, on, count) {
    if (!m.job) return;
    m.job.finished = on; m.job.finishedBy = on ? whoAmI() : ""; m.job.finishedAt = on ? new Date().toISOString() : "";
    m.job.finalCount = on ? count : "";
    save(); renderAll(); refreshOpenSheet();
    if (SB) SB.setFinished(m.name, on, m.job.finishedBy, { finalCount: m.job.finalCount }).catch(function () { pushJob(m); });
  }
  // Pop-up that asks for the final count before a job is marked finished.
  function askCount(m, done) {
    var box = el("div", "scrim prompt"), card = el("div", "sheet");
    card.appendChild(el("h2", null, "Final count"));
    card.appendChild(el("p", "note", m.name + (m.job && m.job.wo ? " · W/O " + m.job.wo : "") + ". It is added to the Scan out barcode after the machine number."));
    var f = field("Final count", "fCount", m.job && m.job.finalCount ? m.job.finalCount : "", "numeric");
    var msg = el("p", "note err");
    var row = el("div", "row");
    var ok = el("button", "btn primary", "Save and finish"); ok.type = "button";
    var no = el("button", "btn", "Cancel"); no.type = "button";
    function close() { box.remove(); }
    ok.onclick = function () {
      var v = $("fCount").value.trim();
      if (!/^\d+$/.test(v)) { msg.textContent = "Type the final count as a number."; $("fCount").focus(); return; }
      close(); done(v);
    };
    no.onclick = close;
    box.addEventListener("click", function (e) { if (e.target === box) close(); });
    row.appendChild(ok); row.appendChild(no);
    [f, msg, row].forEach(function (n) { card.appendChild(n); });
    box.appendChild(card); document.body.appendChild(box);
    var inp = $("fCount"); inp.addEventListener("keydown", function (e) { if (e.key === "Enter") ok.onclick(); });
    setTimeout(function () { inp.focus(); }, 50);
  }
  function onRemote(map, fromCache) {
    if (firstLive && !fromCache) {
      firstLive = false;
      // First time online: send up any job this phone had that the shared board does not have yet.
      state.machines.forEach(function (m) { if (m.job && !(m.name in map)) pushJob(m); });
    }
    var changed = false;
    state.machines.forEach(function (m) {
      if (!(m.name in map)) return;
      if (JSON.stringify(m.job || null) !== JSON.stringify(map[m.name] || null)) { m.job = map[m.name]; changed = true; }
    });
    if (changed) { save(); renderAll(); refreshOpenSheet(); }
  }
  var SYNC_TEXT = { connecting: "Connecting…", live: "Shared · live", sending: "Shared · sending…", offline: "Offline · will sync", error: "Not syncing", off: "Not syncing" };
  function onSync(s) {
    var e = $("sync"); if (!e) return;
    e.textContent = SYNC_TEXT[s] || ""; e.className = "sync " + s;
  }
  var openId = null;
  function refreshOpenSheet() {
    // Another phone changed the job that is open here. Only the Finished tick is updated, so
    // barcodes, a photo being read, or typing in progress are left alone.
    if (!openId) return;
    var m = state.machines.filter(function (x) { return x.id === openId; })[0];
    var cur = $("finSheet"); if (!m || !cur) return;
    var lab = cur.parentNode;
    if (m.job) lab.parentNode.replaceChild(finishBox(m, "finSheet", "chk finbig"), lab);
    else lab.parentNode.removeChild(lab);
    if (rebuildBarcodes) rebuildBarcodes();
  }
  var rebuildBarcodes = null;

  /* ---------- sheets ---------- */
  function closeLayer() { $("layer").textContent = ""; openId = null; rebuildBarcodes = null; }
  function openSheet(lock) {
    closeLayer();
    var scrim = el("div", "scrim"), sheet = el("div", "sheet");
    scrim.appendChild(sheet);
    scrim.addEventListener("click", function (e) { if (!lock && e.target === scrim) closeLayer(); });
    $("layer").appendChild(scrim);
    return sheet;
  }
  function field(label, id, val, mode) {
    var f = el("div", "field"), l = el("label", null, label); l.htmlFor = id;
    var i = document.createElement("input"); i.id = id; i.type = "text"; i.value = val == null ? "" : val; i.autocomplete = "off";
    if (mode) i.inputMode = mode;
    var hint = el("span", "hint"); hint.id = id + "-hint";
    f.appendChild(l); f.appendChild(i); f.appendChild(hint);
    i.addEventListener("input", function () { f.classList.remove("check"); hint.textContent = ""; });
    return f;
  }

  /* ---------- reading the traveler on the phone ---------- */
  var workerPromise = null;
  var progressCb = null;
  function getWorker() {
    if (workerPromise) return workerPromise;
    var base = new URL(".", location.href).href;
    workerPromise = Tesseract.createWorker("eng", 1, {
      workerPath: base + "vendor/worker.min.js",
      corePath: base + "vendor/core",
      langPath: base + "vendor/lang",
      gzip: true,
      logger: function (m) { if (progressCb && m.status === "recognizing text") progressCb(m.progress); }
    }).catch(function (e) { workerPromise = null; throw e; });
    return workerPromise;
  }

  function prepare(file, maxSide) {
    return new Promise(function (res, rej) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(1, (maxSide || 2200) / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
        var x = c.getContext("2d");
        x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
        x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        res(c);
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error("load")); };
      img.src = url;
    });
  }

  function isSticker(file, onProgress) {
    return Promise.all([prepare(file, 2200), getWorker()]).then(function (r) {
      progressCb = onProgress;
      return r[1].setParameters({ tessedit_pageseg_mode: "4", tessedit_char_whitelist: "" }).then(function () {
        return r[1].recognize(r[0]);
      });
    }).then(function (out) {
      var t = out.data.text;
      return /HEAT|MTRL|RAW\s*M/i.test(t) && !/ORDER\s*QTY|MAN\w*\s*QTY/i.test(t);
    });
  }

  // Up to three reads with different page layouts. Stops once two reads agree on everything.
  function readTraveler(file, onStatus) { return readPhoto(file, onStatus, P.parseTraveler, ["wo", "orderQty", "manfQty"], "Reading the traveler", 2200, ""); }
  // The sticker's narrow print reads better from a bigger image and with only the characters it uses.
  function readSticker(file, onStatus) {
    return readPhoto(file, onStatus, P.parseSticker, ["wo", "heat", "material"], "Reading the material sticker", 3000,
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:/#-. ");
  }
  function readPhoto(file, onStatus, parse, fields, label, maxSide, whitelist) {
    var reads = [], modes = ["4", "6", "11"];
    return Promise.all([prepare(file, maxSide), getWorker()]).then(function (r) {
      var canvas = r[0], worker = r[1];
      function pass(i) {
        var done = reads.length >= 2 && (function () {
          var c = P.consensusOf(reads, fields); return fields.every(function (f) { return !c.check[f]; });
        })();
        if (i >= modes.length || done) return P.consensusOf(reads, fields);
        onStatus(label + "… pass " + (i + 1), 0);
        progressCb = function (p) { onStatus(label + "… pass " + (i + 1), p); };
        return worker.setParameters({ tessedit_pageseg_mode: modes[i], tessedit_char_whitelist: whitelist }).then(function () {
          return worker.recognize(canvas);
        }).then(function (out) {
          reads.push(parse(out.data.text));
          return pass(i + 1);
        });
      }
      return pass(0);
    });
  }

  /* ---------- machine sheet ---------- */
  function openMachine(id) {
    var m = state.machines.filter(function (x) { return x.id === id; })[0]; if (!m) return;
    var sheet = openSheet(); openId = id;
    var head = el("div", "row"); head.appendChild(el("h2", null, m.name));
    var x = el("button", "btn small", "Close"); x.type = "button"; x.onclick = closeLayer; head.appendChild(x);
    sheet.appendChild(head);
    if (m.job) sheet.appendChild(finishBox(m, "finSheet", "chk finbig"));

    getWorker().catch(function () {}); // warm up the reader while the sheet is open

    var msg = el("p", "note");
    var bar = el("div", "bar"), barFill = el("i"); bar.appendChild(barFill); bar.hidden = true;
    var thumbHost = el("div");
    var cam = document.createElement("input"); cam.type = "file"; cam.accept = "image/*"; cam.setAttribute("capture", "environment"); cam.hidden = true; cam.id = "camIn";
    var gal = document.createElement("input"); gal.type = "file"; gal.accept = "image/*"; gal.hidden = true; gal.id = "galIn";

    var scanRow = el("div", "row");
    var sb = el("button", "btn primary", "Scan traveler"); sb.type = "button"; sb.onclick = function () { cam.click(); };
    var gb = el("button", "btn", "Choose photo"); gb.type = "button"; gb.onclick = function () { gal.click(); };
    sb.textContent = "Scan traveler or sticker";
    scanRow.appendChild(sb); scanRow.appendChild(gb);

    var fWo = field("Work order #", "fWo", m.job ? m.job.wo : "", "numeric");
    var fOq = field("Order qty", "fOq", m.job ? m.job.orderQty : "", "numeric");
    var fMq = field("Manfact qty", "fMq", m.job ? m.job.manfQty : "", "numeric");
    var fLoc = field("Material location", "fLoc", m.job ? m.job.loc : "");
    var fMat = field("Material type", "fMat", m.job ? m.job.material : "");
    var matList = document.createElement("datalist"); matList.id = "matList";
    (state.materials || []).forEach(function (v) { var o = document.createElement("option"); o.value = v; matList.appendChild(o); });
    fMat.appendChild(matList); fMat.querySelector("input").setAttribute("list", "matList");
    var fHeat = field("Heat #", "fHeat", m.job ? m.job.heat : "");
    var fr = el("div", "row"); fr.appendChild(fWo); fr.appendChild(fOq); fr.appendChild(fMq); fr.appendChild(fLoc);
    fr.appendChild(fMat); fr.appendChild(fHeat);

    function busy(on) { bar.hidden = !on; sb.disabled = gb.disabled = on; }
    function markField(f, id, val, chk) {
      $(id).value = val || "";
      f.classList.remove("check"); $(id + "-hint").textContent = "";
      if (!val) { f.classList.add("check"); $(id + "-hint").textContent = "NOT FOUND"; }
      else if (chk) { f.classList.add("check"); $(id + "-hint").textContent = "CHECK"; }
    }
    function handleSticker(file) {
      thumbHost.textContent = "";
      var img = el("img", "thumb"); img.alt = "Material sticker photo"; img.src = URL.createObjectURL(file); thumbHost.appendChild(img);
      msg.className = "note"; msg.textContent = "Reading the material sticker…";
      barFill.style.width = "0%"; busy(true);
      readSticker(file, function (text, p) {
        msg.textContent = text; barFill.style.width = Math.round(p * 100) + "%";
      }).then(function (c) {
        var v = c.values;
        var known = (state.materials || []).slice();
        state.machines.forEach(function (x) { if (x.job && x.job.material) known.push(x.job.material); });
        var snapped = P.snap(v.material, known);
        if (snapped !== v.material) { v.material = snapped; c.check.material = false; }
        // Bar sizes are never written like 8/16, so an even/even size is a misread (often 9 read as 8).
        var frac = (v.material || "").match(/(\d+)\/(\d+)/);
        if (frac && +frac[1] % 2 === 0 && +frac[2] % 2 === 0) c.check.material = true;
        markField(fMat, "fMat", v.material, c.check.material);
        markField(fHeat, "fHeat", v.heat, c.check.heat);
        var cur = $("fWo").value.trim().replace(/^w/i, "");
        var missing = [];
        if (!v.heat) missing.push("heat #");
        if (!v.material) missing.push("material type");
        if (v.wo && !cur) { $("fWo").value = v.wo; fWo.classList.remove("check"); $("fWo-hint").textContent = ""; }
        if (v.wo && cur && v.wo !== cur) {
          msg.className = "note err";
          msg.textContent = "Wrong sticker? It reads W/O " + v.wo + " but this job is W/O " + cur + ". Check it before saving.";
        } else if (missing.length) {
          msg.className = "note err"; msg.textContent = "Could not read the " + missing.join(", ") + ". Type it in, or retake the photo close and flat.";
        } else if (c.check.heat || c.check.material) {
          msg.className = "note warn";
          msg.textContent = "Check the " + [c.check.material ? "material type" : "", c.check.heat ? "heat #" : ""].filter(Boolean).join(" and ") + " against the sticker before saving.";
        } else {
          msg.className = "note"; msg.textContent = (v.wo ? "Sticker W/O " + v.wo + " matches. " : "") + "Check these against the sticker, then tap Save job.";
        }
      }).catch(function () {
        msg.className = "note err";
        msg.textContent = "The reader could not run. Type the heat # and material in.";
      }).then(function () { busy(false); });
    }

    // One button for both: a quick first read decides if the photo is the material sticker
    // (HEAT # / RAW MTRL lines) or the traveler header, then the matching reader runs.
    function handle(file) {
      if (!file) return;
      thumbHost.textContent = "";
      msg.className = "note"; msg.textContent = "Looking at the photo…";
      barFill.style.width = "0%"; busy(true);
      isSticker(file, function (p) { barFill.style.width = Math.round(p * 100) + "%"; }).then(function (yes) {
        busy(false);
        if (yes) handleSticker(file); else handleTraveler(file);
      }, function () { busy(false); handleTraveler(file); });
    }
    function handleTraveler(file) {
      thumbHost.textContent = "";
      var url = URL.createObjectURL(file);
      var img = el("img", "thumb"); img.alt = "Traveler photo"; img.src = url; thumbHost.appendChild(img);
      msg.className = "note"; msg.textContent = "Reading the traveler…";
      barFill.style.width = "0%"; busy(true);
      readTraveler(file, function (text, p) {
        msg.textContent = text; barFill.style.width = Math.round(p * 100) + "%";
      }).then(function (c) {
        var map = { wo: fWo, orderQty: fOq, manfQty: fMq };
        var vals = { wo: "fWo", orderQty: "fOq", manfQty: "fMq" };
        var missing = [], doubt = [];
        Object.keys(map).forEach(function (k) {
          $(vals[k]).value = c.values[k] || "";
          map[k].classList.remove("check"); $(vals[k] + "-hint").textContent = "";
          if (!c.values[k]) { missing.push(k); map[k].classList.add("check"); $(vals[k] + "-hint").textContent = "NOT FOUND"; }
          else if (c.check[k]) { doubt.push(k); map[k].classList.add("check"); $(vals[k] + "-hint").textContent = "CHECK"; }
        });
        var names = { wo: "work order", orderQty: "order qty", manfQty: "manfact qty" };
        if (missing.length) { msg.className = "note err"; msg.textContent = "Could not read the " + missing.map(function (k) { return names[k]; }).join(", ") + ". Type it in, or retake the photo flat and close."; }
        else if (doubt.length) { msg.className = "note warn"; msg.textContent = "Check the " + doubt.map(function (k) { return names[k]; }).join(", ") + " against the traveler before saving."; }
        else { msg.className = "note"; msg.textContent = "Check these against the traveler, then tap Save job."; }
      }).catch(function () {
        msg.className = "note err";
        msg.textContent = "The reader could not run. Type the numbers in. If it keeps failing, close the app and open it again with a connection once.";
      }).then(function () {
        busy(false);
      });
    }
    cam.onchange = function () { handle(cam.files[0]); cam.value = ""; };
    gal.onchange = function () { handle(gal.files[0]); gal.value = ""; };

    var act = el("div", "row");
    var sv = el("button", "btn primary", "Save job"); sv.type = "button";
    sv.onclick = function () {
      var wo = $("fWo").value.trim(), oq = $("fOq").value.trim(), mq = $("fMq").value.trim();
      if (!wo) { msg.className = "note err"; msg.textContent = "Enter the work order number first."; return; }
      var same = !!(m.job && m.job.wo === wo);
      m.job = { wo: wo, orderQty: oq, manfQty: mq, loc: $("fLoc").value.trim(), at: (same && m.job.at) ? m.job.at : new Date().toISOString(),
        finished: same ? !!m.job.finished : false, finishedBy: same ? (m.job.finishedBy || "") : "", finishedAt: same ? (m.job.finishedAt || "") : "",
        finalCount: same ? (m.job.finalCount || "") : "", scannedIn: same ? !!m.job.scannedIn : false, scannedOut: same ? !!m.job.scannedOut : false,
        cycleTime: same ? (m.job.cycleTime || "") : "",
        material: $("fMat").value.trim(), heat: $("fHeat").value.trim() };
      if (m.job.material) {
        state.materials = [m.job.material].concat((state.materials || []).filter(function (v) { return v !== m.job.material; })).slice(0, 40);
      }
      save(); pushJob(m); renderAll(); closeLayer();
    };
    act.appendChild(sv);
    var bcHost = el("div"); bcHost.style.display = "grid"; bcHost.style.gap = "12px";
    var cLab = el("label", "chk"), cBox = document.createElement("input");
    cBox.type = "checkbox"; cBox.id = "cCheck"; cBox.checked = !!state.settings.combo.c;
    cLab.appendChild(cBox); cLab.appendChild(document.createTextNode(" Add C after operation code"));
    cLab.style.display = "none";
    var mode = null;
    var modes = { io: "Scan in/out \u00b7 Entrada/Salida", all: "All barcodes" };
    var bcRow = el("div", "row bcbtns"), bcBtns = {};
    function buildBarcodes() {
      var s = state.settings, useC = cBox.checked, wo = $("fWo").value;
      var woNum = wo.trim().replace(/^w/i, "");
      bcHost.textContent = "";
      cLab.style.display = mode === "all" ? "" : "none";
      Object.keys(bcBtns).forEach(function (k) {
        var on = k === mode || (k === "io" && (mode === "in" || mode === "out"));
        bcBtns[k].className = "btn" + (on ? " primary" : "");
        bcBtns[k].setAttribute("aria-pressed", on);
      });
      if (!mode) return;
      if (mode === "in" || mode === "out") {
        var head = el("div", "iohead " + mode);
        head.appendChild(el("span", "big", mode === "in" ? "SCAN IN \u00b7 ENTRADA" : "SCAN OUT \u00b7 SALIDA"));
        var sw = el("button", "btn small", mode === "in" ? "Switch to OUT \u00b7 Salida" : "Switch to IN \u00b7 Entrada"); sw.type = "button";
        sw.onclick = function () { mode = mode === "in" ? "out" : "in"; buildBarcodes(); };
        head.appendChild(sw); bcHost.appendChild(head);
        if (mode === "in") { bcHost.appendChild(makeIn(m, wo)); bcHost.appendChild(scanBox(m, "scannedIn")); }
        else { bcHost.appendChild(makeOut(m, wo)); bcHost.appendChild(scanBox(m, "scannedOut")); }
        return;
      }
      bcHost.appendChild(makeIn(m, wo, true)); bcHost.appendChild(scanBox(m, "scannedIn"));
      bcHost.appendChild(makeOut(m, wo, true)); bcHost.appendChild(scanBox(m, "scannedOut"));
      bcHost.appendChild(makeCombo(m, wo, useC));
      bcHost.appendChild(makeBc("Work order", woNum ? "W" + woNum : ""));
      bcHost.appendChild(makeBc("Operation code", s.step));
      if (useC) bcHost.appendChild(makeBc("C", "C"));
      bcHost.appendChild(makeBc("Employee number", s.employee));
      bcHost.appendChild(makeBc("Machine number", m.name));
    }
    cBox.onchange = function () {
      state.settings.combo.c = cBox.checked; save();
      if (mode) buildBarcodes();
    };
    rebuildBarcodes = function () { if (mode) buildBarcodes(); };
    Object.keys(modes).forEach(function (k) {
      var b = el("button", "btn", modes[k]); b.type = "button"; b.setAttribute("aria-pressed", "false");
      b.onclick = function () {
        if (k === "io") {
          if (mode === "in" || mode === "out") { mode = null; buildBarcodes(); return; }
          askInOut(m, function (which) { mode = which; buildBarcodes(); });
          return;
        }
        mode = mode === k ? null : k; buildBarcodes();
      };
      bcBtns[k] = b; bcRow.appendChild(b);
    });
    if (m.job) {
      var clr = el("button", "btn danger", "Clear job"); clr.type = "button";
      clr.onclick = function () { m.job = null; save(); pushJob(m); renderAll(); closeLayer(); };
      act.appendChild(clr);
    }
    [scanRow, thumbHost, bar, msg, fr, act, bcRow, cLab, bcHost, cam, gal].forEach(function (n) { sheet.appendChild(n); });
    if (m.job && m.job.at) {
      var d = new Date(m.job.at);
      sheet.appendChild(el("p", "note", "Started " + d.toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })));
    }
  }

  /* ---------- pick my machines + backup ---------- */
  function openPicker(first) {
    var sheet = openSheet(first);
    var head = el("div", "row"); head.appendChild(el("h2", null, first ? "Pick your machines" : "My machines"));
    var done = el("button", "btn small primary", "Done"); done.type = "button";
    function count() { return state.mine ? state.mine.length : 0; }
    function refresh() { done.disabled = first && count() === 0 && !state.showAll; }
    done.onclick = function () {
      if (done.disabled) return;
      if (state.mine === null) state.mine = [];
      save(); renderAll(); closeLayer();
    };
    head.appendChild(done); sheet.appendChild(head);
    sheet.appendChild(el("p", "note", "Tick the machines you run. The others are hidden on this phone only. Nobody else's screen changes."));
    var list = el("div", "picklist");
    state.machines.forEach(function (m) {
      var lab = el("label", "chk"), box = document.createElement("input");
      box.type = "checkbox"; box.id = "pk-" + m.name;
      box.checked = !!state.mine && state.mine.indexOf(m.name) !== -1;
      box.onchange = function () {
        if (!state.mine) state.mine = [];
        var i = state.mine.indexOf(m.name);
        if (box.checked && i === -1) state.mine.push(m.name);
        if (!box.checked && i !== -1) state.mine.splice(i, 1);
        save(); renderAll(); refresh();
      };
      lab.appendChild(box); lab.appendChild(document.createTextNode(" " + m.name)); list.appendChild(lab);
    });
    sheet.appendChild(list);
    var allLab = el("label", "chk"), allBox = document.createElement("input");
    allBox.type = "checkbox"; allBox.id = "showAll"; allBox.checked = state.showAll;
    allBox.onchange = function () { state.showAll = allBox.checked; save(); renderAll(); refresh(); };
    allLab.appendChild(allBox); allLab.appendChild(document.createTextNode(" Show all machines on my screen"));
    sheet.appendChild(allLab);
    refresh();

    sheet.appendChild(el("hr", "sep"));
    sheet.appendChild(el("p", "note", "Jobs and the Finished ticks are shared with every phone. Your settings and machine list stay on this phone: make a backup file before you clear browser data or change phones."));
    var br = el("div", "row");
    var ex = el("button", "btn", "Back up"); ex.type = "button";
    ex.onclick = function () {
      var blob = new Blob([JSON.stringify(state)], { type: "application/json" });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "cnc-operator-board-backup.json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    };
    var im = el("button", "btn", "Restore"); im.type = "button";
    var fi = document.createElement("input"); fi.type = "file"; fi.accept = "application/json,.json"; fi.hidden = true;
    im.onclick = function () { fi.click(); };
    var rmsg = el("p", "note");
    fi.onchange = function () {
      var file = fi.files[0]; if (!file) return;
      file.text().then(function (t) {
        var s = JSON.parse(t);
        if (!s || !Array.isArray(s.machines)) throw new Error("bad");
        state.machines = shopList(s.machines.filter(function (m) { return m && m.name; }));
        state.mine = Array.isArray(s.mine) ? s.mine : state.mine;
        state.showAll = !!s.showAll;
      state.materials = Array.isArray(s.materials) ? s.materials : [];
        state.settings = Object.assign({ employee: "", step: "005", combo: { sep: "enter", wo: true, step: true, emp: true, mach: true } }, s.settings || {});
        save(); renderAll(); openPicker(false);
      }).catch(function () { rmsg.className = "note err"; rmsg.textContent = "That file is not a backup from this app."; });
    };
    br.appendChild(ex); br.appendChild(im); sheet.appendChild(br); sheet.appendChild(rmsg); sheet.appendChild(fi);
  }

  /* ---------- scan-all barcode ---------- */
  function comboParts(m, woRaw, useC) {
    var s = state.settings, c = s.combo, parts = [], missing = [];
    var woNum = String(woRaw || "").trim().replace(/^w/i, "");
    function add(on, label, v) { if (!on) return; if (v) parts.push(v); else missing.push(label); }
    add(c.wo, "work order", woNum ? "W" + woNum : "");
    add(c.step, "operation code", s.step);
    if (useC) parts.push("C");
    add(c.emp, "employee number", s.employee);
    add(c.mach, "machine number", m.name);
    return { parts: parts, missing: missing };
  }
  function seqCard(label, parts, missing, crlf, caption) {
    var c = state.settings.combo;
    var d = el("div", "bc"); d.appendChild(el("span", "lbl", label));
    if (!parts.length || missing.length) {
      d.appendChild(el("p", "note", missing.length ? "Not ready. Missing: " + missing.join(", ") + "." : "Choose what goes in it on the Barcodes tab."));
      return d;
    }
    var sepChar = crlf ? "\r\n" : (c.sep === "tab" ? "\t" : "\r");
    var value = parts.join(sepChar);
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); d.appendChild(svg);
    try { JsBarcode(svg, value, { format: "CODE128", width: 2, height: 120, displayValue: false, margin: 10, background: "#ffffff", lineColor: "#000000" }); }
    catch (e) { d.removeChild(svg); d.appendChild(el("p", "note", "This combination cannot be made into a barcode.")); return d; }
    if (caption) d.appendChild(el("span", "cap", caption));
    else d.appendChild(el("span", "cap", parts.map(function (p) { return p === "" ? "(Enter)" : p; }).join(c.sep === "tab" ? "  \u21E5  " : "  \u21B5  ")));
    d.appendChild(el("span", "tapnote", "Tap to enlarge"));
    d.style.cursor = "pointer";
    d.onclick = function () { enlarge(value); };
    return d;
  }
  function makeCombo(m, woRaw, useC) {
    var r = comboParts(m, woRaw, useC);
    return seqCard("Scan all (one barcode)", r.parts, r.missing);
  }
  // Scan in / out codes, tested on the shop system with the Eyoyo scanner (Dec 2026).
  // Every Enter is CR+LF; CR alone was dropped. The system needs a pause before some prompts,
  // and one barcode cannot hold a pause, so each pause starts a new scan.
  // Scan in:  1) details, Enter, Y, Enter   2) E, Enter
  // Scan out: 1) details, Enter             2) Y, Enter   3) E, Enter
  function jobParts(m, woRaw) {
    var s = state.settings, parts = [], missing = [];
    var woNum = String(woRaw || "").trim().replace(/^w/i, "");
    if (woNum) parts.push("W" + woNum); else missing.push("work order");
    if (s.step) parts.push(s.step); else missing.push("operation code");
    if (s.employee) parts.push(s.employee); else missing.push("employee number");
    parts.push(m.name);
    return { parts: parts, missing: missing };
  }
  var ENT = "  \u21B5  ";
  // Tested on the shop system Dec 16 2026: spaces + Enter give the system the pause it needs,
  // so scan in and scan out each fit in one code. In: 2 spaces before E. Out: 1 space before Y and before E.
  // withSteps also adds the older step-by-step codes as a backup.
  function makeIn(m, woRaw, withSteps) {
    var j = jobParts(m, woRaw), det = j.parts.join(ENT);
    var frag = document.createDocumentFragment();
    frag.appendChild(seqCard("Scan IN (one scan)", j.parts.concat(["", "Y", "  ", "E", ""]), j.missing, true,
      det + ENT + "(Enter)" + ENT + "Y" + ENT + "(2 spaces)" + ENT + "E" + ENT));
    if (withSteps) {
      frag.appendChild(seqCard("Backup scan IN: 1 of 2, job details then Y", j.parts.concat(["", "Y", ""]), j.missing, true, det + ENT + "(Enter)" + ENT + "Y" + ENT));
      frag.appendChild(seqCard("Backup scan IN: 2 of 2, E (after it accepts the Y)", ["E", ""], [], true, "E" + ENT));
    }
    return frag;
  }
  function makeOut(m, woRaw, withSteps) {
    var j = jobParts(m, woRaw);
    // Final count (asked for when the job is ticked Finished) goes right after the machine number.
    if (m.job && m.job.finished && m.job.finalCount) j.parts.push(String(m.job.finalCount));
    var det = j.parts.join(ENT);
    var frag = document.createDocumentFragment();
    frag.appendChild(seqCard("Scan OUT (one scan)", j.parts.concat(["", " ", "Y", " ", "E", ""]), j.missing, true,
      det + ENT + "(Enter)" + ENT + "(space)" + ENT + "Y" + ENT + "(space)" + ENT + "E" + ENT));
    if (withSteps) {
      frag.appendChild(seqCard("Backup scan OUT: 1 of 3, job details", j.parts.concat(["", ""]), j.missing, true, det + ENT + "(Enter)" + ENT));
      frag.appendChild(seqCard("Backup scan OUT: 2 of 3, Y (after the prompt appears)", ["Y", ""], [], true, "Y" + ENT));
      frag.appendChild(seqCard("Backup scan OUT: 3 of 3, E (after it accepts the Y)", ["E", ""], [], true, "E" + ENT));
    }
    return frag;
  }
  function enlarge(value) {
    var box = el("div", "full");
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); box.appendChild(svg);
    JsBarcode(svg, value, { format: "CODE128", width: 2, height: 160, displayValue: false, margin: 14, background: "#ffffff", lineColor: "#000000" });
    var hint = el("div", "x");
    function fit() {
      svg.style.width = Math.round(Math.min(window.innerWidth, window.innerHeight - 60) * 0.92) + "px"; svg.style.height = "auto";
      hint.textContent = "Tap to close";
    }
    fit(); window.addEventListener("resize", fit);
    box.appendChild(hint);
    box.onclick = function () { window.removeEventListener("resize", fit); box.remove(); };
    document.body.appendChild(box);
  }

  /* ---------- barcodes ---------- */
  var BC = { format: "CODE128", width: 3, height: 110, fontSize: 26, font: "IBM Plex Mono", margin: 10, background: "#ffffff", lineColor: "#000000" };
  function makeBc(label, val, hide) {
    var d = el("div", "bc"); d.appendChild(el("span", "lbl", label));
    if (!val) { d.appendChild(el("p", "note", "Not set yet. Add it on the Barcodes tab.")); return d; }
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); d.appendChild(s);
    try { JsBarcode(s, val, Object.assign({ displayValue: !hide }, BC)); }
    catch (e) { d.removeChild(s); d.appendChild(el("p", "note", "This value cannot be made into a barcode.")); }
    return d;
  }
  function drawBarcode(svgId, val, hide) {
    var s = $(svgId); s.textContent = "";
    if (!val) return;
    try { JsBarcode(s, val, Object.assign({ displayValue: !hide }, BC)); } catch (e) {}
  }
  function renderBarcodes() {
    var s = state.settings;
    syncCombo();
    drawBarcode("bcStep", s.step); drawBarcode("bcEmp", s.employee);
    $("bcMsg").textContent = saveFailed ? "This browser would not save your changes. Turn off private browsing, or install the app to your home screen."
      : (!s.employee && !s.step ? "Type your employee number and operation code below to make your barcodes." : "");
    [["inEmp", "employee"], ["inStep", "step"]].forEach(function (p) {
      if ($(p[0]) !== document.activeElement) $(p[0]).value = s[p[1]] || "";
    });
  }
  function onSettingsInput() {
    var s = state.settings;
    s.employee = $("inEmp").value.trim(); s.step = $("inStep").value.trim();
    drawBarcode("bcStep", s.step); drawBarcode("bcEmp", s.employee);
    save(); $("bcMsg").textContent = saveFailed ? "This browser would not save your changes." : "";
  }

  /* ---------- tabs and boot ---------- */
  function tab(which) {
    var m = which === "m";
    $("viewMachines").hidden = !m; $("viewBarcodes").hidden = m;
    $("tabM").setAttribute("aria-selected", m); $("tabB").setAttribute("aria-selected", !m);
    $("editBtn").hidden = !m;
    if (!m) renderBarcodes();
  }
  function renderAll() { renderMachines(); if (!$("viewBarcodes").hidden) renderBarcodes(); }

  $("tabM").onclick = function () { tab("m"); }; $("tabB").onclick = function () { tab("b"); };
  $("editBtn").onclick = function () { openPicker(false); };
  ["inEmp", "inStep"].forEach(function (id) { $(id).oninput = onSettingsInput; });
  var CB = { cbWo: "wo", cbStep: "step", cbEmp: "emp", cbMach: "mach" };
  function syncCombo() {
    var c = state.settings.combo;
    Object.keys(CB).forEach(function (id) { $(id).checked = !!c[CB[id]]; });
    $("sepEnter").checked = c.sep !== "tab"; $("sepTab").checked = c.sep === "tab";
  }
  Object.keys(CB).forEach(function (id) { $(id).onchange = function () { state.settings.combo[CB[id]] = $(id).checked; save(); }; });
  $("sepEnter").onchange = $("sepTab").onchange = function () { state.settings.combo.sep = $("sepTab").checked ? "tab" : "enter"; save(); };

  load();
  renderAll();
  if (SB) SB.start(onRemote, onSync); else onSync("off");
  if (state.mine === null && !state.showAll) openPicker(true);

  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
  if ("serviceWorker" in navigator) {
    // When a new version is published, load it right away instead of on the next open.
    var hadCtl = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (hadCtl && !reloaded) { reloaded = true; location.reload(); }
    });
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function (reg) {
        document.addEventListener("visibilitychange", function () { if (!document.hidden) reg.update().catch(function () {}); });
      }).catch(function () {});
    });
  }
})();
