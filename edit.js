/* Private notes editor for Walking Diary walk pages.
 *
 * Visitors see nothing: the Edit button only appears in a browser that holds
 * your GitHub token. Without that token nobody can save a change, so the
 * site stays read-only for everyone else.
 *
 * Set up once per browser:   open any walk page and add  #edit-setup  to the address.
 * Switch off in a browser:   add  #edit-off  to the address.
 */
(function () {
  var OWNER = "wswalks", REPO = "walking-diary", BRANCH = "";   // BRANCH "" = the repo's default branch
  var KEY = "wd_edit_token";
  var API = "https://api.github.com/repos/" + OWNER + "/" + REPO + "/contents/";

  function get() { try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; } }
  function put(v) { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); return true; } catch (e) { return false; } }
  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    for (var k in (attrs || {})) n.setAttribute(k, attrs[k]);
    if (text) n.textContent = text;
    return n;
  }
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  /* **bold** in the editor  <->  <strong>bold</strong> on the page */
  function mark(s) { return esc(s).replace(/\*\*([^*\n]+?)\*\*/g, "<strong>$1</strong>").replace(/`([^`\n]+?)`/g, "<code>$1</code>"); }
  function unmark(p) {
    var out = "";
    [].forEach.call(p.childNodes, function (n) {
      if (n.nodeType === 1 && /^(STRONG|B)$/.test(n.nodeName)) out += "**" + n.textContent + "**";
      else if (n.nodeType === 1 && n.nodeName === "CODE") out += "`" + n.textContent + "`";
      else out += n.textContent;
    });
    return out.trim();
  }
  function toB64(str) { var b = new TextEncoder().encode(str), s = ""; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  function fromB64(b64) { var s = atob(b64.replace(/\s/g, "")), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return new TextDecoder().decode(b); }
  function headers(token) { return { "Authorization": "Bearer " + token, "Accept": "application/vnd.github+json" }; }

  var css = el("style");
  css.textContent =
    ".wd-edit-btn,.wd-btn{font:600 .85rem var(--sans,system-ui,sans-serif);padding:.4rem .9rem;border-radius:3px;border:1px solid var(--heather,#6b4a7a);background:var(--heather,#6b4a7a);color:var(--surface,#fff);cursor:pointer}" +
    ".wd-btn.secondary,.wd-edit-btn{background:transparent;color:var(--heather,#6b4a7a)}" +
    ".wd-edit-btn{margin-left:.75rem;vertical-align:middle}" +
    ".wd-area{width:100%;min-height:12rem;padding:.7rem;font:1rem/1.6 var(--sans,system-ui,sans-serif);color:var(--ink,#222);background:var(--bg,#fff);border:1px solid var(--line,#ccc);border-radius:3px;resize:vertical;box-sizing:border-box}" +
    ".wd-bold{font:700 1rem Georgia,serif;min-width:2.6rem;padding:.35rem .7rem}" +
    ".wd-code{font:600 .85rem ui-monospace,Menlo,monospace;padding:.35rem .7rem}" +
    ".wd-row{display:flex;gap:.6rem;flex-wrap:wrap;margin:.6rem 0;align-items:center}" +
    ".wd-msg{font:.9rem var(--sans,system-ui,sans-serif);color:var(--muted,#555)}" +
    ".wd-msg.err{color:#b3261e}" +
    ".wd-panel{max-width:40rem;margin:1rem auto;padding:1rem 1.25rem;border:1px solid var(--line,#ccc);background:var(--surface,#fff);border-radius:3px;font-family:var(--sans,system-ui,sans-serif)}" +
    ".wd-panel input{width:100%;padding:.6rem;font:1rem monospace;box-sizing:border-box;margin:.5rem 0}";
  document.head.appendChild(css);

  /* ---- one-off setup / switch off, driven by the address hash ---- */
  /* Terrain and elevation section: loaded from walk-extras.js, next to this file. */
  (function () {
    var me = document.currentScript && document.currentScript.src;
    if (!me || !document.querySelector(".walk-head") || document.getElementById("terrain-elev")) return;
    var s = document.createElement("script");
    s.src = me.replace(/[^\/]*(\?.*)?$/, "") + "walk-extras.js";
    document.head.appendChild(s);
  })();

  /* Walk pages were built before the Planned page existed: add its menu link here, once. */
  (function () {
    var nav = document.querySelector(".site-nav .wrap");
    if (!nav || nav.querySelector('a[href$="planned.html"]')) return;
    var photos = nav.querySelector('a[href$="photos.html"]');
    var a = document.createElement("a");
    a.href = photos ? photos.getAttribute("href").replace("photos.html", "planned.html") : "../planned.html"; a.textContent = "Planned";
    if (photos && photos.nextSibling) nav.insertBefore(a, photos.nextSibling); else nav.appendChild(a);
  })();

  function hashActions() {
    if (location.hash === "#edit-off") {
      put("");
      alert("Editing is switched off in this browser.");
      history.replaceState(null, "", location.pathname + location.search);
      return;
    }
    if (location.hash === "#edit-setup") {
      var panel = el("div", { "class": "wd-panel" });
      panel.appendChild(el("h2", {}, "Switch on editing in this browser"));
      panel.appendChild(el("p", { "class": "wd-msg" }, "Paste your GitHub token (fine-grained, this repository only, Contents: read and write). It is kept only in this browser."));
      var inp = el("input", { type: "password", autocomplete: "off", placeholder: "github_pat_..." });
      var msg = el("p", { "class": "wd-msg" });
      var go = el("button", { "class": "wd-btn", type: "button" }, "Check and save");
      go.onclick = function () {
        var t = inp.value.trim();
        if (!t) { msg.textContent = "Paste the token first."; return; }
        msg.className = "wd-msg"; msg.textContent = "Checking...";
        fetch("https://api.github.com/repos/" + OWNER + "/" + REPO, { headers: headers(t) }).then(function (r) {
          if (!r.ok) throw new Error("GitHub said " + r.status + ". Check the token and its repository access.");
          return r.json();
        }).then(function (j) {
          if (j.permissions && !j.permissions.push) throw new Error("That token can read the repository but not write to it.");
          if (!put(t)) throw new Error("This browser would not store the token (private browsing?).");
          location.hash = ""; location.reload();
        }).catch(function (e) { msg.className = "wd-msg err"; msg.textContent = e.message; });
      };
      panel.appendChild(inp); panel.appendChild(go); panel.appendChild(msg);
      var main = document.querySelector("main") || document.body;
      main.insertBefore(panel, main.firstChild);
    }
  }
  hashActions();
  window.addEventListener("hashchange", hashActions);

  /* ---- the editor itself: walk pages only, and only with a token ---- */
  var token = get();
  if (!token) return;
  var art = document.querySelector("article");
  var h2 = art && art.querySelector("h2");
  if (!art || !h2) return;
  var rel = location.pathname.replace(/^\//, "");          // e.g. walks/walk-001.html
  if (!/^walks\/walk-[\d-]+\.html$/.test(rel)) return;

  var btn = el("button", { "class": "wd-edit-btn", type: "button" }, "Edit notes");
  h2.appendChild(btn);

  btn.onclick = function () {
    var paras = [].map.call(art.querySelectorAll("p:not(.wd-msg)"), function (p) { return unmark(p); });
    var holder = el("div");
    var ta = el("textarea", { "class": "wd-area", "aria-label": "Notes" });
    ta.value = paras.join("\n\n");
    var bar = el("div", { "class": "wd-row" });
    var boldBtn = el("button", { "class": "wd-btn secondary wd-bold", type: "button", "aria-label": "Make the selected words bold", title: "Bold (select words first)" }, "B");
    bar.appendChild(boldBtn);
    bar.appendChild(el("span", { "class": "wd-msg" }, "Select some words, then tap B or Code."));
    var codeBtn = el("button", { "class": "wd-btn secondary wd-code", type: "button", "aria-label": "Show the selected words as code", title: "Code style (select words first)" }, "Code");
    bar.insertBefore(codeBtn, bar.children[1]);
    boldBtn.addEventListener("mousedown", function (e) { e.preventDefault(); });
    codeBtn.addEventListener("mousedown", function (e) { e.preventDefault(); });
    function wrap(m) {
      var L = m.length, s = ta.selectionStart, e = ta.selectionEnd, v = ta.value;
      if (s === e) { ta.value = v.slice(0, s) + m + m + v.slice(e); ta.focus(); ta.setSelectionRange(s + L, s + L); return; }
      var sel = v.slice(s, e);
      if (v.slice(s - L, s) === m && v.slice(e, e + L) === m) { ta.value = v.slice(0, s - L) + sel + v.slice(e + L); ta.focus(); ta.setSelectionRange(s - L, e - L); return; }
      ta.value = v.slice(0, s) + m + sel + m + v.slice(e);
      ta.focus(); ta.setSelectionRange(s + L, e + L);
    }
    codeBtn.onclick = function () { wrap("`"); };
    function makeBold() {
      var s = ta.selectionStart, e = ta.selectionEnd, v = ta.value;
      if (s === e) {                                   /* nothing selected: drop in an empty pair */
        ta.value = v.slice(0, s) + "****" + v.slice(e);
        ta.focus(); ta.setSelectionRange(s + 2, s + 2); return;
      }
      var sel = v.slice(s, e);
      if (v.slice(s - 2, s) === "**" && v.slice(e, e + 2) === "**") {          /* already bold: undo it */
        ta.value = v.slice(0, s - 2) + sel + v.slice(e + 2);
        ta.focus(); ta.setSelectionRange(s - 2, e - 2); return;
      }
      ta.value = v.slice(0, s) + "**" + sel + "**" + v.slice(e);
      ta.focus(); ta.setSelectionRange(s + 2, e + 2);
    }
    boldBtn.onclick = makeBold;
    ta.addEventListener("keydown", function (e) { if ((e.metaKey || e.ctrlKey) && (e.key === "b" || e.key === "B")) { e.preventDefault(); makeBold(); } });
    var row = el("div", { "class": "wd-row" });
    var save = el("button", { "class": "wd-btn", type: "button" }, "Save");
    var cancel = el("button", { "class": "wd-btn secondary", type: "button" }, "Cancel");
    var msg = el("span", { "class": "wd-msg" }, "Leave a blank line between paragraphs.");
    row.appendChild(save); row.appendChild(cancel); row.appendChild(msg);
    holder.appendChild(bar); holder.appendChild(ta); holder.appendChild(row);
    var hidden = [].slice.call(art.querySelectorAll("p:not(.wd-msg)"));
    hidden.forEach(function (p) { p.style.display = "none"; });
    btn.style.display = "none";
    art.appendChild(holder);
    ta.focus();

    function close() { holder.remove(); hidden.forEach(function (p) { p.style.display = ""; }); btn.style.display = ""; }
    cancel.onclick = close;

    save.onclick = function () {
      var newParas = ta.value.split(/\n\s*\n/).map(function (s) { return s.replace(/\s*\n\s*/g, " ").trim(); }).filter(Boolean);
      if (!newParas.length) { msg.className = "wd-msg err"; msg.textContent = "The notes cannot be empty."; return; }
      save.disabled = cancel.disabled = true;
      msg.className = "wd-msg"; msg.textContent = "Saving...";
      var url = API + rel + (BRANCH ? "?ref=" + encodeURIComponent(BRANCH) : "");
      fetch(url, { headers: headers(token), cache: "no-store" }).then(function (r) {
        if (r.status === 401) throw new Error("GitHub rejected the token. Use #edit-setup to enter a new one.");
        if (!r.ok) throw new Error("Could not read the page from GitHub (" + r.status + ").");
        return r.json();
      }).then(function (file) {
        var html = fromB64(file.content);
        var block = '  <article>\n    <h2>Notes</h2>\n' + newParas.map(function (p) { return "    <p>" + mark(p) + "</p>"; }).join("\n") + "\n  </article>";
        var out;
        if (/<article>[\s\S]*?<\/article>/.test(html)) out = html.replace(/<article>[\s\S]*?<\/article>/, function () { return block.trim(); });
        else out = html.replace(/<\/main>/, function () { return block + "\n\n</main>"; });
        if (out === html) throw new Error("No change to save.");
        var body = { message: "Edit notes: " + rel.replace("walks/", ""), content: toB64(out), sha: file.sha };
        if (BRANCH) body.branch = BRANCH;
        return fetch(API + rel, { method: "PUT", headers: Object.assign({ "Content-Type": "application/json" }, headers(token)), body: JSON.stringify(body) });
      }).then(function (r) {
        if (r.status === 409 || r.status === 422) throw new Error("The page changed on GitHub meanwhile. Reload and try again.");
        if (r.status === 403 || r.status === 404) throw new Error("GitHub would not allow the save (" + r.status + "). Check the token's repository and Contents permission.");
        if (!r.ok) throw new Error("Save failed (" + r.status + ").");
        art.querySelectorAll("p:not(.wd-msg)").forEach(function (p) { p.remove(); });
        newParas.forEach(function (t) { var p = el("p"); p.innerHTML = mark(t); art.insertBefore(p, holder); });
        holder.remove(); btn.style.display = "";
        var note = el("p", { "class": "wd-msg" }, "Saved. The live site updates in about a minute.");
        art.appendChild(note); setTimeout(function () { note.remove(); }, 8000);
      }).catch(function (e) {
        save.disabled = cancel.disabled = false;
        msg.className = "wd-msg err"; msg.textContent = e.message || "Save failed.";
      });
    };
  };
})();
