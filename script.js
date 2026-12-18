/* Author: Priya Baral | Full Stack Development ePortfolio
   Demos for the CET138 ePortfolio. Each block runs only if its page has the matching elements. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  /* ---------- Full stack: real Express API with a transparent local fallback ---------- */
  var noteForm = $("#noteForm");
  if (noteForm) {
    var KEY = "cet138-notes";
    var apiMode = false;
    var log = $("#flowLog"), list = $("#noteList"), input = $("#noteText");
    var modeLabel = $("#apiMode"), clearButton = $("#clearNotes");
    var localDb = {
      read: function () { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } },
      write: function (rows) { try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch (e) { /* private browsing may block storage */ } }
    };
    var addLog = function (message, cls) {
      if (log.querySelector(".muted")) log.innerHTML = "";
      var li = document.createElement("li");
      li.textContent = message;
      if (cls) li.className = cls;
      log.appendChild(li);
    };
    var showMode = function () {
      modeLabel.textContent = apiMode
        ? "LIVE API MODE · Express server + SQLite database"
        : "LOCAL DEMO MODE · simulated server + browser localStorage (start backend-demo to use the real API)";
      modeLabel.className = apiMode ? "api-mode api-live" : "api-mode api-local";
      clearButton.hidden = apiMode;
    };
    var request = async function (url, options) {
      var response = await fetch(url, options || {});
      var payload = {};
      try { payload = await response.json(); } catch (e) { payload = {}; }
      return { status: response.status, ok: response.ok, body: payload };
    };
    var localRows = function () { return localDb.read(); };
    var draw = function (rows) {
      list.innerHTML = "";
      if (!rows.length) {
        var empty = document.createElement("li");
        empty.className = "muted";
        empty.textContent = "No saved notes yet.";
        list.appendChild(empty);
        return;
      }
      rows.forEach(function (row) {
        var li = document.createElement("li");
        var id = document.createElement("span");
        id.className = "id";
        id.textContent = "#" + row.id;
        li.appendChild(id);
        li.appendChild(document.createTextNode(row.text));
        var edit = document.createElement("button");
        edit.type = "button";
        edit.className = "btn btn-link btn-sm p-0 ms-2 note-edit";
        edit.textContent = "Edit";
        edit.setAttribute("data-edit-id", row.id);
        edit.setAttribute("data-current-text", row.text);
        edit.setAttribute("aria-label", "Edit note " + row.id);
        li.appendChild(edit);
        var del = document.createElement("button");
        del.type = "button";
        del.className = "btn btn-link btn-sm text-danger p-0 ms-2 note-del";
        del.textContent = "Delete";
        del.setAttribute("data-delete-id", row.id);
        del.setAttribute("aria-label", "Delete note " + row.id);
        li.appendChild(del);
        list.appendChild(li);
      });
    };
    var refresh = async function () {
      if (apiMode) {
        var result = await request("/api/notes");
        if (!result.ok) throw new Error(result.body.error || "Could not load notes (HTTP " + result.status + ").");
        draw(result.body.data || []);
      } else {
        draw(localRows());
      }
    };
    var init = async function () {
      try {
        var health = await request("/api/health");
        apiMode = health.ok && health.body.status === "ok";
      } catch (e) { apiMode = false; }
      showMode();
      try { await refresh(); }
      catch (e) { addLog("Could not load records: " + e.message, "err"); }
    };

    noteForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      log.innerHTML = "";
      var text = input.value.trim();
      if (!text || text.length > 500) {
        input.classList.add("is-invalid");
        addLog("Browser: input must contain 1–500 characters.", "err");
        return;
      }
      input.classList.remove("is-invalid");
      addLog("Browser: sending POST /api/notes with JSON.");
      try {
        var result;
        if (apiMode) {
          result = await request("/api/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: text }) });
        } else {
          var rows = localRows();
          var row = { id: rows.length ? Math.max.apply(null, rows.map(function (r) { return Number(r.id) || 0; })) + 1 : 1, text: text };
          if (!text) result = { status: 400, ok: false, body: { error: "Note text is required." } };
          else { rows.unshift(row); localDb.write(rows); result = { status: 201, ok: true, body: { data: row } }; }
        }
        if (!result.ok) {
          input.classList.add("is-invalid");
          addLog("Server: " + (result.status || 400) + " — " + (result.body.error || "Request rejected"), "err");
          return;
        }
        addLog("Server: validated request and saved record in " + (apiMode ? "SQLite" : "localStorage") + ".");
        addLog("Server: replying " + result.status + (result.status === 201 ? " Created" : " OK"));
        input.value = "";
        await refresh();
        addLog("Browser: updated the displayed records.");
      } catch (error) {
        addLog("Network/server error: " + error.message, "err");
      }
    });

    list.addEventListener("click", async function (e) {
      var editId = e.target.getAttribute && e.target.getAttribute("data-edit-id");
      var deleteId = e.target.getAttribute && e.target.getAttribute("data-delete-id");
      if (!editId && !deleteId) return;
      log.innerHTML = "";
      try {
        if (editId) {
          var current = e.target.getAttribute("data-current-text") || "";
          var updated = window.prompt("Edit this note (1–500 characters):", current);
          if (updated === null) return;
          updated = updated.trim();
          if (!updated || updated.length > 500) {
            addLog("Validation: enter 1–500 non-empty characters.", "err");
            return;
          }
          addLog("Browser: sending PUT /api/notes/" + editId + ".");
          var putResult;
          if (apiMode) {
            putResult = await request("/api/notes/" + encodeURIComponent(editId), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: updated }) });
          } else {
            var changed = localRows();
            var found = changed.find(function (r) { return String(r.id) === String(editId); });
            if (!found) putResult = { status: 404, ok: false, body: { error: "Note not found." } };
            else { found.text = updated; localDb.write(changed); putResult = { status: 200, ok: true, body: {} }; }
          }
          if (!putResult.ok) throw new Error(putResult.body.error || "Update failed (HTTP " + putResult.status + ").");
          addLog("Server: record updated; replying " + putResult.status + " OK.");
        } else {
          addLog("Browser: sending DELETE /api/notes/" + deleteId + ".");
          var deleteResult;
          if (apiMode) {
            deleteResult = await request("/api/notes/" + encodeURIComponent(deleteId), { method: "DELETE" });
          } else {
            var before = localRows();
            var remaining = before.filter(function (r) { return String(r.id) !== String(deleteId); });
            deleteResult = remaining.length === before.length
              ? { status: 404, ok: false, body: { error: "Note not found." } }
              : { status: 200, ok: true, body: {} };
            localDb.write(remaining);
          }
          if (!deleteResult.ok) throw new Error(deleteResult.body.error || "Delete failed (HTTP " + deleteResult.status + ").");
          addLog("Server: record deleted; replying " + deleteResult.status + " OK.");
        }
        await refresh();
        addLog("Browser: refreshed the list from the data source.");
      } catch (error) { addLog("Request failed: " + error.message, "err"); }
    });
    clearButton.addEventListener("click", function () {
      localDb.write([]);
      draw([]);
      log.innerHTML = "";
      addLog("Local simulation data cleared. The real API database is not affected.");
    });
    init();
  }

  /* ---------- HTML: semantic page map ---------- */
  var pmInfo = $("#pmInfo");
  if (pmInfo) {
    var info = {
      header: "<header>: introductory content or the top of a page. It often holds the logo and the main heading.",
      nav: "<nav>: a group of links for moving around the site. Screen readers can jump straight to it.",
      article: "<article>: a self-contained piece of content that would make sense on its own, like a blog post.",
      aside: "<aside>: content related to the main content but not essential to it, such as a sidebar or tip.",
      footer: "<footer>: closing information such as copyright, contact details or related links."
    };
    $$(".pm").forEach(function (btn) {
      btn.addEventListener("click", function () {
        $$(".pm").forEach(function (b) { b.classList.remove("on"); });
        btn.classList.add("on");
        pmInfo.textContent = info[btn.dataset.tag];
      });
    });
  }

  /* ---------- HTML: built-in validation form ---------- */
  var htmlForm = $("#htmlForm");
  if (htmlForm) {
    htmlForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = $("#htmlFormMsg");
      if (htmlForm.checkValidity()) {
        msg.textContent = "All checks passed.";
        msg.className = "ms-2 small text-success";
      } else {
        msg.textContent = "";
        htmlForm.reportValidity();
      }
    });
  }

  /* ---------- CSS: box model ---------- */
  var bmBox = $("#bmBox");
  if (bmBox) {
    var bm = function () {
      var m = $("#bmMargin").value, b = $("#bmBorder").value, p = $("#bmPadding").value;
      var sizing = $("#bmSizing").checked ? "border-box" : "content-box";
      $("#bmMarginV").textContent = m;
      $("#bmBorderV").textContent = b;
      $("#bmPaddingV").textContent = p;
      bmBox.style.margin = m + "px";
      bmBox.style.borderWidth = b + "px";
      bmBox.style.padding = p + "px";
      bmBox.style.boxSizing = sizing;
      var width = sizing === "border-box" ? 160 : 160 + 2 * p + 2 * b;
      $("#bmTotal").textContent = "Visible box width: " + width + "px. Space it takes up with margin: " + (width + 2 * m) + "px.";
      $("#bmCode").textContent = ".box {\n  width: 160px;\n  padding: " + p + "px;\n  border: " + b + "px solid;\n  margin: " + m + "px;\n  box-sizing: " + sizing + ";\n}";
    };
    $$("#bmMargin, #bmBorder, #bmPadding, #bmSizing").forEach(function (el) { el.addEventListener("input", bm); });
    bm();
  }

  /* ---------- CSS: flexbox ---------- */
  var fxBox = $("#fxBox");
  if (fxBox) {
    var fx = function () {
      var d = $("#fxDir").value, j = $("#fxJust").value, a = $("#fxAlign").value, g = $("#fxGap").value;
      fxBox.style.flexDirection = d;
      fxBox.style.justifyContent = j;
      fxBox.style.alignItems = a;
      fxBox.style.gap = g + "px";
      $("#fxGapV").textContent = g;
      $("#fxCode").textContent = ".container {\n  display: flex;\n  flex-direction: " + d + ";\n  justify-content: " + j + ";\n  align-items: " + a + ";\n  gap: " + g + "px;\n}";
    };
    $$("#fxDir, #fxJust, #fxAlign, #fxGap").forEach(function (el) { el.addEventListener("input", fx); });
    fx();
  }

  /* ---------- CSS: media query readout ---------- */
  var mqState = $("#mqState");
  if (mqState) {
    var mqWidth = $("#mqWidth");
    var mq = function () {
      var w = window.innerWidth;
      mqState.textContent = w >= 992 ? "Desktop layout (min-width: 992px)" : w >= 576 ? "Tablet layout (min-width: 576px)" : "Mobile layout (base style)";
      mqWidth.textContent = "Window width: " + w + "px";
    };
    window.addEventListener("resize", mq);
    mq();
  }

  /* ---------- CSS: variables ---------- */
  var varDemo = $("#varDemo");
  if (varDemo) {
    $$("#swatches .swatch").forEach(function (s, i) {
      if (i === 0) s.classList.add("on");
      s.addEventListener("click", function () {
        $$("#swatches .swatch").forEach(function (x) { x.classList.remove("on"); });
        s.classList.add("on");
        varDemo.style.setProperty("--demo-accent", s.dataset.c);
      });
    });
  }

  /* ---------- Bootstrap: grid layouts ---------- */
  var gridOut = $("#gridOut");
  if (gridOut) {
    var showGrid = function (layout) {
      var cols = layout.split(",").map(Number);
      gridOut.innerHTML = cols.map(function (n) { return '<div class="col-md-' + n + '"><div>col-md-' + n + "</div></div>"; }).join("");
      $("#gridCode").textContent = '<div class="row">\n' + cols.map(function (n) { return '  <div class="col-md-' + n + '">...</div>'; }).join("\n") + "\n</div>";
    };
    $$("#gridBtns button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        $$("#gridBtns button").forEach(function (b) { b.classList.remove("active"); });
        btn.classList.add("active");
        showGrid(btn.dataset.l);
      });
    });
    showGrid("4,4,4");
  }

  /* ---------- HTML: live editor ---------- */
  var liveHtml = $("#liveHtml");
  if (liveHtml) {
    var livePreview = $("#livePreview");
    var showLive = function () { livePreview.srcdoc = '<body style="font-family:sans-serif;margin:12px">' + liveHtml.value; };
    liveHtml.addEventListener("input", showLive);
    showLive();
  }

  /* ---------- Bootstrap: utility playground ---------- */
  var utBox = $("#utBox");
  if (utBox) {
    var ut = function () {
      var cls = ["#utPad", "#utRound", "#utShadow", "#utBg", "#utAlign"].map(function (s) { return $(s).value; }).filter(Boolean).join(" ");
      utBox.className = cls;
      $("#utCode").textContent = '<div class="' + cls + '">\n  Utility classes\n</div>';
    };
    $$("#utPad, #utRound, #utShadow, #utBg, #utAlign").forEach(function (el) { el.addEventListener("input", ut); });
    ut();
  }

  /* ---------- JavaScript: to-do app ---------- */
  var todoForm = $("#todoForm");
  if (todoForm) {
    var TKEY = "cet138-todos";
    var todos = [];
    try { todos = JSON.parse(localStorage.getItem(TKEY)) || []; } catch (e) { todos = []; }
    var todoList = $("#todoList"), todoInput = $("#todoInput"), todoCount = $("#todoCount");
    var saveTodos = function () { try { localStorage.setItem(TKEY, JSON.stringify(todos)); } catch (e) { /* storage blocked */ } };
    var renderTodos = function () {
      todoList.innerHTML = "";
      todos.forEach(function (t, i) {
        var li = document.createElement("li");
        li.className = "list-group-item d-flex align-items-center gap-2";
        var box = document.createElement("input");
        box.type = "checkbox";
        box.className = "form-check-input";
        box.id = "todo" + i;
        box.checked = t.done;
        box.addEventListener("change", function () { todos[i].done = box.checked; saveTodos(); renderTodos(); });
        var label = document.createElement("label");
        label.htmlFor = box.id;
        label.textContent = t.text;
        if (t.done) label.className = "done";
        li.appendChild(box);
        li.appendChild(label);
        todoList.appendChild(li);
      });
      var left = todos.filter(function (t) { return !t.done; }).length;
      todoCount.textContent = todos.length ? left + " of " + todos.length + " tasks left" : "No tasks yet. Add one above.";
    };
    todoForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = todoInput.value.trim();
      if (!text) { todoInput.classList.add("is-invalid"); return; }
      todoInput.classList.remove("is-invalid");
      todos.push({ text: text, done: false });
      todoInput.value = "";
      saveTodos();
      renderTodos();
    });
    $("#todoClear").addEventListener("click", function () {
      todos = todos.filter(function (t) { return !t.done; });
      saveTodos();
      renderTodos();
    });
    renderTodos();
  }

  /* ---------- JavaScript: counter ---------- */
  var count = $("#count");
  if (count) {
    var n = 0;
    var msg = $("#countMsg");
    var render = function () {
      count.textContent = n;
      msg.textContent = n === 0 ? "" : n > 0 ? "positive" : "negative";
    };
    $("#incBtn").addEventListener("click", function () { n++; render(); });
    $("#decBtn").addEventListener("click", function () { n--; render(); });
    $("#resetBtn").addEventListener("click", function () { n = 0; render(); });
    count.addEventListener("keydown", function (e) {
      if (e.key === "ArrowUp") { e.preventDefault(); n++; render(); }
      if (e.key === "ArrowDown") { e.preventDefault(); n--; render(); }
    });
    render();
  }

  /* ---------- JavaScript: array methods ---------- */
  var numIn = $("#numIn");
  if (numIn) {
    var chips = function (arr) {
      return arr.length ? arr.map(function (x) { return '<span class="chip">' + x + "</span>"; }).join(" ") : '<span class="muted">(empty)</span>';
    };
    var arrOut = $("#arrOut");
    var run = function () {
      var nums = numIn.value.split(",").map(function (s) { return s.trim(); }).filter(function (s) { return s !== ""; }).map(Number).filter(function (x) { return !isNaN(x); });
      var sum = nums.reduce(function (a, b) { return a + b; }, 0);
      var rows = [
        ["Numbers", chips(nums)],
        ["map(n => n * 2)", chips(nums.map(function (x) { return x * 2; }))],
        ["filter(n => n % 2 === 0)", chips(nums.filter(function (x) { return x % 2 === 0; }))],
        ["reduce (sum)", '<span class="chip">' + sum + "</span>"],
        ["sort, smallest first", chips(nums.slice().sort(function (a, b) { return a - b; }))]
      ];
      arrOut.innerHTML = rows.map(function (r) { return '<div class="col-12"><span class="mini">' + r[0] + "</span><br>" + r[1] + "</div>"; }).join("");
    };
    numIn.addEventListener("input", run);
    run();
  }

  /* ---------- JavaScript: sign-up validation ---------- */
  var signup = $("#signup");
  if (signup) {
    var user = $("#suUser"), pass = $("#suPass"), suMsg = $("#suMsg");
    var mark = function (el, ok) { el.classList.toggle("is-valid", ok); el.classList.toggle("is-invalid", !ok); return ok; };
    signup.addEventListener("submit", function (e) {
      e.preventDefault();
      var u = mark(user, /^[A-Za-z0-9]{3,12}$/.test(user.value));
      var p = mark(pass, pass.value.length >= 8 && /\d/.test(pass.value));
      suMsg.textContent = u && p ? "Looks good. (Nothing was sent.)" : "Please fix the highlighted fields.";
      suMsg.className = "small ms-2 " + (u && p ? "text-success" : "text-danger");
    });
  }

  /* ---------- JavaScript: fetch ---------- */
  var fetchBtn = $("#fetchBtn");
  if (fetchBtn) {
    fetchBtn.addEventListener("click", async function () {
      var out = $("#fetchOut");
      out.textContent = "Loading...";
      try {
        var res = await fetch("https://jsonplaceholder.typicode.com/users?_limit=3");
        if (!res.ok) throw new Error("Server said " + res.status);
        var users = await res.json();
        out.innerHTML = "";
        var ul = document.createElement("ul");
        users.forEach(function (u) {
          var li = document.createElement("li");
          li.textContent = u.name + " (" + u.email + ")";
          ul.appendChild(li);
        });
        out.appendChild(ul);
      } catch (err) {
        var sample = [
          { name: "Leanne Graham", email: "sincere@april.biz" },
          { name: "Ervin Howell", email: "shanna@melissa.tv" },
          { name: "Clementine Bauch", email: "nathan@yesenia.net" }
        ];
        out.innerHTML = "";
        var note = document.createElement("p");
        note.className = "text-secondary mb-1";
        note.textContent = "Could not reach the server (" + err.message + "). Showing built-in sample data instead:";
        out.appendChild(note);
        var ul2 = document.createElement("ul");
        sample.forEach(function (u) {
          var li = document.createElement("li");
          li.textContent = u.name + " (" + u.email + ")";
          ul2.appendChild(li);
        });
        out.appendChild(ul2);
      }
    });
  }

  /* ---------- Header: height, scroll progress, active link, back to top ---------- */
  var siteNav = $(".site-nav");
  if (siteNav) {
    var top = document.createElement("button");
    top.type = "button";
    top.className = "to-top";
    top.setAttribute("aria-label", "Back to top");
    top.textContent = "\u2191";
    top.addEventListener("click", function () { window.scrollTo({ top: 0 }); });
    document.body.appendChild(top);
    var onScroll = function () {
      top.classList.toggle("show", window.scrollY > 400);
    };
    var onResize = function () {
      document.documentElement.style.setProperty("--nav-h", siteNav.offsetHeight + "px");
      onScroll();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    onResize();
  }

  /* ---------- Syntax highlighting for code examples ---------- */
  (function () {
    var esc = function (s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
    var sp = function (c, s) { return '<span class="tok-' + c + '">' + esc(s) + "</span>"; };
    var KW = /^(?:const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|class|this|try|catch|finally|throw|async|await|import|export|from|of|in|typeof|instanceof|delete)$/;
    var LIT = /^(?:true|false|null|undefined|NaN)$/;

    function hlJs(t) {
      var re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(\s*\()?|([\s\S])/g;
      var out = "", m;
      while ((m = re.exec(t))) {
        if (m[1]) out += sp("com", m[1]);
        else if (m[2]) out += sp("str", m[2]);
        else if (m[3]) out += sp("num", m[3]);
        else if (m[4]) {
          if (KW.test(m[4])) out += sp("kw", m[4]);
          else if (LIT.test(m[4])) out += sp("num", m[4]);
          else if (m[5]) out += sp("fn", m[4]);
          else out += esc(m[4]);
          if (m[5]) out += esc(m[5]);
        } else out += esc(m[6]);
      }
      return out;
    }

    function hlAttrs(a) {
      var re = /(\s+)|([^\s=\/>"']+)(=)?("[^"]*"|'[^']*'|[^\s"'=>]+)?|([\s\S])/g, out = "", m;
      while ((m = re.exec(a))) {
        if (m[1]) out += m[1];
        else if (m[2]) {
          out += sp("attr", m[2]);
          if (m[3]) out += sp("pn", "=");
          if (m[4]) out += sp("str", m[4]);
        } else out += esc(m[5]);
      }
      return out;
    }

    function hlHtml(t) {
      var re = /(<!--[\s\S]*?-->)|(<!DOCTYPE[^>]*>)|(<\/?)([A-Za-z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?>)/gi;
      var out = "", last = 0, m;
      while ((m = re.exec(t))) {
        out += esc(t.slice(last, m.index));
        if (m[1]) out += sp("com", m[1]);
        else if (m[2]) out += sp("pn", m[2]);
        else out += sp("pn", m[3]) + sp("tag", m[4]) + hlAttrs(m[5]) + sp("pn", m[6]);
        last = re.lastIndex;
      }
      return out + esc(t.slice(last));
    }

    function hlCss(t) {
      var re = /\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|[{};]|@[\w-]+|#[0-9a-fA-F]{3,8}(?![\w-])|-?\d*\.?\d+(?:px|rem|em|%|vw|vh|vmin|vmax|fr|s|ms|deg)?(?![\w-])|[.#]?[A-Za-z_-][\w-]*|[\s\S]/y;
      var out = "", i = 0, depth = 0, m, tok;
      while (i < t.length) {
        re.lastIndex = i;
        m = re.exec(t);
        if (!m) { out += esc(t.charAt(i)); i++; continue; }
        tok = m[0]; i += tok.length;
        if (tok.slice(0, 2) === "/*") out += sp("com", tok);
        else if (tok.charAt(0) === '"' || tok.charAt(0) === "'") out += sp("str", tok);
        else if (tok === "{") { depth++; out += esc(tok); }
        else if (tok === "}") { depth = Math.max(0, depth - 1); out += esc(tok); }
        else if (tok === ";") out += esc(tok);
        else if (tok.charAt(0) === "@") out += sp("kw", tok);
        else if (/^(?:#[0-9a-fA-F]{3,8}|-?\d*\.?\d+[a-z%]*)$/.test(tok) && !/^[.#][A-Za-z_-]/.test(tok)) out += sp("num", tok);
        else if (/^[.#]?[A-Za-z_-][\w-]*$/.test(tok)) {
          if (depth === 0) out += sp("sel", tok);
          else {
            var rest = t.slice(i), d = rest.search(/[{;}]/);
            var next = d < 0 ? "" : rest.charAt(d);
            if (next === "{") out += sp("sel", tok);
            else if (/^\s*:/.test(rest)) out += sp("prop", tok);
            else out += esc(tok);
          }
        } else out += esc(tok);
      }
      return out;
    }

    function detect(code, pre) {
      var m = /(?:lang|language)-(\w+)/.exec(pre.className + " " + code.className);
      if (m) return m[1];
      var t = code.textContent.replace(/^\s+/, "");
      if (/^<[!A-Za-z\/]/.test(t)) return "html";
      if (/(^|\n)\s*(const|let|var|function|document\.|window\.|console\.|async |import |if \(|for \()/.test(t) || /=>/.test(t)) return "js";
      if (/\{[\s\S]*:[\s\S]*;/.test(t) || /^[@.#:\w\[][^\n{]*\{/m.test(t)) return "css";
      return "";
    }

    function highlight(code) {
      var text = code.textContent;
      if (code.getAttribute("data-hl") === text) return;
      var lang = detect(code, code.parentNode);
      if (!text.trim() || !lang) { code.setAttribute("data-hl", text); return; }
      code.innerHTML = lang === "html" ? hlHtml(text) : lang === "css" ? hlCss(text) : hlJs(text);
      code.setAttribute("data-hl", text);
    }

    $$("pre.code code").forEach(function (code) {
      highlight(code);
      if (window.MutationObserver) {
        new MutationObserver(function () { highlight(code); }).observe(code, { childList: true, characterData: true, subtree: true });
      }
    });
  })();

  /* ---------- Copy button on code examples ---------- */
  $$("pre.code").forEach(function (pre) {
    var wrap = document.createElement("div");
    wrap.className = "codewrap";
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(pre);
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "copy-btn";
    btn.textContent = "Copy";
    btn.addEventListener("click", function () {
      var done = function (label) {
        btn.textContent = label;
        setTimeout(function () { btn.textContent = "Copy"; }, 1800);
      };
      var select = function () {
        window.getSelection().selectAllChildren(pre);
        done("Press Ctrl+C");
      };
      if (!navigator.clipboard) { select(); return; }
      navigator.clipboard.writeText(pre.textContent).then(function () { done("Copied"); }, select);
    });
    wrap.appendChild(btn);
  });

  /* ---------- "On this page" menu, built from the section headings ---------- */
  var page = $("main.page-body");
  if (page) {
    var heads = $$("main.page-body > section > h2");
    var toc = document.createElement("nav");
    toc.className = "toc";
    toc.setAttribute("aria-label", "On this page");
    var inner = document.createElement("div");
    inner.className = "toc-inner";
    var title = document.createElement("p");
    title.textContent = "On this page";
    inner.appendChild(title);
    var links = heads.map(function (h, i) {
      var section = h.parentNode;
      if (!section.id) section.id = "section-" + (i + 1);
      var a = document.createElement("a");
      a.href = "#" + section.id;
      a.textContent = h.textContent;
      inner.appendChild(a);
      return a;
    });
    toc.appendChild(inner);
    page.appendChild(toc);
    var lockUntil = 0;
    var spy = function () {
      if (Date.now() < lockUntil) return;
      var line = ($(".site-nav") ? $(".site-nav").offsetHeight : 70) + 80;
      var current = 0;
      heads.forEach(function (h, i) { if (h.parentNode.getBoundingClientRect().top <= line) current = i; });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = heads.length - 1;
      links.forEach(function (a, i) {
        a.classList.toggle("on", i === current);
        if (i === current) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
      });
    };
    /* After a click, keep the clicked item highlighted while the page scrolls to it */
    var setActive = function (n) {
      links.forEach(function (a, i) {
        a.classList.toggle("on", i === n);
        if (i === n) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
      });
    };
    links.forEach(function (a, n) {
      a.addEventListener("click", function () {
        lockUntil = Date.now() + 900;
        setActive(n);
        setTimeout(spy, 950);
      });
    });
    window.addEventListener("scroll", spy, { passive: true });
    window.addEventListener("resize", spy);
    spy();
  }

  /* ---------- Section icons ---------- */
  var icons = [[/definition$/i, "📘"], [/key def/i, "🔑"], [/reflection/i, "💭"], [/quick check/i, "✅"], [/mistake/i, "⚠️"], [/demo|in action|try/i, "🎯"], [/example/i, "🧩"], [/what /i, "💡"]];
  $$("main.page-body > section > h2").forEach(function (h) {
    var found = icons.filter(function (x) { return x[0].test(h.textContent); })[0];
    h.setAttribute("data-icon", found ? found[1] : "✨");
  });
  /* ---------- Home: remove the splash screen after it fades, pause clips if motion is reduced ---------- */
  var splash = $(".splash");
  if (splash) setTimeout(function () { if (splash.parentNode) splash.parentNode.removeChild(splash); }, 3200);
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $$(".card-clip").forEach(function (v) { v.removeAttribute("autoplay"); v.pause(); });
  }
})();

/* Scale the live page previews on the home page to fit their cards */
(function () {
  var frames = document.querySelectorAll(".card-live iframe");
  if (!frames.length) return;
  function fit() {
    frames.forEach(function (f) {
      var w = f.parentNode.clientWidth;
      if (w) f.style.transform = "scale(" + (w / 1280) + ")";
    });
  }
  fit();
  window.addEventListener("resize", fit);
  window.addEventListener("load", fit);
  if (window.ResizeObserver) frames.forEach(function (f) { new ResizeObserver(fit).observe(f.parentNode); });
})();

/* Load each live preview only when its card is near the screen, and one at a time */
(function () {
  var frames = Array.prototype.slice.call(document.querySelectorAll(".card-live iframe[data-src]"));
  if (!frames.length) return;
  var queue = [], busy = false;
  function next() {
    if (busy || !queue.length) return;
    var f = queue.shift();
    busy = true;
    var done = function () { busy = false; next(); };
    f.addEventListener("load", done, { once: true });
    setTimeout(done, 4000);
    f.src = f.getAttribute("data-src");
    f.removeAttribute("data-src");
  }
  function start() {
    if (!("IntersectionObserver" in window)) { frames.forEach(function (f) { queue.push(f); }); next(); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { io.unobserve(e.target); queue.push(e.target); next(); }
      });
    }, { rootMargin: "400px 0px" });
    frames.forEach(function (f) { io.observe(f); });
  }
  if (document.readyState === "complete") start(); else window.addEventListener("load", start);
})();

/* ---------- Added: API test runner, Bootstrap form, JavaScript tests ---------- */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (v) { var d = document.createElement("span"); d.textContent = String(v); return d.innerHTML; };
  var badge = function (kind) {
    var map = { pass: ["t-pass", "PASS"], fail: ["t-fail", "FAIL"], skip: ["t-skip", "MANUAL"] };
    return '<span class="' + map[kind][0] + '">' + map[kind][1] + "</span>";
  };

  /* Full stack: run the documented test cases against the real API */
  var runBtn = $("#runTests");
  if (runBtn) {
    var tbody = $("#testResults tbody"), summary = $("#testSummary");
    var call = async function (url, options) {
      var res = await fetch(url, options || {});
      var body = {};
      try { body = await res.json(); } catch (e) { body = {}; }
      return { status: res.status, body: body };
    };
    var json = function (method, data) { return { method: method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }; };
    runBtn.addEventListener("click", async function () {
      runBtn.disabled = true;
      tbody.innerHTML = "";
      summary.textContent = "Running tests…";
      var passed = 0, failed = 0, createdId = null;
      var addRow = function (name, expected, actual, kind) {
        if (kind === "pass") passed++; else if (kind === "fail") failed++;
        var tr = document.createElement("tr");
        tr.innerHTML = "<td>" + esc(name) + "</td><td>" + badge(kind) + "</td><td>" + esc(expected) + "</td><td>" + esc(actual) + "</td>";
        tbody.appendChild(tr);
      };
      var test = async function (name, expected, fn) {
        try {
          var out = await fn();
          addRow(name, expected, out.actual, out.ok ? "pass" : "fail");
        } catch (err) { addRow(name, expected, "Error: " + err.message, "fail"); }
      };
      try {
        var health = await call("/api/health");
        if (health.status !== 200) throw new Error("no API");
      } catch (e) {
        tbody.innerHTML = '<tr><td colspan="4">The API is not running. Start it with <code>npm start</code> in <code>backend-demo</code> and open <code>http://localhost:3000/fullstack.html</code>, then run the tests again.</td></tr>';
        summary.textContent = "Tests not run: no API found.";
        runBtn.disabled = false;
        return;
      }
      await test("GET-01  Load /api/notes", "200 and a JSON list", async function () {
        var r = await call("/api/notes");
        return { ok: r.status === 200 && Array.isArray(r.body.data), actual: r.status + (Array.isArray(r.body.data) ? ", " + r.body.data.length + (r.body.data.length === 1 ? " note" : " notes") : ", no list") };
      });
      await test("POST-01  Create a valid note", "201 and a new ID", async function () {
        var r = await call("/api/notes", json("POST", { text: "Test note from the runner" }));
        createdId = r.body.data && r.body.data.id;
        return { ok: r.status === 201 && createdId != null, actual: r.status + (createdId != null ? ", id " + createdId : ", no id") };
      });
      await test("POST-02  Blank text", "400 Bad Request", async function () {
        var r = await call("/api/notes", json("POST", { text: "   " }));
        return { ok: r.status === 400, actual: String(r.status) };
      });
      await test("POST-03  501 characters", "400 Bad Request", async function () {
        var r = await call("/api/notes", json("POST", { text: new Array(502).join("x") }));
        return { ok: r.status === 400, actual: String(r.status) };
      });
      await test("PUT-01  Update the new note", "200 OK", async function () {
        if (createdId == null) return { ok: false, actual: "skipped: POST-01 failed" };
        var r = await call("/api/notes/" + encodeURIComponent(createdId), json("PUT", { text: "Updated by the runner" }));
        var updated = !r.body.data || r.body.data.text === "Updated by the runner";
        return { ok: r.status === 200 && updated, actual: String(r.status) };
      });
      await test("DELETE-01  Delete the new note", "200 OK and record gone", async function () {
        if (createdId == null) return { ok: false, actual: "skipped: POST-01 failed" };
        var r = await call("/api/notes/" + encodeURIComponent(createdId), { method: "DELETE" });
        var list = await call("/api/notes");
        var gone = Array.isArray(list.body.data) && !list.body.data.some(function (n) { return String(n.id) === String(createdId); });
        return { ok: r.status === 200 && gone, actual: r.status + (gone ? ", record removed" : ", record still listed") };
      });
      await test("DELETE-02  Unknown ID", "404 Not Found", async function () {
        var r = await call("/api/notes/999999999", { method: "DELETE" });
        return { ok: r.status === 404, actual: String(r.status) };
      });
      addRow("PERSIST-01  Restart server, reload", "Saved notes remain", "Check by hand, then screenshot the list", "skip");
      var stamp = new Date().toLocaleString();
      summary.textContent = passed + " passed, " + failed + " failed (" + stamp + ")";
      summary.style.color = failed ? "#991b1b" : "#166534";
      runBtn.disabled = false;
    });
  }

  /* Bootstrap: form validation */
  var bsForm = $("#bsForm");
  if (bsForm) {
    var okMsg = $("#bsFormMsg");
    bsForm.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!bsForm.checkValidity()) {
        okMsg.classList.add("d-none");
        bsForm.classList.add("was-validated");
        var firstBad = bsForm.querySelector(":invalid");
        if (firstBad) firstBad.focus();
        return;
      }
      bsForm.classList.add("was-validated");
      okMsg.classList.remove("d-none");
    });
    bsForm.addEventListener("reset", function () {
      bsForm.classList.remove("was-validated");
      okMsg.classList.add("d-none");
    });
  }

  /* JavaScript: functions, marks calculator and unit tests */
  var average = function (nums) {
    var total = 0;
    for (var i = 0; i < nums.length; i++) total += nums[i];
    return nums.length ? total / nums.length : 0;
  };
  var grade = function (mark) {
    if (mark >= 70) return "Distinction";
    if (mark >= 60) return "Merit";
    if (mark >= 40) return "Pass";
    return "Fail";
  };
  var isValidUsername = function (name) { return /^[A-Za-z0-9]{3,12}$/.test(name); };

  var marksIn = $("#marksIn");
  if (marksIn) {
    var marksOut = $("#marksOut");
    var renderMarks = function () {
      var marks = marksIn.value.split(",").map(function (t) { return t.trim(); }).filter(function (t) { return t !== ""; }).map(Number).filter(function (n) { return !isNaN(n); });
      if (!marks.length) { marksOut.textContent = "Enter at least one number."; return; }
      var avg = average(marks);
      var passes = marks.filter(function (m) { return m >= 40; }).length;
      marksOut.innerHTML = '<div class="row g-2">' +
        '<div class="col-sm-4"><div class="note p-2"><strong>Average</strong><br>' + avg.toFixed(1) + "</div></div>" +
        '<div class="col-sm-4"><div class="note p-2"><strong>Grade</strong><br>' + grade(avg) + "</div></div>" +
        '<div class="col-sm-4"><div class="note p-2"><strong>Passed</strong><br>' + passes + " of " + marks.length + "</div></div></div>";
    };
    marksIn.addEventListener("input", renderMarks);
    renderMarks();
  }

  var jsTestBtn = $("#jsTestBtn");
  if (jsTestBtn) {
    jsTestBtn.addEventListener("click", function () {
      var body = $("#jsTestTable tbody");
      body.innerHTML = "";
      var pass = 0, total = 0;
      var check = function (name, expected, actual) {
        total++;
        var ok = expected === actual;
        if (ok) pass++;
        var tr = document.createElement("tr");
        tr.innerHTML = "<td><code>" + esc(name) + "</code></td><td>" + esc(expected) + "</td><td>" + esc(actual) + "</td><td>" + badge(ok ? "pass" : "fail") + "</td>";
        body.appendChild(tr);
      };
      check("average([50, 70, 90])", 70, average([50, 70, 90]));
      check("average([])", 0, average([]));
      check("grade(70)", "Distinction", grade(70));
      check("grade(65)", "Merit", grade(65));
      check("grade(40)", "Pass", grade(40));
      check("grade(39)", "Fail", grade(39));
      check('isValidUsername("priya01")', true, isValidUsername("priya01"));
      check('isValidUsername("ab")', false, isValidUsername("ab"));
      check('isValidUsername("has space")', false, isValidUsername("has space"));
      check('isValidUsername("thirteenchars")', false, isValidUsername("thirteenchars"));
      var s = $("#jsTestSummary");
      s.textContent = pass + " of " + total + " tests passed.";
      s.style.color = pass === total ? "#166534" : "#991b1b";
    });
  }
})();

/* ---------- Added: evidence screenshots, page audit, contrast checker, breakpoint readout ---------- */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var esc = function (v) { var d = document.createElement("span"); d.textContent = String(v); return d.innerHTML; };

  /* Evidence screenshots appear automatically when the file exists in /evidence */
  $$(".evidence-fig[data-src]").forEach(function (fig) {
    var probe = new Image();
    probe.onload = function () {
      var img = document.createElement("img");
      img.width = probe.naturalWidth;     // reserve space so the page does not jump
      img.height = probe.naturalHeight;
      img.alt = fig.getAttribute("data-alt") || "";
      img.src = fig.getAttribute("data-src");   // already downloaded by the probe, so no lazy loading
      fig.insertBefore(img, fig.firstChild);
      fig.hidden = false;
    };
    probe.src = fig.getAttribute("data-src");
  });

  /* HTML: audit the current page */
  var auditBtn = $("#auditBtn");
  if (auditBtn) {
    auditBtn.addEventListener("click", function () {
      var body = $("#auditTable tbody"), out = $("#auditSummary");
      body.innerHTML = "";
      var pass = 0, total = 0;
      var add = function (name, ok, detail) {
        total++; if (ok) pass++;
        var tr = document.createElement("tr");
        tr.innerHTML = "<td>" + esc(name) + '</td><td><span class="' + (ok ? "t-pass" : "t-fail") + '">' + (ok ? "PASS" : "FAIL") + "</span></td><td>" + esc(detail) + "</td>";
        body.appendChild(tr);
      };
      add("Language set on <html>", !!document.documentElement.lang, "lang=\"" + document.documentElement.lang + "\"");
      add("Page title", document.title.trim().length > 0, document.title);
      add("Viewport meta tag", !!$('meta[name="viewport"]'), "Needed for responsive layouts");
      var h1s = $$("h1").length;
      add("Exactly one <h1>", h1s === 1, h1s + " found");
      var levels = $$("h1,h2,h3,h4,h5,h6").map(function (h) { return Number(h.tagName.charAt(1)); });
      var skip = null;
      for (var i = 1; i < levels.length; i++) if (levels[i] - levels[i - 1] > 1) { skip = "h" + levels[i - 1] + " then h" + levels[i]; break; }
      add("Heading levels do not skip", !skip, skip || levels.length + " headings in order");
      var imgs = $$("img"), noAlt = imgs.filter(function (m) { return !m.hasAttribute("alt"); }).length;
      add("Every image has an alt attribute", noAlt === 0, imgs.length + " images, " + noAlt + " missing");
      var fields = $$("input,select,textarea").filter(function (f) { return ["hidden", "submit", "button", "reset"].indexOf(f.type) < 0; });
      var unlabelled = fields.filter(function (f) { return !(f.labels && f.labels.length) && !f.getAttribute("aria-label"); }).length;
      add("Every form field has a label", unlabelled === 0, fields.length + " fields, " + unlabelled + " without a label");
      var seen = {}, dup = [];
      $$("[id]").forEach(function (e) { if (seen[e.id]) dup.push(e.id); seen[e.id] = true; });
      add("No duplicate id values", dup.length === 0, dup.length ? "Duplicate: " + dup.join(", ") : "All ids are unique");
      add("One <main> and one <footer>", $$("main").length === 1 && $$("footer").length === 1, $$("main").length + " main, " + $$("footer").length + " footer");
      var navs = $$("nav"), unlabNav = navs.filter(function (n) { return !n.getAttribute("aria-label") && !n.getAttribute("aria-labelledby"); }).length;
      add("Every <nav> has an aria-label", unlabNav === 0, navs.length + " navs, " + unlabNav + " without a label");
      add("Skip link to main content", !!$('a[href="#main"]') && !!$("#main"), "Link and target both present");
      out.textContent = pass + " of " + total + " checks passed (" + new Date().toLocaleString() + ")";
      out.style.color = pass === total ? "#166534" : "#991b1b";
    });
  }

  /* CSS: WCAG contrast checker */
  var ccFg = $("#ccFg");
  if (ccFg) {
    var ccBg = $("#ccBg"), sample = $("#ccSample"), ratioOut = $("#ccRatio"), res = $("#ccResults");
    var lum = function (hex) {
      var n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) {
        v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    var update = function () {
      var a = lum(ccFg.value), b = lum(ccBg.value);
      var ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      sample.style.color = ccFg.value; sample.style.background = ccBg.value;
      ratioOut.textContent = "Contrast ratio: " + ratio.toFixed(2) + " : 1";
      var tests = [["AA normal text (4.5)", ratio >= 4.5], ["AA large text (3)", ratio >= 3], ["AAA normal text (7)", ratio >= 7]];
      res.innerHTML = tests.map(function (t) { return '<span class="' + (t[1] ? "t-pass" : "t-fail") + '">' + (t[1] ? "PASS" : "FAIL") + " · " + t[0] + "</span>"; }).join("");
    };
    ccFg.addEventListener("input", update); ccBg.addEventListener("input", update);
    update();
  }

  /* Bootstrap: breakpoint readout */
  var bpName = $("#bpName");
  if (bpName) {
    var bpWidth = $("#bpWidth");
    var bps = [["xs", 0, "Extra small, under 576px"], ["sm", 576, "Small, 576px and up"], ["md", 768, "Medium, 768px and up"], ["lg", 992, "Large, 992px and up"], ["xl", 1200, "Extra large, 1200px and up"], ["xxl", 1400, "Extra extra large, 1400px and up"]];
    var showBp = function () {
      var w = window.innerWidth, cur = bps[0];
      bps.forEach(function (b) { if (w >= b[1]) cur = b; });
      bpName.textContent = "Active breakpoint: " + cur[0] + " (" + cur[2] + ")";
      bpWidth.textContent = "Window width: " + w + "px";
      $$("#bpBar span").forEach(function (s) { s.classList.toggle("on", s.getAttribute("data-bp") === cur[0]); });
    };
    window.addEventListener("resize", showBp);
    showBp();
  }
})();

/* ---------- Added: show the demo video section once a link is set ---------- */
(function () {
  "use strict";
  var sec = document.getElementById("demo-video"), link = document.getElementById("demoVideoLink");
  if (!sec || !link) return;
  var url = (sec.getAttribute("data-video") || "").trim();
  if (/^https:\/\//i.test(url)) { link.href = url; sec.hidden = false; }
})();

/* ---------- Review fix: respect "reduce motion" for the looping home videos ---------- */
(function () {
  var mq = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!mq) return;
  var apply = function () {
    document.querySelectorAll("video[autoplay]").forEach(function (v) {
      if (mq.matches) { v.pause(); v.removeAttribute("autoplay"); } else { v.play().catch(function () {}); }
    });
  };
  apply();
  if (mq.addEventListener) mq.addEventListener("change", apply);
})();

/* ---------- CSS page: positioning demo ---------- */
(function () {
  var box = document.getElementById("psBox");
  if (!box) return;
  var mode = document.getElementById("psMode"), top = document.getElementById("psTop"), left = document.getElementById("psLeft");
  var notes = {
    static: "static: the box stays in the normal flow and ignores top and left.",
    relative: "relative: the box moves from its normal place, but its old space is kept, so Box 3 does not move.",
    absolute: "absolute: the box leaves the flow and is placed from the stage's top-left corner. Box 3 moves up into the gap."
  };
  var render = function () {
    var m = mode.value;
    box.style.position = m;
    box.style.top = top.value + "px";
    box.style.left = left.value + "px";
    document.getElementById("psTopV").textContent = top.value;
    document.getElementById("psLeftV").textContent = left.value;
    document.getElementById("psNote").textContent = notes[m];
    document.getElementById("psCode").textContent = ".stage { position: relative; }\n#box2 {\n  position: " + m + ";\n  top: " + top.value + "px;\n  left: " + left.value + "px;" + (m === "static" ? "   /* ignored while static */" : "") + "\n}";
  };
  [mode, top, left].forEach(function (el) { el.addEventListener("input", render); el.addEventListener("change", render); });
  render();
})();

/* ---------- CSS page: transition and animation demos ---------- */
(function () {
  var ball = document.getElementById("trBall");
  if (!ball) return;
  var dur = document.getElementById("trDur"), ease = document.getElementById("trEase"), log = document.getElementById("trLog");
  var started = 0;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  var render = function () {
    document.getElementById("trDurV").textContent = dur.value;
    ball.style.transition = "transform " + dur.value + "ms " + ease.value + ", background-color " + dur.value + "ms " + ease.value;
    document.getElementById("trCode").textContent = ".ball {\n  transition: transform " + dur.value + "ms " + ease.value + ";\n}\n.ball.moved {\n  transform: translateX(220px) rotate(360deg);\n}";
  };
  var setDistance = function () {
    var track = ball.parentElement;
    ball.style.setProperty("--tr-distance", Math.max(0, track.clientWidth - 74) + "px");
  };
  dur.addEventListener("input", render);
  ease.addEventListener("change", render);
  window.addEventListener("resize", setDistance);
  document.getElementById("trPlay").addEventListener("click", function () {
    setDistance();
    started = performance.now();
    ball.classList.toggle("moved");
    var where = ball.classList.contains("moved") ? "to the right" : "back to the start";
    log.textContent = Number(dur.value) === 0
      ? "Duration is 0ms, so the change is instant: there is no transition and transitionend does not fire."
      : "Moving " + where + " over " + dur.value + "ms with " + ease.options[ease.selectedIndex].text + "...";
    if (reduceMotion && reduceMotion.matches) log.textContent += " Your system asks for reduced motion, so this site shortens every transition to almost 0ms.";
  });
  ball.addEventListener("transitionend", function (e) {
    if (e.propertyName !== "transform") return;
    log.textContent = "transitionend fired after " + Math.round(performance.now() - started) + "ms (duration set to " + dur.value + "ms, timing " + ease.options[ease.selectedIndex].text + ").";
  });
  render();

  var dot = document.getElementById("kfDot"), toggle = document.getElementById("kfToggle"), state = document.getElementById("kfState");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  toggle.addEventListener("click", function () {
    var on = dot.classList.toggle("running");
    toggle.textContent = on ? "Stop animation" : "Start animation";
    toggle.setAttribute("aria-pressed", on ? "true" : "false");
    state.textContent = !on ? "Stopped." : (reduce && reduce.matches
      ? "Running, but your system asks for reduced motion, so the animation is switched off."
      : "Running: pulse 1.2s ease-in-out infinite.");
  });
})();
