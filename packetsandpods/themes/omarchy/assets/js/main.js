(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  const clock = $("#clock");
  const tick = () => {
    clock.textContent = new Date().toLocaleString("en-GB", { weekday: "long", hour: "2-digit", minute: "2-digit" });
  };
  tick();
  setInterval(tick, 10000);

  /* overlays */
  const open = (id) => {
    $$("dialog[open]").forEach((d) => d.close());
    const d = $("#" + id);
    d.showModal();
    if (id === "launcher") { $("#q").value = ""; search(); $("#q").focus(); }
    if (id === "themes") $(`[data-set-theme="${document.documentElement.dataset.theme}"]`, d)?.focus();
  };
  $$("[data-open]").forEach((b) => b.addEventListener("click", () => open(b.dataset.open)));
  $$("dialog").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d || d.id === "lightbox") d.close(); }));

  $$("[data-set-theme]").forEach((b) => b.addEventListener("click", () => {
    document.documentElement.dataset.theme = b.dataset.setTheme;
    try { localStorage.setItem("omarchy-theme", b.dataset.setTheme); } catch {}
    $("#themes").close();
  }));

  /* search */
  let index;
  let hit = 0;
  const results = $("#results");
  const mark = () => $$("a", results).forEach((a, i) => {
    a.classList.toggle("selected", i === hit);
    if (i === hit) a.scrollIntoView({ block: "nearest" });
  });
  const note = (text) => {
    const li = document.createElement("li");
    li.className = "none";
    li.textContent = text;
    results.replaceChildren(li);
  };
  async function search() {
    try {
      index ??= fetch($("#launcher").dataset.index).then((r) => { if (!r.ok) throw r; return r.json(); });
      const docs = await index;
      const words = $("#q").value.toLowerCase().split(/\s+/).filter(Boolean);
      const found = docs
        .map((d) => {
          const title = d.title.toLowerCase();
          const rest = (d.tags.join(" ") + " " + d.text).toLowerCase();
          const ok = words.every((w) => title.includes(w) || rest.includes(w));
          return ok ? { d, score: words.filter((w) => title.includes(w)).length } : null;
        })
        .filter(Boolean)
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);
      if (!found.length) return note("no results");
      results.replaceChildren(...found.map(({ d }) => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = d.url;
        a.textContent = d.title;
        li.append(a);
        return li;
      }));
      hit = 0;
      mark();
    } catch {
      index = undefined;
      note("search index unavailable");
    }
  }
  $("#q").addEventListener("input", search);

  /* arrows inside overlays */
  $$(".overlay").forEach((d) => d.addEventListener("keydown", (e) => {
    const down = e.key === "ArrowDown" || (e.ctrlKey && e.key === "n") || (d.id === "themes" && e.key === "j");
    const up = e.key === "ArrowUp" || (e.ctrlKey && e.key === "p") || (d.id === "themes" && e.key === "k");
    const items = $$(".menu a, .menu button", d);
    if ((down || up) && items.length) {
      e.preventDefault();
      if (d.id === "launcher") { hit = (hit + (down ? 1 : -1) + items.length) % items.length; mark(); }
      else {
        const i = items.indexOf(document.activeElement);
        items[(i + (down ? 1 : -1) + items.length) % items.length].focus();
      }
    } else if (e.key === "Enter" && d.id === "launcher") {
      e.preventDefault();
      items[hit]?.click();
    }
  }));

  /* global keys */
  let lastG = 0;
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "k") { e.preventDefault(); return open("launcher"); }
    if (e.ctrlKey || e.metaKey || e.altKey || $("dialog[open]") || e.target.closest("input, textarea, select, [contenteditable]")) return;

    const items = $$("[data-item]");
    const at = items.indexOf(document.activeElement);
    const move = (step) => {
      if (!items.length) return window.scrollBy({ top: step * 120 });
      const next = items[at < 0 ? 0 : Math.max(0, Math.min(items.length - 1, at + step))];
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: "center" });
    };

    if (e.key === "j") move(1);
    else if (e.key === "k") move(-1);
    else if (e.key === "h") history.back();
    else if (e.key === "G") window.scrollTo({ top: document.body.scrollHeight });
    else if (e.key === "g") {
      if (Date.now() - lastG < 500) window.scrollTo({ top: 0 });
      lastG = Date.now();
    }
    else if (e.key === "/") { e.preventDefault(); open("launcher"); }
    else if (e.key === "t") { e.preventDefault(); open("themes"); }
    else if (e.key === "?") open("help");
    else if (/^[1-9]$/.test(e.key)) $(`[data-ws="${e.key}"]`)?.click();
  });

  /* code copy buttons */
  $$(".highlight").forEach((block) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "copy";
    b.textContent = "copy";
    b.addEventListener("click", async () => {
      const code = $$("code", block).pop();
      try { await navigator.clipboard.writeText(code.textContent); b.textContent = "copied"; }
      catch { b.textContent = "failed"; }
      setTimeout(() => (b.textContent = "copy"), 1500);
    });
    block.append(b);
  });

  $$(".zoom").forEach((img) => img.addEventListener("click", () => {
    const big = $("#lightbox img");
    big.src = img.src;
    big.alt = img.alt;
    $("#lightbox").showModal();
  }));

  const progress = $("#progress");
  if (progress) {
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      progress.textContent = (max > 0 ? Math.min(100, Math.round((scrollY / max) * 100)) : 100) + "%";
    };
    addEventListener("scroll", update, { passive: true });
    update();
  }

  const path = $("#path");
  if (path) path.textContent = location.pathname;

  /* seasonal pixel snow: "MM-DD MM-DD seconds" on <html data-snow> */
  const snow = document.documentElement.dataset.snow;
  if (snow && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const [from, until, secs] = snow.split(" ");
    const d = new Date();
    const today = String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const inSeason = from <= until ? today >= from && today <= until : today >= from || today <= until;
    let seen = false;
    try { seen = !!sessionStorage.getItem("omarchy-snow"); } catch {}
    if (inSeason && !seen) {
      try { sessionStorage.setItem("omarchy-snow", "1"); } catch {}
      letItSnow((Number(secs) || 10) * 1000);
    }
  }

  function letItSnow(ms) {
    const shapes = [
      ["1"], ["1"], ["11", "11"],
      ["010", "111", "010"],
      ["10101", "01110", "11011", "01110", "10101"],
    ];
    const c = document.createElement("canvas");
    c.className = "snow";
    c.setAttribute("aria-hidden", "true");
    document.body.append(c);
    const ctx = c.getContext("2d");
    const resize = () => { c.width = innerWidth; c.height = innerHeight; };
    resize();
    addEventListener("resize", resize);

    const flakes = [];
    let last = performance.now();
    const stopAt = last + ms;
    let due = 0;
    const frame = (now) => {
      const dt = Math.min(50, now - last) / 1000;
      last = now;
      if (now < stopAt) {
        due += dt * Math.max(8, innerWidth / 40);
        for (; due >= 1; due--) {
          const shape = shapes[(Math.random() * shapes.length) | 0];
          const px = 2 + ((Math.random() * 2) | 0);
          flakes.push({ shape, px, x: Math.random() * innerWidth, y: -shape.length * px,
            vy: 45 + Math.random() * 70, phase: Math.random() * 6, alpha: 0.45 + Math.random() * 0.55 });
        }
      }
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--fg");
      for (let i = flakes.length - 1; i >= 0; i--) {
        const f = flakes[i];
        f.y += f.vy * dt;
        if (f.y > c.height) { flakes.splice(i, 1); continue; }
        const x = Math.round((f.x + Math.sin(f.y / 45 + f.phase) * 14) / f.px) * f.px;
        const y = Math.round(f.y / f.px) * f.px;
        ctx.globalAlpha = f.alpha;
        f.shape.forEach((row, r) => {
          for (let k = 0; k < row.length; k++) if (row[k] === "1") ctx.fillRect(x + k * f.px, y + r * f.px, f.px, f.px);
        });
      }
      if (now < stopAt || flakes.length) requestAnimationFrame(frame);
      else { c.remove(); removeEventListener("resize", resize); }
    };
    requestAnimationFrame(frame);
  }
})();
