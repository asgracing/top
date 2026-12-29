// Loaded with the hidden game. Only opening it starts a request.
const endpoint = "https://auth.asgracing.ru/v1/garland";

async function request(token, body) {
  const response = await fetch(endpoint, {
    credentials: "include", cache: "no-store", signal: AbortSignal.timeout(2500),
    ...(body && {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
      body: JSON.stringify(body)
    })
  });
  if (!response.ok) throw new Error("Start board unavailable");
  return response.json();
}

export function startBoard(dialog, formatTime, ru, calm) {
  const panel = document.createElement("section");
  panel.className = "asg-grid-times";
  const words = ru ? {
    title: "Лучшие старты", pilot: "Пилот", time: "Реакция", count: "Попытки",
    guest: "Войдите через Steam, чтобы попасть в рейтинг.",
    missing: "Для участия нужен профиль пилота ASG.",
    empty: "Пока нет результатов", loading: "Загрузка…",
    offline: "Рейтинг недоступен. Попытка только на этом устройстве.",
    you: "Вы"
  } : {
    title: "Fastest starts", pilot: "Driver", time: "Reaction", count: "Attempts",
    guest: "Sign in with Steam to join the standings.",
    missing: "An ASG driver profile is required.",
    empty: "No times yet", loading: "Loading…",
    offline: "Standings unavailable. This run is local only.",
    you: "You"
  };
  panel.innerHTML = `<header><strong>${words.title}</strong><span>TOP 10</span></header>
    <table><thead><tr><th>#</th><th>${words.pilot}</th><th>${words.time}</th><th>${words.count}</th></tr></thead>
    <tbody></tbody></table><p role="status"></p>`;
  dialog.append(panel);
  const rows = panel.querySelector("tbody");
  const note = panel.querySelector("p");
  let previous;
  let sequence = 0;
  let attempt;
  let pending = Promise.resolve();

  function show(board) {
    const mine = board.rows.find(row => row.mine);
    rows.replaceChildren();
    for (const entry of board.rows) {
      const row = rows.insertRow();
      row.insertCell().textContent = entry.place ?? "–";
      const name = row.insertCell();
      name.textContent = entry.name || words.pilot;
      name.title = name.textContent;
      row.insertCell().textContent = entry.best == null ? "—" : formatTime(entry.best);
      row.insertCell().textContent = entry.attempts;
      if (entry.mine) {
        row.className = "is-mine";
        row.setAttribute("aria-current", "true");
        name.title += " · " + words.you;
        if (!entry.place || entry.place > 10) row.classList.add("is-outside");
        if (entry.place && previous > entry.place && !calm.matches) {
          row.animate([{ transform: "translateY(24px)", opacity: .35 }, { transform: "none", opacity: 1 }], 420);
        }
      }
    }
    previous = mine?.place;
    const info = board.csrf_token ? "" : board.signed ? words.missing : words.guest;
    note.textContent = [board.rows.length ? "" : words.empty, info].filter(Boolean).join(" · ");
  }

  return {
    async begin() {
      const id = ++sequence;
      attempt = undefined;
      if (!rows.children.length) note.textContent = words.loading;
      // Finish a rapid retry in order, even on a slow connection.
      await pending;
      if (id !== sequence) return;
      try {
        const board = await request();
        if (id !== sequence) return;
        show(board);
        const token = board.csrf_token;
        if (!token) return;
        const { ticket, delay } = await request(token, { start: true });
        if (id !== sequence) return;
        attempt = { ticket, token };
        return delay;
      } catch {
        if (id === sequence) note.textContent = words.offline;
      }
    },
    finish(ms) {
      if (!attempt) return;
      const id = sequence;
      const { ticket, token } = attempt;
      attempt = undefined;
      pending = request(token, { ticket, ms: ms ?? null }).then(board => {
        if (sequence === id) show(board);
      }).catch(() => {
        if (sequence === id) note.textContent = words.offline;
      });
    },
    close() {
      sequence++;
      attempt = previous = undefined;
      rows.replaceChildren();
    }
  };
}
