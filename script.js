/* =====================================================
   MIKEgpt — app.js
   Drop this next to index.html and style.css.
   Everything extra (chat bubbles, light theme, toasts,
   emoji picker) is injected from here, so your CSS file
   does not need to change.
   ===================================================== */
(() => {
  "use strict";

  /* ---------- 0. Helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const esc = (s) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const store = {
    get(k, fallback) {
      try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; }
      catch { return fallback; }
    },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };

  /* ---------- 1. Injected styles ---------- */
  const css = `
  :root[data-theme="light"]{
    --bg-primary:#f4f7ff; --bg-secondary:#ffffff; --bg-hover:#e6edff;
    --text-primary:#0b1224; --text-secondary:#53607a; --border-color:#c7d4f5;
  }
  html[data-theme="light"] body{background:radial-gradient(circle at top center,#e0e9ff 0%,#f4f7ff 80%)}
  html[data-theme="light"] .prompt-container{background:linear-gradient(180deg,rgba(244,247,255,0) 0%,rgba(244,247,255,.92) 40%)}
  body{transition:background .5s ease,color .3s ease}
  .sidebar,.prompt-form,.new-chat-btn,.theme-toggled-btn,.delete-btn{transition:background .4s ease,border-color .4s ease,color .3s ease,box-shadow .3s ease,transform .3s cubic-bezier(.4,0,.2,1)}

  /* chat area */
  .chat-area{flex:1;min-height:0;overflow-y:auto;scroll-behavior:smooth;padding:8px 0 130px;scrollbar-width:thin;scrollbar-color:var(--border-color) transparent}
  .chat-inner{max-width:980px;margin:0 auto;padding:0 20px;display:flex;flex-direction:column;gap:22px}
  .msg{display:flex;gap:14px;align-items:flex-start;animation:msgIn .45s cubic-bezier(.2,.8,.2,1) both}
  .msg.user{flex-direction:row-reverse}
  .msg .avatar{width:34px;height:34px;border-radius:50%;flex-shrink:0;display:grid;place-items:center;font-weight:600;font-size:.9rem;color:#fff;background:var(--accent-blue);overflow:hidden}
  .msg .avatar img{width:100%;height:100%;object-fit:cover}
  .msg .bubble{max-width:min(720px,80%);padding:12px 18px;border-radius:20px;line-height:1.6;font-size:1rem;word-wrap:break-word;overflow-wrap:anywhere}
  .msg.user .bubble{background:linear-gradient(135deg,#1d2fff,#3b82f6);color:#fff;border-bottom-right-radius:6px;box-shadow:0 6px 24px rgba(0,0,255,.25)}
  .msg.bot .bubble{background:var(--bg-secondary);border:1px solid var(--border-color);border-bottom-left-radius:6px}
  .bubble code{background:rgba(96,165,250,.18);padding:1px 6px;border-radius:6px;font-family:Consolas,monospace;font-size:.92em}
  .bubble pre{background:rgba(0,0,0,.35);color:#e2e8f0;padding:12px 14px;border-radius:12px;margin:8px 0;overflow-x:auto}
  .bubble pre code{background:none;padding:0}
  .bubble .chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px}
  .caret{display:inline-block;width:2px;height:1.05em;margin-left:2px;vertical-align:text-bottom;background:#60a5fa;animation:blink .8s steps(1) infinite}
  .dots{display:flex;gap:5px;padding:6px 2px}
  .dots i{width:8px;height:8px;border-radius:50%;background:#60a5fa;animation:bounce 1.2s ease-in-out infinite}
  .dots i:nth-child(2){animation-delay:.15s}.dots i:nth-child(3){animation-delay:.3s}

  /* header exit */
  .app-header{transition:opacity .45s ease,transform .45s cubic-bezier(.4,0,.2,1)}
  .app-header.leaving{opacity:0;transform:translateY(-24px) scale(.97)}

  /* generated images */
  .gen-img{display:block;max-width:min(100%,520px);border-radius:14px;margin:6px 0 4px}
  .gen-dl{display:inline-block;font-size:13px;margin:2px 0 8px;opacity:.85;color:inherit}
  .nav-item.mode-on{background:rgba(80,110,255,.22)}
  /* attachments */
  .attach-bar{display:flex;flex-wrap:wrap;gap:8px;max-width:980px;margin:0 auto 10px;padding:0 20px}
  .chip{display:inline-flex;align-items:center;gap:6px;background:var(--bg-secondary);border:1px solid var(--border-color);color:var(--text-primary);padding:5px 8px 5px 12px;border-radius:999px;font-size:.82rem;animation:pop .3s cubic-bezier(.2,.9,.3,1.4) both}
  .chip button{width:20px;height:20px;font-size:.9rem;color:var(--text-secondary)}
  /* attachment previews (like ChatGPT / Gemini) */
  .attach-bar{align-items:flex-end}
  .att-img{position:relative;width:78px;height:78px;border-radius:14px;overflow:hidden;border:1px solid var(--border-color);background:var(--bg-secondary);flex:none;cursor:zoom-in}
  .att-img img{width:100%;height:100%;object-fit:cover;display:block}
  .att-x{position:absolute;top:4px;right:4px;width:22px;height:22px;padding:0;border:none;border-radius:50%;background:rgba(0,0,0,.7);color:#fff;font-size:11px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
  .att-card{position:relative;display:flex;align-items:center;gap:10px;min-width:190px;max-width:270px;padding:8px 38px 8px 8px;border-radius:14px;border:1px solid var(--border-color);background:var(--bg-secondary);color:var(--text-primary)}
  .att-card .att-x{top:50%;right:8px;transform:translateY(-50%)}
  .att-ico{width:42px;height:42px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#fff;flex:none}
  .att-meta{min-width:0;display:flex;flex-direction:column;text-align:left}
  .att-name{font-size:.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .att-sub{font-size:.75rem;opacity:.7}
  .att-row{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px;align-items:flex-start}
  .msg-col{display:flex;flex-direction:column;gap:8px;min-width:0;max-width:min(720px,80%)}
  .msg.user .msg-col{align-items:flex-end}
  .msg.bot .msg-col{align-items:flex-start}
  .msg .msg-col .bubble{max-width:100%}
  .msg-col .att-row{margin:0;justify-content:flex-end}
  .msg.user .att-card{background:var(--bg-secondary);border:1px solid var(--border-color);color:var(--text-primary);padding-right:14px;min-width:210px}
  .msg.user .att-img{width:auto;height:auto;background:none;border:none;cursor:zoom-in}
  .msg.user .att-img img{width:auto;height:auto;max-width:min(300px,70vw);max-height:300px;border-radius:18px;border:1px solid var(--border-color);box-shadow:0 6px 22px rgba(0,0,0,.35)}
  .lightbox-bar{position:fixed;top:14px;right:16px;display:flex;gap:10px;z-index:10000}
  .lightbox-bar a,.lightbox-bar button{background:rgba(255,255,255,.14);color:#fff;border:none;border-radius:999px;padding:8px 16px;font-size:.9rem;cursor:pointer;text-decoration:none}
  .lightbox{position:fixed;inset:0;background:rgba(0,0,0,.88);display:flex;align-items:center;justify-content:center;z-index:9999;cursor:zoom-out}
  .lightbox img{max-width:92vw;max-height:92vh;border-radius:12px}
  .msg.user .chip{background:rgba(255,255,255,.18);border-color:transparent;color:#fff;padding:4px 12px}

  /* emoji picker */
  .emoji-picker{position:absolute;bottom:calc(100% + 14px);right:110px;width:300px;max-height:260px;overflow-y:auto;background:var(--bg-secondary);border:1px solid var(--border-color);border-radius:18px;padding:10px;display:grid;grid-template-columns:repeat(8,1fr);gap:2px;box-shadow:0 16px 48px rgba(0,0,0,.35);opacity:0;transform:translateY(10px) scale(.96);transform-origin:bottom right;pointer-events:none;transition:opacity .22s ease,transform .22s cubic-bezier(.2,.8,.2,1);z-index:30}
  .emoji-picker.open{opacity:1;transform:none;pointer-events:auto}
  .emoji-picker button{width:100%;aspect-ratio:1;font-size:1.25rem;border-radius:10px}
  .prompt-wrapper{position:relative}

  /* recent list */
  .recent-list{list-style:none;display:flex;flex-direction:column;gap:2px}
  .recent-item{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;border-radius:8px;color:var(--text-secondary);font-size:.92rem;cursor:pointer;transition:background .2s,color .2s;animation:msgIn .35s ease both}
  .recent-item span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .recent-item:hover{background:var(--bg-hover);color:var(--text-primary)}
  .recent-item.active{background:rgba(0,0,255,.18);color:var(--text-primary)}
  .recent-empty{padding:0 12px;font-size:.85rem;color:var(--text-secondary);opacity:.7}

  /* toast */
  .toast-host{position:fixed;top:20px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;z-index:100;pointer-events:none}
  .toast{background:var(--bg-secondary);color:var(--text-primary);border:1px solid var(--border-color);padding:10px 18px;border-radius:999px;font-size:.9rem;box-shadow:0 10px 30px rgba(0,0,0,.35);animation:toastIn .35s cubic-bezier(.2,.9,.3,1.2) both}
  .toast.out{animation:toastOut .3s ease both}

  /* ripple */
  .ripple{position:absolute;border-radius:50%;background:rgba(96,165,250,.45);transform:scale(0);animation:rip .6s ease-out forwards;pointer-events:none}
  button,.new-chat-btn{position:relative;overflow:hidden}

  /* confirm shake / clear */
  .chat-inner.clearing .msg{animation:msgOut .35s ease both}
  .shake{animation:shake .4s ease}
  .send-btn.ready{animation:pop .3s ease both}

  @keyframes msgIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
  @keyframes msgOut{to{opacity:0;transform:translateY(-10px) scale(.97)}}
  @keyframes blink{50%{opacity:0}}
  @keyframes bounce{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-6px);opacity:1}}
  @keyframes pop{from{transform:scale(.6);opacity:0}to{transform:scale(1);opacity:1}}
  @keyframes rip{to{transform:scale(4);opacity:0}}
  @keyframes toastIn{from{opacity:0;transform:translateY(-16px) scale(.95)}to{opacity:1;transform:none}}
  @keyframes toastOut{to{opacity:0;transform:translateY(-10px)}}
  @keyframes shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
  @media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}
  @media (max-width:768px){.emoji-picker{right:0;width:min(300px,92vw)}.msg-col{max-width:86%}}
  `;
  const styleEl = document.createElement("style");
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  /* ---------- 2. Elements ---------- */
  const container = $(".container");
  const header = $(".app-header");
  const form = $(".prompt-form");
  const input = $(".prompt-input");
  const sendBtn = $("#send-btn");
  const emojiBtn = $("#emoji-btn");
  const fileBtn = $("#add-file-btn");
  const themeBtn = $("#theme-toggled-btn");
  const deleteBtn = $("#delete-btn");
  const newChatBtn = $("#new-chat-btn");
  const wrapper = $(".prompt-wrapper");
  const recentBox = $(".recent-container");
  const logoSrc = $(".logo-img")?.getAttribute("src") || "";

  const chatArea = document.createElement("div");
  chatArea.className = "chat-area";
  const chatInner = document.createElement("div");
  chatInner.className = "chat-inner";
  chatArea.appendChild(chatInner);
  header.after(chatArea);

  const toastHost = document.createElement("div");
  toastHost.className = "toast-host";
  document.body.appendChild(toastHost);

  const attachBar = document.createElement("div");
  attachBar.className = "attach-bar";
  attachBar.hidden = true;
  $(".prompt-container").insertBefore(attachBar, wrapper);

  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.multiple = true;
  fileInput.hidden = true;
  document.body.appendChild(fileInput);

  /* ---------- 3. Toasts ---------- */
  function toast(text, ms = 2200) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = text;
    toastHost.appendChild(t);
    setTimeout(() => {
      t.classList.add("out");
      t.addEventListener("animationend", () => t.remove(), { once: true });
    }, ms);
  }

  /* ---------- 4. Ripple on every button ---------- */
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest("button, .new-chat-btn");
    if (!b || reduceMotion) return;
    const r = b.getBoundingClientRect();
    const size = Math.max(r.width, r.height);
    const dot = document.createElement("span");
    dot.className = "ripple";
    dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    b.appendChild(dot);
    dot.addEventListener("animationend", () => dot.remove());
  });

  /* ---------- 5. Theme ---------- */
  function applyTheme(mode) {
    document.documentElement.dataset.theme = mode;
    const icon = $("ion-icon", themeBtn);
    if (icon) icon.setAttribute("name", mode === "light" ? "moon" : "sunny");
    store.set("mikegpt-theme", mode);
  }
  applyTheme(store.get("mikegpt-theme", "dark"));
  themeBtn.addEventListener("click", () => {
    applyTheme(document.documentElement.dataset.theme === "light" ? "dark" : "light");
  });

  /* ---------- 6. Conversations ---------- */
  let user = store.get("mikegpt-user", null);
  // sessions from before passwords existed have no token: those people must sign up / log in once
  let legacySession = false;
  if (user && !user.token) {
    legacySession = true;
    user = null;
    try { localStorage.removeItem("mikegpt-user"); } catch {}
    document.documentElement.classList.remove("logged-in");
  }
  // every account has its OWN chat history (before, all accounts shared one list)
  const chatsKey = () => "mikegpt-chats:" + String(user?.email || "guest").trim().toLowerCase();
  // one time: chats saved by the old version go to the account that is logged in right now
  try {
    const old = localStorage.getItem("mikegpt-chats");
    if (old && user && !localStorage.getItem(chatsKey())) localStorage.setItem(chatsKey(), old);
    if (old && user) localStorage.removeItem("mikegpt-chats");
  } catch {}
  let chats = store.get(chatsKey(), []);
  let activeId = null;
  let busy = false;
  let runToken = 0; // lets us cancel an in-progress reply

  const recentList = document.createElement("ul");
  recentList.className = "recent-list";
  recentBox.appendChild(recentList);

  const activeChat = () => chats.find((c) => c.id === activeId);
  let synced = new Map();      // chat id -> what the database already has
  let syncTimer = null;
  const save = () => { store.set(chatsKey(), chats); queueSync(); };

  /* ---------- Recent list: three dots → Share / Rename / Pin / Delete ---------- */
  const renderedIds = new Set();   // so only NEW items play the slide-in animation
  let menuEl = null;

  // pinned chats first, then the rest (newest first)
  function sortedChats() {
    const all = [...chats].reverse();
    return [...all.filter((c) => c.pinned), ...all.filter((c) => !c.pinned)];
  }

  function renderRecent() {
    recentList.innerHTML = "";
    if (!chats.length) {
      const p = document.createElement("p");
      p.className = "recent-empty";
      p.textContent = "Your chats will show up here.";
      recentList.appendChild(p);
      return;
    }
    sortedChats().forEach((c) => {
      const li = document.createElement("li");
      li.className = "recent-item" + (c.id === activeId ? " active" : "") + (c.pinned ? " pinned" : "");
      li.dataset.id = c.id;
      if (renderedIds.has(c.id)) li.style.animation = "none";
      renderedIds.add(c.id);

      li.innerHTML =
        '<ion-icon class="pin-mark" name="pin"></ion-icon>' +
        '<span class="recent-title-text">' + esc(c.title) + "</span>" +
        '<button type="button" class="dots-btn" title="Options" aria-label="Chat options">' +
        '<ion-icon name="ellipsis-horizontal"></ion-icon></button>';

      const dots = $(".dots-btn", li);
      li.addEventListener("click", () => {
        if (li.classList.contains("editing")) return;
        openChat(c.id);
      });
      dots.addEventListener("click", (e) => { e.stopPropagation(); openMenu(c.id, dots); });
      li.addEventListener("contextmenu", (e) => { e.preventDefault(); openMenu(c.id, dots, e); });
      recentList.appendChild(li);
    });
  }

  function closeMenu() {
    if (!menuEl) return;
    const m = menuEl;
    menuEl = null;
    m.classList.remove("open");
    setTimeout(() => m.remove(), 180);
    $$(".recent-item.menu-open").forEach((x) => x.classList.remove("menu-open"));
  }

  function openMenu(id, anchor, evt) {
    if (menuEl && menuEl.dataset.id === id) return closeMenu();   // click the dots again = close
    closeMenu();
    const c = chats.find((x) => x.id === id);
    if (!c) return;

    const m = document.createElement("div");
    m.className = "chat-menu";
    m.dataset.id = id;
    m.setAttribute("role", "menu");

    const actions = {
      share: () => shareChat(id),
      rename: () => renameChat(id),
      pin: () => togglePin(id),
      delete: () => askDelete(id),
    };
    [
      ["share-social-outline", "Share", "share"],
      ["pencil-outline", "Rename", "rename"],
      [c.pinned ? "pin" : "pin-outline", c.pinned ? "Unpin chat" : "Pin chat", "pin"],
      ["trash-outline", "Delete", "delete", true],
    ].forEach(([icon, label, action, danger]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "menu-item" + (danger ? " danger" : "");
      b.setAttribute("role", "menuitem");
      b.innerHTML = '<ion-icon name="' + icon + '"></ion-icon><span>' + label + "</span>";
      b.addEventListener("click", (e) => { e.stopPropagation(); closeMenu(); actions[action](); });
      m.appendChild(b);
    });

    document.body.appendChild(m);
    anchor.closest(".recent-item").classList.add("menu-open");

    // position: under the dots (or at the cursor for right-click), kept inside the screen
    const r = anchor.getBoundingClientRect();
    const mw = m.offsetWidth, mh = m.offsetHeight;
    let x = evt ? evt.clientX : r.left;
    let y = evt ? evt.clientY : r.bottom + 6;
    if (x + mw > innerWidth - 8) x = innerWidth - mw - 8;
    if (y + mh > innerHeight - 8) y = Math.max(8, (evt ? evt.clientY : r.top) - mh - 6);
    m.style.left = x + "px";
    m.style.top = y + "px";

    menuEl = m;
    requestAnimationFrame(() => m.classList.add("open"));
  }

  document.addEventListener("click", (e) => { if (menuEl && !menuEl.contains(e.target)) closeMenu(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
  window.addEventListener("resize", closeMenu);
  $(".sidebar-middle")?.addEventListener("scroll", closeMenu);

  /* ----- Pin ----- */
  function togglePin(id) {
    const c = chats.find((x) => x.id === id);
    if (!c) return;
    c.pinned = !c.pinned;
    save();
    renderRecent();
    toast(c.pinned ? "Chat pinned 📌" : "Chat unpinned");
  }

  /* ----- Rename (inline, like ChatGPT) ----- */
  function renameChat(id) {
    const li = $('.recent-item[data-id="' + id + '"]');
    const c = chats.find((x) => x.id === id);
    if (!li || !c) return;

    const label = $(".recent-title-text", li);
    const field = document.createElement("input");
    field.className = "rename-input";
    field.value = c.title;
    field.maxLength = 60;
    li.classList.add("editing");
    label.replaceWith(field);
    field.focus();
    field.select();

    let done = false;
    const finish = (saveIt) => {
      if (done) return;
      done = true;
      const v = field.value.trim();
      if (saveIt && v && v !== c.title) { c.title = v; save(); toast("Chat renamed"); }
      renderRecent();
    };
    field.addEventListener("keydown", (e) => {
      e.stopPropagation();                       // don't trigger the global shortcuts
      if (e.key === "Enter") { e.preventDefault(); finish(true); }
      if (e.key === "Escape") { e.preventDefault(); finish(false); }
    });
    field.addEventListener("click", (e) => e.stopPropagation());
    field.addEventListener("blur", () => finish(true));
  }

  /* ----- Share (copies the conversation) ----- */
  async function shareChat(id) {
    const c = chats.find((x) => x.id === id);
    if (!c) return;
    const who = (m) => (m.role === "user" ? (user?.name || "You") : "MIKEgpt");
    const text = c.title + "\n\n" + c.messages.map((m) => who(m) + ": " + m.text).join("\n\n");
    try {
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) {
        await navigator.share({ title: c.title, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      toast("Chat copied to clipboard 📋");
    } catch (err) {
      if (err && err.name === "AbortError") return;      // user closed the share sheet
      const ta = document.createElement("textarea");      // fallback for older browsers
      ta.value = text;
      ta.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); toast("Chat copied to clipboard 📋"); }
      catch { toast("Couldn't copy the chat"); }
      ta.remove();
    }
  }

  /* ----- Delete (with confirmation dialog) ----- */
  function askDelete(id) {
    const c = chats.find((x) => x.id === id);
    if (!c) return;
    const ov = document.createElement("div");
    ov.className = "modal-overlay";
    ov.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true">' +
      "<h3>Delete chat?</h3><p>This will delete <strong></strong>.</p>" +
      '<div class="modal-actions"><button type="button" class="m-cancel">Cancel</button>' +
      '<button type="button" class="m-delete">Delete</button></div></div>';
    $("strong", ov).textContent = c.title;
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add("open"));

    const onKey = (e) => { if (e.key === "Escape") close(); };
    const close = () => {
      document.removeEventListener("keydown", onKey);
      ov.classList.remove("open");
      setTimeout(() => ov.remove(), 220);
    };
    document.addEventListener("keydown", onKey);
    ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
    $(".m-cancel", ov).addEventListener("click", close);
    $(".m-delete", ov).addEventListener("click", () => { close(); removeChat(id); });
    $(".m-delete", ov).focus();
  }

  function removeChat(id) {
    chats = chats.filter((c) => c.id !== id);
    save();
    if (activeId === id) newChat(); else renderRecent();
    toast("Chat deleted");
  }

  function showChatMode(on) {
    if (on) {
      if (header.style.display === "none") return;
      header.classList.add("leaving");
      setTimeout(() => (header.style.display = "none"), reduceMotion ? 0 : 420);
    } else {
      header.style.display = "";
      requestAnimationFrame(() => header.classList.remove("leaving"));
    }
  }

  function openChat(id) {
    runToken++;
    busy = false;
    activeId = id;
    chatInner.innerHTML = "";
    const c = activeChat();
    if (c) {
      c.messages.forEach((m) => addMessage(m.role, m.files?.length && String(m.text).startsWith("📎") ? "" : m.text, { instant: true, files: m.files }));
      showChatMode(true);
    }
    renderRecent();
    scrollDown(false);
  }

  function newChat() {
    runToken++;
    busy = false;
    activeId = null;
    chatInner.innerHTML = "";
    clearAttachments();
    showChatMode(false);
    renderRecent();
    input.value = "";
    input.focus();
  }

  /* ---------- 7. Messages ---------- */
  function format(text) {
    return String(text).split(/(```[\s\S]*?(?:```|$))/g).map((seg, i) => {
      if (i % 2) {                                   // a code block
        const m = seg.match(/^```(?:\w+)?\n?([\s\S]*?)(?:```)?$/);
        return "<pre><code>" + esc(m ? m[1] : seg) + "</code></pre>";
      }
      return esc(seg.replace(/^\n/, ""))
        .replace(/`([^`\n]+)`/g, "<code>$1</code>")
        .replace(/^#{1,6}\s+(.+)$/gm, "<strong>$1</strong>")
        .replace(/^[ \t]*[*-]\s+/gm, "• ")
        .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
        .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,:;!?]|$)/g, "$1<em>$2</em>")
        .replace(/\n/g, "<br>");
    }).join("");
  }

  function scrollDown(smooth = true) {
    chatArea.scrollTo({ top: chatArea.scrollHeight, behavior: smooth && !reduceMotion ? "smooth" : "auto" });
  }

  function addMessage(role, text, opts = {}) {
    const el = document.createElement("div");
    el.className = `msg ${role}`;
    if (opts.instant) el.style.animation = "none";

    const av = document.createElement("div");
    av.className = "avatar";
    if (role === "bot" && logoSrc) av.innerHTML = `<img src="${logoSrc}" alt="">`;
    else av.textContent = role === "bot" ? "AI" : (user?.name?.[0] || "M").toUpperCase();

    const col = document.createElement("div");
    col.className = "msg-col";

    if (opts.files?.length) {
      const row = document.createElement("div");
      row.className = "att-row";
      opts.files.forEach((f) => row.appendChild(attachmentView(typeof f === "string" ? { name: f } : f)));
      col.appendChild(row);
    }

    const bubble = document.createElement("div");
    bubble.className = "bubble";
    const body = document.createElement("div");
    body.className = "body";
    if (text !== null) body.innerHTML = format(text);
    bubble.appendChild(body);
    if (!(role === "user" && opts.files?.length && !String(text || "").trim())) col.appendChild(bubble);   // only files: no empty bubble

    el.append(av, col);
    chatInner.appendChild(el);
    if (!opts.instant) scrollDown();
    return { el, body };
  }

  async function typeInto(body, text, token) {
    if (reduceMotion) { body.innerHTML = format(text); return; }
    const caret = '<span class="caret"></span>';
    let i = 0;
    while (i < text.length) {
      if (token !== runToken) return false;
      // vary speed: pause a bit longer on punctuation for a natural feel
      const ch = text[i];
      i += 1 + (Math.random() > 0.6 ? 1 : 0);
      body.innerHTML = format(text.slice(0, i)) + caret;
      if (i % 12 < 2) scrollDown(false);
      await sleep(/[.!?]/.test(ch) ? 110 : /[,;:]/.test(ch) ? 60 : 16);
    }
    body.innerHTML = format(text);
    return true;
  }

    /* ---------- 8. The "brain": connects to YOUR backend ----------
     POST http://localhost:3000/api/chat   body: { message: "..." }
     your server.js must answer with:      { reply: "..." }
  ------------------------------------------------------------- */
  /* Where is the server?
     Put the address of your ONLINE server here (the one on Render). Nothing else in the code needs to change.
     The page tries, in this order: its own address, then http://localhost:3000 (only when you test on your own computer),
     then this online address. */
  // Where is your ONLINE server? One place: config.js (or, for a quick test, add  ?api=https://your-server.onrender.com  to the website address)
  const qsApi = new URLSearchParams(location.search).get("api");
  try {
    if (qsApi === "reset") localStorage.removeItem("mikegpt-api");
    else if (/^https?:\/\//i.test(qsApi || "")) localStorage.setItem("mikegpt-api", qsApi.replace(/\/+$/, ""));
  } catch {}
  const BACKEND_URL = (localStorage.getItem("mikegpt-api") || window.MIKEGPT_BACKEND_URL || "https://mikegpt-backend.onrender.com").replace(/\/+$/, "");

  let API = "";
  let apiFound = false;
  let serverOld = "";          // address of a server that answers but is an OLD version (no accounts)
  let localDown = false;       // testing on your own computer and nothing runs on localhost:3000
  // "new" = a server with accounts, "old" = answers but is out of date, "" = no answer
  async function probe(base) {
    try {
      const r = await fetch(base + "/api/health", { cache: "no-store" });
      if (!r.ok) return "";
      const j = await r.json();
      return j.ok === true ? (j.auth ? "new" : "old") : "";
    } catch { return ""; }
  }
  async function pickAPI() {
    if (apiFound) return;
    const onMyComputer = location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    const tries = onMyComputer ? ["", "http://localhost:3000", BACKEND_URL] : ["", BACKEND_URL];
    let oldBase = null;
    serverOld = "";
    for (const base of tries) {
      if (base === "" && location.protocol === "file:") continue;
      const kind = await probe(base);
      if (base === "http://localhost:3000") localDown = kind === "";
      if (kind === "new") { API = base; apiFound = true; return; }
      if (kind === "old" && oldBase === null) oldBase = base;
    }
    if (oldBase !== null) { API = oldBase; serverOld = oldBase || location.origin; return; }
    API = BACKEND_URL;                       // nothing answered: the next request shows the error message
  }
  // a clear sentence for the person who runs the site when the server is out of date
  function serverProblem() {
    if (!serverOld) return "";
    let m = "The MIKEgpt server at " + serverOld + " is an old version, so it cannot create accounts or log people in.";
    if (localDown) m += " No server is running on your computer: open the backend folder and run   node server.js";
    else if (/onrender\.com/.test(serverOld)) m += " Upload the new backend files to GitHub (server.js, db.js, files.js, package.json) and wait until Render says Live.";
    else m += " Replace server.js, db.js, files.js and package.json, then restart it.";
    return m;
  }

  /* ---------- attachment previews ---------- */
  function fileExt(name) { return (String(name).split(".").pop() || "").toLowerCase(); }
  function fmtSize(n) { return !n ? "" : n < 1024 ? n + " B" : n < 1048576 ? Math.round(n / 1024) + " KB" : (n / 1048576).toFixed(1) + " MB"; }
  function fileColor(ext) {
    if (ext === "pdf") return "#e5484d";
    if (["doc", "docx", "odt", "txt", "md", "rtf"].includes(ext)) return "#2b6cd9";
    if (["xls", "xlsx", "csv", "tsv"].includes(ext)) return "#1f9d55";
    if (["ppt", "pptx"].includes(ext)) return "#e8590c";
    if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) return "#6b7280";
    if (["mp4", "mov", "webm", "avi", "mkv", "mpeg", "mpg"].includes(ext)) return "#8b5cf6";
    if (["mp3", "wav", "ogg", "flac", "m4a", "aac"].includes(ext)) return "#d946ef";
    if (["js", "ts", "py", "java", "c", "cpp", "html", "css", "json", "xml", "sql"].includes(ext)) return "#334155";
    return "#64748b";
  }
  function openLightbox(src, name) {
    const box = document.createElement("div");
    box.className = "lightbox";
    box.innerHTML = '<img alt="" src="' + src + '"><div class="lightbox-bar"><a download="' + esc(name || "image") + '" href="' + src + '">⬇ Download</a><button type="button">✕ Close</button></div>';
    const close = () => { box.remove(); document.removeEventListener("keydown", onKey); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    box.addEventListener("click", (e) => { if (!e.target.closest(".lightbox-bar a")) close(); });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(box);
  }
  // meta = { name, size, type, url?, thumb? }; onRemove adds the little X button
  function attachmentView(meta, onRemove) {
    const src = meta.url || meta.thumb || "";
    const ext = fileExt(meta.name);
    const isImg = (/^image\//.test(meta.type || "") || ["jpg", "jpeg", "png", "webp", "gif", "bmp", "avif"].includes(ext)) && src;
    const el = document.createElement("div");
    if (isImg) {
      el.className = "att-img";
      el.title = meta.name;
      el.innerHTML = '<img alt="' + esc(meta.name) + '" src="' + src + '">';
      el.addEventListener("click", () => openLightbox(src, meta.name));
    } else {
      el.className = "att-card";
      el.innerHTML = '<div class="att-ico" style="background:' + fileColor(ext) + '">' + esc((ext || "file").slice(0, 4).toUpperCase()) + '</div>' +
        '<div class="att-meta"><span class="att-name">' + esc(meta.name) + '</span><span class="att-sub">' + esc([ext ? ext.toUpperCase() : "File", fmtSize(meta.size)].filter(Boolean).join(" · ")) + '</span></div>';
    }
    if (onRemove) {
      const x = document.createElement("button");
      x.type = "button";
      x.className = "att-x";
      x.textContent = "✕";
      x.title = "Remove";
      x.addEventListener("click", (e) => { e.stopPropagation(); onRemove(); });
      el.appendChild(x);
    }
    return el;
  }
  function makeThumb(file) {                       // small picture saved with the chat so it is still visible after a reload
    return new Promise((resolve) => {
      if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return resolve("");
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 160 / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * k));
        c.height = Math.max(1, Math.round(img.height * k));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", 0.6));
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(""); };
      img.src = url;
    });
  }

  // big camera photos are made smaller first: faster upload, same result for the AI
  async function shrinkImage(f) {
    if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 1.2 * 1024 * 1024) return f;
    try {
      const bmp = await createImageBitmap(f);
      const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * k);
      c.height = Math.round(bmp.height * k);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));
      if (blob && blob.size < f.size) return new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
    } catch {}
    return f;
  }

  const readFile = async (orig) => {
    const f = await shrinkImage(orig);
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve({ name: f.name, mime: f.type || "", data: String(r.result).split(",")[1] || "" });
      r.onerror = () => reject(r.error);
      r.readAsDataURL(f);
    });
  };

  const SERVER_DOWN = "⚠️ I can't reach the MIKEgpt server right now. It may be waking up: wait about a minute and try again.";

  const authHeaders = () => ({ "Content-Type": "application/json", ...(user && user.token ? { Authorization: "Bearer " + user.token } : {}) });

  async function getReply(text, files = []) {
    try {
      // earlier messages of this chat, so the AI remembers the conversation
      const chat = activeChat();
      const history = chat
        ? chat.messages.slice(0, -1).slice(-20)
            .filter((m) => m.text && !m.text.startsWith("⚠️"))   // never send old error messages to the AI
            .map((m) => ({ role: m.role === "user" ? "user" : "model", text: m.text }))
        : [];

      await pickAPI();
      const payload = await Promise.all(files.map(readFile));   // the files travel with the message
      const res = await fetch(API + "/api/chat", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ message: text, history, files: payload, chatId: chat ? chat.id : "" }),
      });

      let data = {};
      try { data = await res.json(); } catch {}

      if (!res.ok) {
        if (res.status === 401) setTimeout(() => forceRelogin("Your session ended. Please log in again."), 2500);
        return "⚠️ " + (data.error || "The server answered with an error (" + res.status + ").");
      }
      const reply = data.reply || data.response || data.text || data.answer || data.message;
      return reply
        ? String(reply)
        : "⚠️ The server answered but sent no text. Make sure server.js ends with res.json({ reply: ... }).";
    } catch (err) {
      console.error("MIKEgpt request failed:", err);
      return /fetch|network|load failed/i.test(String(err && err.message)) ? SERVER_DOWN : "⚠️ Could not send your message: " + ((err && err.message) || err);
    }
  }

  /* ---------- Image generation ---------- */
  let imageMode = false;
  const looksLikeImageRequest = (t) =>
    /^\/(image|img)\b/i.test(t) ||
    /\b(generate|create|make|draw|paint|design|render)\b.{0,40}\b(image|picture|photo|logo|illustration|drawing|wallpaper|poster|icon)\b/i.test(t) ||
    /\b(g[ée]n[èe]re|cr[ée]e|dessine|fais|fabrique)\b.{0,40}\b(image|photo|logo|illustration|dessin|affiche)\b/i.test(t);

  async function getImage(prompt, files = []) {
    try {
      await pickAPI();
      const payload = await Promise.all(files.filter((f) => /^image\//.test(f.type)).map(readFile));
      const res = await fetch(API + "/api/image", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ prompt: prompt.replace(/^\/(image|img)\s*/i, ""), files: payload }),
      });
      let data = {};
      try { data = await res.json(); } catch {}
      if (!res.ok) {
        if (res.status === 401) setTimeout(() => forceRelogin("Your session ended. Please log in again."), 2500);
        return { error: "⚠️ " + (data.error || "The server could not make the image (" + res.status + ").") };
      }
      return data.image ? { image: data.image, text: data.text || "" } : { error: "⚠️ No image came back. Try describing it differently." };
    } catch (err) {
      console.error("MIKEgpt image request failed:", err);
      return { error: /fetch|network|load failed/i.test(String(err && err.message)) ? SERVER_DOWN : "⚠️ Could not send your request: " + ((err && err.message) || err) };
    }
  }

  /* ---------- Thinking robot (drawn with code: no image file needed) ---------- */
  const thinkStyle = document.createElement("style");
  thinkStyle.textContent = `
  .thinking, .thought { display: flex; align-items: center; gap: 12px; }
  .thought {
    margin-bottom: 10px; padding-bottom: 10px;
    border-bottom: 1px dashed var(--border-color);
    color: var(--text-secondary); font-size: .88rem;
  }
  .think-text { display: flex; flex-direction: column; line-height: 1.25; }
  .think-label { font-size: .98rem; font-weight: 500; transition: opacity .18s ease, transform .18s ease; }
  .think-label.swap { opacity: 0; transform: translateY(4px); }
  .think-time { font-size: .75rem; min-height: 1em; color: var(--text-secondary); opacity: .75; }
  .shimmer {
    background: linear-gradient(90deg, var(--text-secondary) 0%, var(--text-secondary) 35%, #60a5fa 50%, var(--text-secondary) 65%, var(--text-secondary) 100%);
    background-size: 250% 100%;
    -webkit-background-clip: text; background-clip: text;
    -webkit-text-fill-color: transparent;
    animation: shimmer 2s linear infinite;
  }
  @keyframes shimmer { from { background-position: 150% 0; } to { background-position: -150% 0; } }

  /* the robot */
  .rb { --s: 70px; width: var(--s); aspect-ratio: 250 / 164; flex-shrink: 0; display: block;
        transform-origin: 50% 92%; filter: drop-shadow(0 0 6px rgba(59,130,246,.45)); }
  .rb svg { width: 100%; height: 100%; display: block; overflow: visible; }
  .thought .rb { --s: 32px; }

  .rb[data-state="think"] { animation: rbTilt 4.2s ease-in-out infinite, rbGlow 2s ease-in-out infinite alternate; }
  .rb[data-state="talk"]  { animation: rbNod .55s ease-in-out infinite alternate, rbGlow 1.2s ease-in-out infinite alternate; }

  .rb-eye { transform-box: fill-box; transform-origin: center; animation: rbBlink 4.2s infinite; }
  .rb[data-state="idle"] .rb-eye { animation-duration: 5.5s; }
  .rb[data-state="think"] .rb-eyes { animation: rbLook 4.2s ease-in-out infinite; }

  .rb-ball { transform-box: fill-box; transform-origin: center; }
  .rb[data-state="think"] .rb-ball { animation: rbBall .9s ease-in-out infinite alternate; }
  .rb[data-state="think"] .rb-ball.r { animation-delay: .45s; }

  .rb-talk { opacity: 0; transform-box: fill-box; transform-origin: center; }
  .rb[data-state="talk"] .rb-talk { opacity: 1; animation: rbTalk .26s ease-in-out infinite alternate, rbTalkW .7s ease-in-out infinite alternate; }
  .rb[data-state="talk"] .rb-smile { opacity: 0; }

  @keyframes rbTilt {
    0%   { transform: rotate(0deg)  translate(0, 0); }
    15%  { transform: rotate(-7deg) translate(-2%, -3%); }
    35%  { transform: rotate(5deg)  translate(2%, -5%); }
    55%  { transform: rotate(-3deg) translate(-1%, -1%); }
    75%  { transform: rotate(6deg)  translate(2%, -4%); }
    100% { transform: rotate(0deg)  translate(0, 0); }
  }
  @keyframes rbNod  { from { transform: rotate(-1.5deg) translateY(0); } to { transform: rotate(1.5deg) translateY(-3%); } }
  @keyframes rbGlow { from { filter: drop-shadow(0 0 4px rgba(59,130,246,.3)); } to { filter: drop-shadow(0 0 13px rgba(59,130,246,.8)); } }
  @keyframes rbBlink {
    0%, 37% { transform: scaleY(1); } 39% { transform: scaleY(.08); } 41%, 80% { transform: scaleY(1); }
    82% { transform: scaleY(.08); } 84%, 100% { transform: scaleY(1); }
  }
  @keyframes rbLook {
    0%, 100% { transform: translate(0, 0); } 15% { transform: translate(-7px, -2px); }
    35% { transform: translate(8px, -3px); } 55% { transform: translate(-3px, 1px); } 75% { transform: translate(7px, 0); }
  }
  @keyframes rbBall { from { fill: #0e74e4; transform: scale(1); } to { fill: #7ff0ff; transform: scale(1.3); } }
  @keyframes rbTalk  { from { transform: scaleY(.2); } to { transform: scaleY(1); } }
  @keyframes rbTalkW { from { scale: 1 1; } to { scale: .72 1; } }

  @media (prefers-reduced-motion: reduce) {
    .rb, .rb * { animation: none !important; }
    .shimmer { -webkit-text-fill-color: currentColor; background: none; }
  }
  `;
  document.head.appendChild(thinkStyle);

  const ROBOT_SVG = `
  <svg viewBox="0 0 250 164" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g stroke="#0e74e4" stroke-width="6" stroke-linecap="round">
      <line x1="28" y1="22" x2="30" y2="78"/><line x1="222" y1="22" x2="220" y2="78"/>
    </g>
    <circle class="rb-ball l" cx="28" cy="15" r="11" fill="#0e74e4"/>
    <circle class="rb-ball r" cx="222" cy="15" r="11" fill="#0e74e4"/>
    <rect x="3" y="80" width="34" height="58" rx="17" fill="#1a7fe8" stroke="#0b62c4" stroke-width="5"/>
    <rect x="11" y="91" width="14" height="36" rx="7" fill="#4aa3f5"/>
    <rect x="213" y="80" width="34" height="58" rx="17" fill="#1a7fe8" stroke="#0b62c4" stroke-width="5"/>
    <rect x="225" y="91" width="14" height="36" rx="7" fill="#4aa3f5"/>
    <ellipse cx="125" cy="96" rx="92" ry="66" fill="#ffffff" stroke="#0b64c8" stroke-width="6"/>
    <path d="M196 50 C226 82 216 132 164 150 C206 128 210 84 190 52 Z" fill="#d9e6f9"/>
    <rect x="88" y="20" width="74" height="22" rx="9" fill="#ffffff" stroke="#0b64c8" stroke-width="5"/>
    <rect x="44" y="52" width="162" height="88" rx="42" fill="#0c66d4"/>
    <path d="M64 72 Q82 58 114 58" fill="none" stroke="#3f95f0" stroke-width="5" stroke-linecap="round" opacity=".55"/>
    <g class="rb-eyes">
      <g transform="translate(90 88)"><g class="rb-eye">
        <circle r="16" fill="#5ee7ff" opacity=".28"/><circle r="11.5" fill="#8df0ff"/><circle r="5.8" fill="#ffffff"/>
      </g></g>
      <g transform="translate(160 88)"><g class="rb-eye">
        <circle r="16" fill="#5ee7ff" opacity=".28"/><circle r="11.5" fill="#8df0ff"/><circle r="5.8" fill="#ffffff"/>
      </g></g>
    </g>
    <path class="rb-smile" d="M104 114 Q125 131 146 114" fill="none" stroke="#6fdcff" stroke-width="5.5" stroke-linecap="round"/>
    <ellipse class="rb-talk" cx="125" cy="119" rx="13" ry="9" fill="#6fdcff"/>
  </svg>`;

  /* states: "think" (waiting), "talk" (while the answer is being written), "idle" (done) */
  const robotHTML = (state) => '<div class="rb" data-state="' + state + '">' + ROBOT_SVG + "</div>";
  function setHeadState(slot, state) {
    const rb = slot.querySelector(".rb");
    if (rb) rb.setAttribute("data-state", state);
  }

  const THINK_PHRASES = [
    "Thinking",
    "Reading your message",
    "Looking for the best answer",
    "Putting it all together",
  ];

  // shows the thinking robot + a changing label inside `slot`
  function startThinking(slot) {
    slot.innerHTML =
      '<div class="thinking">' + robotHTML("think") +
      '<div class="think-text"><span class="think-label shimmer">' + THINK_PHRASES[0] + "</span>" +
      '<span class="think-time"></span></div></div>';

    const label = $(".think-label", slot);
    const timeEl = $(".think-time", slot);
    const t0 = performance.now();
    let i = 0;

    const clock = setInterval(() => {
      const s = Math.floor((performance.now() - t0) / 1000);
      timeEl.textContent = s >= 2 ? s + "s" : "";
    }, 500);

    const rotate = setInterval(() => {
      i = (i + 1) % THINK_PHRASES.length;
      label.classList.add("swap");
      setTimeout(() => { label.textContent = THINK_PHRASES[i]; label.classList.remove("swap"); }, 180);
    }, 2400);

    return {
      stop() {                                   // returns how many seconds it thought
        clearInterval(clock);
        clearInterval(rotate);
        return Math.max(1, Math.round((performance.now() - t0) / 1000));
      },
    };
  }

  // the answer is ready: the robot starts "talking" and the label becomes "Thought for Ns"
  function finishThinking(slot, seconds) {
    slot.innerHTML = '<div class="thought">' + robotHTML("talk") + "<span>Thought for " + seconds + "s</span></div>";
  }

  /* ---------- 9. Sending ---------- */
  let attachments = [];

  async function send(text) {
    if (busy) return;
    text = text.trim();
    if (!text && !attachments.length) {
      form.classList.remove("shake");
      void form.offsetWidth;
      form.classList.add("shake");
      return;
    }

    // start a conversation if needed
    if (!activeChat()) {
      const c = { id: uid(), title: (text || attachments[0].name).slice(0, 36), messages: [], created: Date.now() };
      chats.push(c);
      activeId = c.id;
      showChatMode(true);
      renderRecent();
    }
    const chat = activeChat();
    const files = attachments.map((f) => ({ name: f.name, size: f.size, type: f.type, url: f._url || "" }));
    const sendFiles = attachments.slice();          // real File objects (clearAttachments empties the list)

    addMessage("user", text, { files });
    const userMsg = { role: "user", text: text || files.map((f) => "📎 " + f.name).join(", ") };
    if (files.length) userMsg.files = files.map((f) => ({ name: f.name, size: f.size, type: f.type }));
    chat.messages.push(userMsg);
    save();
    if (files.length) Promise.all(sendFiles.map(makeThumb)).then((th) => { userMsg.files.forEach((m, i) => { if (th[i]) m.thumb = th[i]; }); save(); });
    input.value = "";
    clearAttachments();
    updateSendState();

    busy = true;
    const token = ++runToken;

    const bot = addMessage("bot", null);
    const thinkSlot = document.createElement("div");
    const answerSlot = document.createElement("div");
    bot.body.append(thinkSlot, answerSlot);
    const thinking = startThinking(thinkSlot);   // head starts moving + blinking
    scrollDown(false);

    let reply;
    let image = null;
    try {
      const wantsAnalysis = sendFiles.length > 0 &&
        /\b(describe|explain|what|who|where|read|summari[sz]e|analy[sz]e|translate|extract|d[ée]cris|explique|r[ée]sume|traduis|lis)\b/i.test(text);
      if (text && !wantsAnalysis && (imageMode || looksLikeImageRequest(text))) {
        if (imageMode) setImageMode(false, true);                  // one picture per click, like ChatGPT
        const r = await getImage(text, sendFiles);
        if (r.image) { image = r.image; reply = r.text || ""; } else reply = r.error;
      } else {
        reply = await getReply(text, sendFiles);
      }
    }
    catch { reply = "Something went wrong reaching the server. Check your connection and try again."; }

    if (token !== runToken) { thinking.stop(); return; } // chat was reset meanwhile
    finishThinking(thinkSlot, thinking.stop());           // robot starts talking
    if (image) {
      const wrap = document.createElement("div");
      wrap.innerHTML = '<img class="gen-img" alt="Generated image" src="' + image + '"><a class="gen-dl" download="mikegpt-image.png" href="' + image + '">⬇ Download image</a>';
      bot.body.insertBefore(wrap, answerSlot);
      wrap.querySelector("img").addEventListener("load", () => scrollDown(false));
    }
    const finished = await typeInto(answerSlot, reply, token);
    setHeadState(thinkSlot, "idle");                      // robot calms down when the answer is written
    if (finished === false) return;

    chat.messages.push({ role: "bot", text: image ? "🖼️ [Generated image] " + reply : reply });
    save();
    busy = false;
    scrollDown();
    input.focus();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    send(input.value);
  });

  function updateSendState() {
    const ready = input.value.trim().length > 0 || attachments.length > 0;
    sendBtn.style.opacity = ready ? "1" : ".45";
    sendBtn.style.transform = ready ? "scale(1)" : "scale(.9)";
  }
  input.addEventListener("input", updateSendState);
  updateSendState();

  /* ---------- Generate Images switch (sidebar) ---------- */
  const imageNav = document.querySelectorAll(".sidebar-nav .nav-item")[0];
  const defaultPlaceholder = input.placeholder;
  function setImageMode(on, quiet) {
    imageMode = on;
    imageNav?.classList.toggle("mode-on", on);
    input.placeholder = on ? "Describe the image you want…" : defaultPlaceholder;
    if (!quiet) toast(on ? "Image mode ON: describe the image you want" : "Image mode OFF");
  }
  imageNav?.addEventListener("click", (e) => { e.preventDefault(); setImageMode(!imageMode); input.focus(); });

  /* ---------- 10. Attachments ---------- */
  function renderAttachments() {
    attachBar.innerHTML = "";
    attachBar.hidden = !attachments.length;
    attachments.forEach((f, i) => {
      if (!f._url && /^image\//.test(f.type)) f._url = URL.createObjectURL(f);
      attachBar.appendChild(attachmentView(
        { name: f.name, size: f.size, type: f.type, url: f._url || "" },
        () => { if (f._url) URL.revokeObjectURL(f._url); attachments.splice(i, 1); renderAttachments(); updateSendState(); }
      ));
    });
  }
  function clearAttachments() { attachments = []; renderAttachments(); }

  fileBtn.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    const max = 25 * 1024 * 1024;
    [...fileInput.files].forEach((f) => {
      if (f.size > max) return toast(`${f.name} is over 25 MB`);
      attachments.push(f);
    });
    fileInput.value = "";
    renderAttachments();
    updateSendState();
  });

  // drag & drop files anywhere
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    if (!e.dataTransfer?.files?.length) return;
    attachments.push(...e.dataTransfer.files);
    renderAttachments();
    updateSendState();
    toast("File added");
  });

  /* ---------- 11. Emoji picker ---------- */
  const emojis = "😀 😁 😂 🤣 😊 😍 😘 😎 🤩 🥳 😇 🙂 😉 😋 🤔 🤗 😴 😅 😭 😡 🥺 😱 🤯 🙄 👍 👎 👏 🙌 🙏 💪 👋 ✌️ 🔥 ✨ 🎉 💯 ❤️ 💙 💜 🖤 🚀 💡 📚 💻 🎧 🎮 ☕ 🍕 🌍 🌙 ⭐ 🌈 🐱 🐶 🦁 🇸🇳".split(" ");
  const picker = document.createElement("div");
  picker.className = "emoji-picker";
  emojis.forEach((em) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = em;
    b.addEventListener("click", () => {
      const s = input.selectionStart ?? input.value.length;
      const e = input.selectionEnd ?? input.value.length;
      input.value = input.value.slice(0, s) + em + input.value.slice(e);
      input.focus();
      input.setSelectionRange(s + em.length, s + em.length);
      updateSendState();
    });
    picker.appendChild(b);
  });
  wrapper.appendChild(picker);

  emojiBtn.addEventListener("click", (e) => { e.stopPropagation(); picker.classList.toggle("open"); });
  document.addEventListener("click", (e) => {
    if (!picker.contains(e.target)) picker.classList.remove("open");
  });

  /* ---------- 12. Delete / new chat / nav ---------- */
  let deleteArmed = false;
  deleteBtn.addEventListener("click", async () => {
    if (!activeChat()) return toast("There's no conversation to delete");
    if (!deleteArmed) {
      deleteArmed = true;
      toast("Click delete again to confirm", 2500);
      deleteBtn.style.color = "#f87171";
      setTimeout(() => { deleteArmed = false; deleteBtn.style.color = ""; }, 2500);
      return;
    }
    deleteArmed = false;
    deleteBtn.style.color = "";
    runToken++;
    chatInner.classList.add("clearing");
    await sleep(reduceMotion ? 0 : 350);
    chats = chats.filter((c) => c.id !== activeId);
    save();
    chatInner.classList.remove("clearing");
    newChat();
    toast("Conversation deleted");
  });

  newChatBtn.addEventListener("click", newChat);

  $$(".nav-item").forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      toast(`${$("span", a).textContent} is coming soon ✨`);
    })
  );

  /* ---------- 13. Keyboard shortcuts ---------- */
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); newChat(); }
    if (e.key === "Escape") picker.classList.remove("open");
    if (e.key === "/" && document.activeElement !== input) { e.preventDefault(); input.focus(); }
  });

  /* ---------- 14. Soft parallax glow on the heading ---------- */
  if (!reduceMotion) {
    window.addEventListener("pointermove", (e) => {
      const x = (e.clientX / innerWidth - 0.5) * 10;
      const y = (e.clientY / innerHeight - 0.5) * 6;
      header.style.translate = `${x}px ${y}px`;
    }, { passive: true });
  }

  /* ---------- Saved chats in the database (PostgreSQL, through the server) ---------- */
  // ids the server had the last time, so a chat deleted on another device is not brought back
  const syncKey = () => "mikegpt-synced:" + String(user?.email || "guest").trim().toLowerCase();

  function chatPayload(c) {
    return {
      title: c.title || "",
      pinned: c.pinned ? 1 : 0,
      created: c.created || 0,
      messages: c.messages.map((m) => ({
        role: m.role,
        text: m.text || "",
        ...(m.files && m.files.length ? { files: m.files.map((f) => (typeof f === "string" ? f : { name: f.name, size: f.size, type: f.type, ...(f.thumb ? { thumb: f.thumb } : {}) })) } : {}),
      })),
    };
  }
  const fromServer = (c) => ({ id: c.id, title: c.title, pinned: !!c.pinned, created: c.created, messages: c.messages });

  async function syncChats() {
    if (!user || !user.token) return;
    await pickAPI();
    for (const c of [...chats]) {
      const json = JSON.stringify(chatPayload(c));
      if (synced.get(c.id) === json) continue;
      try {
        const r = await fetch(API + "/api/chats/" + encodeURIComponent(c.id), { method: "PUT", headers: authHeaders(), body: json });
        if (r.ok) synced.set(c.id, json);
        else if (r.status === 401) return;
      } catch { return; }                                   // offline: tried again at the next change
    }
    for (const id of [...synced.keys()]) {
      if (chats.some((c) => c.id === id)) continue;
      try {
        const r = await fetch(API + "/api/chats/" + encodeURIComponent(id), { method: "DELETE", headers: authHeaders() });
        if (r.ok || r.status === 404) synced.delete(id);
      } catch { return; }
    }
    store.set(syncKey(), [...synced.keys()]);
  }
  function queueSync() {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { syncChats().catch(() => {}); }, 700);
  }

  // bring this account's chats from the database (new device, other browser...) and send up the ones only this browser has
  async function pullChats() {
    if (!user || !user.token) return;
    const mine = user.email;
    try {
      await pickAPI();
      const r = await fetch(API + "/api/chats", { headers: authHeaders() });
      if (!r.ok) return;
      const remote = (await r.json()).chats || [];
      if (!user || user.email !== mine) return;             // logged out / switched account while waiting
      const remoteIds = new Set(remote.map((c) => c.id));
      const known = new Set(store.get(syncKey(), []));
      const byId = new Map(chats.map((c) => [c.id, c]));
      const localOnly = chats.filter((c) => !remoteIds.has(c.id) && !known.has(c.id));       // made before the database, or offline
      localOnly.forEach((c, i) => { if (!c.created) c.created = Date.now() - (localOnly.length - i) * 1000; });
      const fromDb = remote.map((c) => (c.id === activeId && byId.has(c.id) ? byId.get(c.id) : fromServer(c)));
      chats = [...fromDb, ...localOnly].sort((a, b) => (a.created || 0) - (b.created || 0));
      synced = new Map(remote.map((c) => [c.id, JSON.stringify(chatPayload(fromServer(c)))]));
      store.set(chatsKey(), chats);
      store.set(syncKey(), [...synced.keys()]);
      if (activeId && !chats.some((c) => c.id === activeId) && !busy) newChat(); else renderRecent();
      queueSync();                                          // sends localOnly
    } catch {}
  }

  /* ---------- 15. Sign up / Login / logout ---------- */
  const gate = $(".gate");
  const appLayout = $(".app-layout");
  const authBox = $("#auth-box");
  const authMsg = $("#auth-msg");
  const loginForm = $("#login-form");
  const signupForm = $("#signup-form");
  const loginBtn = $("#login-btn");
  const signupBtn = $("#signup-btn");
  const resendBtn = $("#resend-btn");
  const headingEl = $(".heading");
  const accountName = $(".account-name");
  const accountAvatar = $(".account-avatar");

  function applyUser() {
    const name = user?.name || "";
    accountName.textContent = name || "My Account";
    accountAvatar.textContent = (name[0] || "M").toUpperCase();
    headingEl.textContent = name ? `Hello, ${name.split(" ")[0]}` : "Hello, my friend";
  }

  function showMsg(text, kind) {
    authMsg.textContent = text || "";
    authMsg.className = "auth-msg" + (kind ? " " + kind : "");
  }

  function setMode(mode) {
    authBox.dataset.mode = mode;
    $$(".auth-tabs .tab").forEach((t) => t.classList.toggle("active", t.dataset.mode === mode));
    $(".auth-tabs").hidden = false;
    loginForm.hidden = mode !== "login";
    signupForm.hidden = mode !== "signup";
    verifyForm.hidden = true;
    clearInterval(cooldownTimer);
    showMsg("");
  }
  $$(".auth-tabs .tab").forEach((t) => t.addEventListener("click", () => {
    setMode(t.dataset.mode);
    (t.dataset.mode === "login" ? $("#login-email") : $("#signup-first")).focus();
  }));

  // eye buttons: closed eye = password hidden, open eye = password visible (works for every password field)
  const EYE_CLOSED = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
  const EYE_OPEN = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  $$(".icon.eye").forEach((eye) => {
    const toggle = () => {
      const f = document.getElementById(eye.dataset.for);
      const show = f.type === "password";
      f.type = show ? "text" : "password";
      eye.innerHTML = show ? EYE_OPEN : EYE_CLOSED;
      eye.setAttribute("aria-label", show ? "Hide password" : "Show password");
    };
    eye.addEventListener("click", toggle);
    eye.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
  });

  // "Don't have an account? Sign up" / "Already have an account? Sign in"
  $$(".switch-link .link-btn").forEach((b) => b.addEventListener("click", () => {
    setMode(b.dataset.mode);
    (b.dataset.mode === "login" ? $("#login-email") : $("#signup-first")).focus();
  }));

  async function authFetch(route, body) {
    await pickAPI();
    if (serverOld) throw new Error(serverProblem());
    let res;
    try {
      res = await fetch(API + route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    } catch {
      throw new Error("I can't reach the MIKEgpt server right now. It may be waking up: wait about a minute and try again.");
    }
    let data = {};
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      const msg = res.status === 404 && !data.error
        ? "The server at " + (API || location.origin) + " does not know this page (404). It is probably an old version: update the server files and restart it."
        : data.error || "Something went wrong (" + res.status + "). Please try again.";
      throw Object.assign(new Error(msg), { status: res.status, data });
    }
    return data;
  }

  // disables the button while waiting; tells the user if the server is slow to wake up
  async function withBusy(btn, label, job) {
    const old = btn.textContent;
    btn.disabled = true;
    btn.textContent = label;
    const t = setTimeout(() => showMsg("The server is waking up… this can take up to a minute.", ""), 6000);
    try { return await job(); }
    finally { clearTimeout(t); btn.disabled = false; btn.textContent = old; }
  }

  // country code + number -> +221771234567 (a number typed with + or 00 is taken as it is)
  function buildPhone(code, raw) {
    let v = String(raw || "").replace(/[\s().-]/g, "");
    if (v.startsWith("00")) v = "+" + v.slice(2);
    if (!v.startsWith("+")) v = code + v.replace(/^0+/, "");
    return /^\+\d{8,15}$/.test(v) ? v : "";
  }

  /* ----- confirm your email: the code we sent ----- */
  const verifyForm = $("#verify-form");
  const verifyBtn = $("#verify-btn");
  let verifyEmail = "";
  let cooldownTimer = null;

  // the "Send it again" button waits 60 seconds so nobody sends it ten times in a row
  function startCooldown(seconds = 60) {
    clearInterval(cooldownTimer);
    let left = seconds;
    resendBtn.disabled = true;
    resendBtn.textContent = `Send it again (${left})`;
    cooldownTimer = setInterval(() => {
      left--;
      if (left <= 0) { clearInterval(cooldownTimer); resendBtn.disabled = false; resendBtn.textContent = "Did not get it? Send it again"; }
      else resendBtn.textContent = `Send it again (${left})`;
    }, 1000);
  }

  function showVerify(email, emailSent = true, message = "") {
    verifyEmail = email;
    $("#done-email").textContent = email;
    $("#done-note").textContent = emailSent === false
      ? "⚠️ Email sending is not switched on yet on this server, so no email was sent. Ask the owner of the site."
      : "Open your inbox (look in the Spam folder too) and type the code here.";
    $(".auth-tabs").hidden = true;
    loginForm.hidden = true;
    signupForm.hidden = true;
    verifyForm.hidden = false;
    $("#verify-code").value = "";
    showMsg(message, message ? "ok" : "");
    startCooldown(60);
    $("#verify-code").focus();
  }

  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const firstName = $("#signup-first").value.trim();
    const lastName = $("#signup-last").value.trim();
    const email = $("#signup-email").value.trim();
    const phone = buildPhone($("#signup-code").value, $("#signup-phone").value);
    const password = $("#signup-password").value;
    const confirm = $("#signup-confirm").value;
    if (!firstName || !lastName || !email) return;
    if (!phone) { showMsg("Please enter a valid phone number (digits only, without the country code).", "error"); $("#signup-phone").focus(); return; }
    if (password.length < 8) { showMsg("Your password must have at least 8 characters.", "error"); $("#signup-password").focus(); return; }
    if (password !== confirm) { showMsg("The two passwords are not the same.", "error"); $("#signup-confirm").focus(); return; }
    showMsg("");
    try {
      const d = await withBusy(signupBtn, "Creating…", () => authFetch("/api/auth/signup", { firstName, lastName, email, phone, password, confirm }));
      if (d.token) { await enterApp(d); toast("Your account is ready. Welcome! 🎉", 4000); }   // like the template: straight in
      else showVerify(email, d.emailSent);                                                    // only when the server asks for an e-mailed code
    } catch (err) {
      if (err.status === 409) {                            // already has an account: go to login
        setMode("login");
        $("#login-email").value = email;
        $("#login-password").focus();
      }
      showMsg(err.message, "error");
    }
  });

  verifyForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = $("#verify-code").value.trim();
    if (!code) return;
    showMsg("");
    try {
      const d = await withBusy(verifyBtn, "Checking…", () => authFetch("/api/auth/verify", { email: verifyEmail, code }));
      verifyForm.hidden = true;
      await enterApp(d);
      toast("Your email is confirmed. Welcome! 🎉", 4000);
    } catch (err) { showMsg(err.message, "error"); $("#verify-code").select(); }
  });

  resendBtn.addEventListener("click", async () => {
    resendBtn.disabled = true;
    try {
      await authFetch("/api/auth/forgot", { email: verifyEmail });
      showMsg("Sent again! Check your inbox and the Spam folder. Use the newest code.", "ok");
      startCooldown(60);
    } catch (err) { showMsg(err.message, "error"); resendBtn.disabled = false; }
  });

  $("#verify-back").addEventListener("click", () => {
    const email = verifyEmail;
    setMode("login");
    $("#login-email").value = email;
    $("#login-password").focus();
  });

  $("#forgot-btn").addEventListener("click", async () => {
    const email = $("#login-email").value.trim();
    if (!email) { showMsg("Type your email above first, then click here again.", "error"); $("#login-email").focus(); return; }
    showMsg("");
    try {
      const d = await authFetch("/api/auth/forgot", { email });
      if (d.needsVerification) { showVerify(email, d.emailSent, "You never confirmed this email. We sent you a new code."); return; }
      showMsg(d.emailSent === false ? "Email sending is not switched on yet on this server." : "Done! If this email has an account, a new password was sent to " + email + ". Check your inbox and the Spam folder.", d.emailSent === false ? "error" : "ok");
    } catch (err) { showMsg(err.message, "error"); }
  });

  // everything that happens after a successful login (password, code, Google or Apple)
  async function enterApp(d) {
    user = { id: d.id, name: d.name, email: d.email, token: d.token };
    store.set("mikegpt-user", user);
    synced = new Map();
    chats = store.get(chatsKey(), []);   // this account's chats on this browser; the database ones are added right after
    newChat();
    $("#login-password").value = "";

    await sleep(reduceMotion ? 0 : 300);
    gate.classList.add("leaving");
    await sleep(reduceMotion ? 0 : 450);

    document.documentElement.classList.add("logged-in");
    gate.classList.remove("leaving");
    applyUser();
    renderRecent();
    appLayout.classList.add("enter");
    setTimeout(() => appLayout.classList.remove("enter"), 700);

    toast(`Welcome, ${d.name.split(" ")[0]}! 👋`);
    input.focus();
    pullChats();
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("#login-email").value.trim();
    const password = $("#login-password").value;
    if (!email || !password) return;
    showMsg("");
    let d;
    try { d = await withBusy(loginBtn, "Signing in…", () => authFetch("/api/auth/login", { email, password })); }
    catch (err) {
      if (err.data && err.data.needsVerification) { showVerify(email, true, "Please confirm your email first. Type the code we sent you, or send it again."); return; }
      showMsg(err.message, "error");
      return;
    }
    await enterApp(d);
  });

  // an old red error message disappears as soon as the person starts correcting
  [loginForm, signupForm, verifyForm].forEach((f) => f.addEventListener("input", () => { if (authMsg.classList.contains("error")) showMsg(""); }));

  /* ----- Continue with Google / Apple ----- */
  const welcomeToast = (d) => { if (d.newAccount) setTimeout(() => toast(d.emailSent === false ? "Account created. We could not send the password email: use “Forgot your password?” if you want one." : "We also emailed you a password, so you can log in with your email too. 📧", 7000), 1500); };
  async function socialSignIn(route, body) {
    showMsg("");
    try { const d = await authFetch(route, body); await enterApp(d); welcomeToast(d); }
    catch (err) { showMsg(err.message, "error"); }
  }
  const loadScript = (src) => new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.src = src;
    el.async = true;
    el.onload = resolve;
    el.onerror = reject;
    document.head.appendChild(el);
  });
  const showProvider = (name) => { $$('.social-btn[data-provider="' + name + '"]').forEach((b) => (b.hidden = false)); $$(".social-wrap").forEach((w) => (w.hidden = false)); };

  let socialStarted = false;
  async function setupSocial() {
    if (socialStarted) return;
    socialStarted = true;
    let cfg = {};
    try { await pickAPI(); cfg = await (await fetch(API + "/api/config")).json(); } catch { socialStarted = false; return; }
    if (cfg.googleClientId) {
      try {
        await loadScript("https://accounts.google.com/gsi/client");
        const client = google.accounts.oauth2.initTokenClient({
          client_id: cfg.googleClientId,
          scope: "openid email profile",
          callback: (r) => { if (r && r.access_token) socialSignIn("/api/auth/google", { accessToken: r.access_token }); },
          error_callback: () => {},                             // the window was closed
        });
        $$('.social-btn[data-provider="google"]').forEach((b) => b.addEventListener("click", () => client.requestAccessToken()));
        showProvider("google");
      } catch {}
    }
    if (cfg.appleClientId) {
      try {
        await loadScript("https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js");
        AppleID.auth.init({ clientId: cfg.appleClientId, scope: "name email", redirectURI: cfg.appleRedirectUri || location.origin, usePopup: true });
        $$('.social-btn[data-provider="apple"]').forEach((b) => b.addEventListener("click", async () => {
          try {
            const r = await AppleID.auth.signIn();
            const n = r.user && r.user.name ? { firstName: r.user.name.firstName, lastName: r.user.name.lastName } : undefined;
            socialSignIn("/api/auth/apple", { idToken: r.authorization.id_token, user: n });
          } catch {}                                            // the window was closed
        }));
        showProvider("apple");
      } catch {}
    }
  }

  // back to the login card (logout, or a session that ended)
  function forceRelogin(message) {
    try { localStorage.removeItem("mikegpt-user"); } catch {}
    user = null;
    chats = [];                          // nothing of the previous account stays on screen
    synced = new Map();
    newChat();
    loginForm.reset();
    document.documentElement.classList.remove("logged-in");
    applyUser();
    setMode("login");
    setupSocial();                       // the buttons are set up even if the page was opened already logged in
    if (message) showMsg(message, "error");
  }

  let logoutArmed = false;
  $(".account-profile")?.addEventListener("click", () => {
    if (!logoutArmed) {
      logoutArmed = true;
      toast("Click again to log out", 2500);
      setTimeout(() => (logoutArmed = false), 2500);
      return;
    }
    logoutArmed = false;
    forceRelogin();
  });

  /* ---------- Phones and tablets: the chat list opens from a menu button ---------- */
  (function mobileNav() {
    const layout = $(".app-layout");
    const side = $(".sidebar");
    if (!layout || !side) return;
    const BARS = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>';
    const PLUS = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
    const bar = document.createElement("div");
    bar.className = "mobile-bar";
    bar.innerHTML = '<button type="button" class="menu-btn" id="menu-btn" aria-label="Open the chat list">' + BARS + '</button><span class="mobile-title">MIKEgpt</span><button type="button" class="menu-btn" id="mobile-new" aria-label="New chat">' + PLUS + '</button>';
    const back = document.createElement("div");
    back.className = "drawer-backdrop";
    layout.prepend(bar);
    layout.appendChild(back);
    const setOpen = (open) => layout.classList.toggle("nav-open", open);
    $("#menu-btn").addEventListener("click", () => setOpen(!layout.classList.contains("nav-open")));
    back.addEventListener("click", () => setOpen(false));
    $("#mobile-new").addEventListener("click", () => { const b = $("#new-chat-btn"); if (b) b.click(); setOpen(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
    // choosing a chat, "New chat" or "Generate Images" closes the list (but not the 3-dots menu or renaming)
    side.addEventListener("click", (e) => {
      if (e.target.closest(".dots-btn, .rename-input, .account-profile")) return;
      if (e.target.closest(".recent-item, .new-chat-btn, .nav-item")) setOpen(false);
    });
    // a wide screen again (rotating a tablet): make sure nothing stays "open"
    window.matchMedia("(min-width: 861px)").addEventListener("change", (m) => { if (m.matches) setOpen(false); });
  })();

  /* ---------- 16. Boot ---------- */
  applyUser();
  renderRecent();
  if (user) { input.focus(); pullChats(); }
  else {
    setMode("login");
    setupSocial();
    if (legacySession) showMsg("We added passwords to protect your account. Please sign up (or log in) to continue. Your old chats stay with the same email.", "ok");
  }
})();