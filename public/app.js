// Enkel testklient för API:t.
// Visar hur en frontend använder JWT och Socket.IO.

// Sparar information som används i testpanelen.
const state = {
  token: sessionStorage.getItem("token"),
  user: JSON.parse(sessionStorage.getItem("user") || "null"),
  rooms: [],
  socket: null,
};

// Hämtar ett HTML-element med hjälp av dess CSS-selektor.
const $ = (selector) => document.querySelector(selector);

// Visar ett meddelande i testpanelen.
function showMessage(text, type = "success") {
  const message = $("#message");
  message.textContent = text;
  message.className = `message is-${type}`;
}

// Gemensam funktion för alla API-anrop.
// Skickar med JWT-token och hanterar svar och fel.
async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Något gick fel");
  return data;
}

// Skapar ett HTML-element utan att tolka texten som HTML.
// Detta minskar risken för att skadlig HTML körs.
function el(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

// Skapar en knapp och kopplar en funktion till klicket.
function button(text, onClick, extraClass = "") {
  const btn = el("button", text, `button button--small ${extraClass}`);
  btn.type = "button";
  btn.addEventListener("click", onClick);
  return btn;
}

// Formaterar datum och tid så att de visas på svenska.
function formatTime(iso) {
  return new Date(iso).toLocaleString("sv-SE", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

// Anpassar en ISO-tid till formatet som ett datetime-local-fält kräver.
function toInputValue(iso) {
  const date = new Date(iso);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

/* ---------- Inloggning ---------- */

// Hanterar när användaren skickar in registrerings- eller inloggningsformuläret.
$("#auth-form").addEventListener("submit", async (event) => {
  event.preventDefault();

  // Kontrollerar om användaren vill registrera sig eller logga in.
  const action = event.submitter.dataset.action;

  // Hämtar användarnamn och lösenord från formuläret.
  const credentials = {
    username: $("#username").value,
    password: $("#password").value,
  };

  try {
    // Om användaren registrerar sig skapas först ett nytt konto.
    if (action === "register") {
      await api("/register", { method: "POST", body: credentials });
      showMessage("Kontot skapades – loggar in …");
    }

    // Loggar in användaren och hämtar JWT-token och användarinformation.
    const { token, user } = await api("/login", {
      method: "POST",
      body: credentials,
    });

    // Sparar inloggningsinformationen i projektets tillstånd.
    state.token = token;
    state.user = user;

    // Sparar informationen i webbläsarens sessionStorage.
    sessionStorage.setItem("token", token);
    sessionStorage.setItem("user", JSON.stringify(user));

    showMessage(`Välkommen ${user.username}!`);

    // Startar testpanelen efter lyckad inloggning.
    startApp();
  } catch (err) {
    // Visar felmeddelande om registreringen eller inloggningen misslyckas.
    showMessage(err.message, "error");
  }
});

// Hanterar utloggning.
$("#logout-button").addEventListener("click", () => {
  sessionStorage.clear();
  state.socket?.disconnect();
  location.reload();
});

/* ---------- Rum ---------- */

// Hämtar alla rum från backend och visar dem i testpanelen.
async function loadRooms() {
  state.rooms = await api("/rooms");

  const list = $("#room-list");
  const select = $("#booking-room");

  // Rensar tidigare rum innan den nya listan visas.
  list.replaceChildren();
  select.replaceChildren();

  for (const room of state.rooms) {
    const typeText =
      room.type === "conference" ? "Konferensrum" : "Arbetsplats";
    const item = el("li");

    item.append(
      el("span", `${room.name} · ${typeText} · ${room.capacity} pers.`),
    );

    // Administratörer får knappar för att ändra och ta bort rum.
    if (state.user.role === "Admin") {
      const actions = el("div", "", "actions");

      actions.append(
        button("Ändra", () => editRoom(room)),
        button("Ta bort", () => deleteRoom(room), "button--danger"),
      );

      item.append(actions);
    }

    list.append(item);

    // Lägger till rummet som ett val i bokningsformuläret.
    const option = el("option", room.name);
    option.value = room._id;
    select.append(option);
  }
}

// Fyller i formuläret med information om ett rum som ska ändras.
function editRoom(room) {
  $("#room-id").value = room._id;
  $("#room-name").value = room.name;
  $("#room-capacity").value = room.capacity;
  $("#room-type").value = room.type;
  $("#room-form-title").textContent = `Ändra ${room.name}`;
  $("#room-cancel").hidden = false;
}

// Återställer formuläret för rum.
function resetRoomForm() {
  $("#room-form").reset();
  $("#room-id").value = "";
  $("#room-form-title").textContent = "Nytt rum";
  $("#room-cancel").hidden = true;
}

// Avbryter ändringen av ett rum och återställer formuläret.
$("#room-cancel").addEventListener("click", resetRoomForm);

// Hanterar formuläret för att skapa eller ändra ett rum.
$("#room-form").addEventListener("submit", async (event) => {
  event.preventDefault();

  const id = $("#room-id").value;

  // Hämtar rummets information från formuläret.
  const body = {
    name: $("#room-name").value,
    capacity: Number($("#room-capacity").value),
    type: $("#room-type").value,
  };

  try {
    // Om ett ID finns uppdateras ett befintligt rum.
    // Annars skapas ett nytt rum.
    const result = id
      ? await api(`/rooms/${id}`, { method: "PUT", body })
      : await api("/rooms", { method: "POST", body });

    showMessage(result.message);
    resetRoomForm();
    await loadRooms();
  } catch (err) {
    showMessage(err.message, "error");
  }
});

// Tar bort ett rum efter att användaren har bekräftat.
async function deleteRoom(room) {
  if (!confirm(`Ta bort ${room.name} och alla dess bokningar?`)) return;

  try {
    const result = await api(`/rooms/${room._id}`, { method: "DELETE" });

    showMessage(result.message);

    // Uppdaterar både rumslistan och bokningslistan.
    await Promise.all([loadRooms(), loadBookings()]);
  } catch (err) {
    showMessage(err.message, "error");
  }
}

/* ---------- Bokningar ---------- */

// Hämtar bokningar från backend och visar dem i testpanelen.
async function loadBookings() {
  const bookings = await api("/bookings");
  const list = $("#booking-list");

  list.replaceChildren();

  if (bookings.length === 0) {
    list.append(el("li", "Inga bokningar än."));
  }

  for (const booking of bookings) {
    const roomName = booking.roomId?.name ?? "Borttaget rum";

    let text = `${roomName}: ${formatTime(booking.startTime)} – ${formatTime(booking.endTime)}`;

    // Administratörer ser även användarnamnet för varje bokning.
    if (state.user.role === "Admin") {
      text += ` (${booking.userId?.username ?? "okänd"})`;
    }

    const item = el("li");
    const actions = el("div", "", "actions");

    actions.append(
      button("Ändra", () => editBooking(booking)),
      button("Ta bort", () => deleteBooking(booking), "button--danger"),
    );

    item.append(el("span", text), actions);
    list.append(item);
  }
}

// Fyller i formuläret med information om bokningen som ska ändras.
function editBooking(booking) {
  $("#booking-id").value = booking._id;
  $("#booking-room").value = booking.roomId?._id ?? "";
  $("#booking-start").value = toInputValue(booking.startTime);
  $("#booking-end").value = toInputValue(booking.endTime);
  $("#booking-form-title").textContent = "Ändra bokning";
  $("#booking-cancel").hidden = false;
}

// Återställer bokningsformuläret.
function resetBookingForm() {
  $("#booking-form").reset();
  $("#booking-id").value = "";
  $("#booking-form-title").textContent = "Ny bokning";
  $("#booking-cancel").hidden = true;
}

// Avbryter ändringen av en bokning.
$("#booking-cancel").addEventListener("click", resetBookingForm);

// Hanterar formuläret för att skapa eller ändra en bokning.
$("#booking-form").addEventListener("submit", async (event) => {
  event.preventDefault();

  const id = $("#booking-id").value;

  // Hämtar informationen och omvandlar tiderna till ISO-format.
  const body = {
    roomId: $("#booking-room").value,
    startTime: new Date($("#booking-start").value).toISOString(),
    endTime: new Date($("#booking-end").value).toISOString(),
  };

  try {
    // Uppdaterar bokningen om ett ID finns, annars skapas en ny.
    const result = id
      ? await api(`/bookings/${id}`, { method: "PUT", body })
      : await api("/bookings", { method: "POST", body });

    showMessage(result.message);
    resetBookingForm();
    await loadBookings();
  } catch (err) {
    showMessage(err.message, "error");
  }
});

// Tar bort en bokning efter att användaren har bekräftat.
async function deleteBooking(booking) {
  if (!confirm("Ta bort bokningen?")) return;

  try {
    const result = await api(`/bookings/${booking._id}`, { method: "DELETE" });

    showMessage(result.message);
    await loadBookings();
  } catch (err) {
    showMessage(err.message, "error");
  }
}

/* ---------- Användare (admin) ---------- */

// Hämtar alla användare och visar deras roller och bokningar.
async function loadUsers() {
  const users = await api("/users");
  const list = $("#user-list");

  list.replaceChildren();

  for (const user of users) {
    const item = el("li");

    item.append(
      el(
        "span",
        `${user.username} · ${user.role} · ${user.bookings.length} bokningar`,
      ),
    );

    // Administratören kan inte ta bort sitt eget konto från testpanelen.
    if (user._id !== state.user._id) {
      item.append(button("Ta bort", () => deleteUser(user), "button--danger"));
    }

    list.append(item);
  }
}

// Tar bort en användare och användarens bokningar.
async function deleteUser(user) {
  if (!confirm(`Ta bort ${user.username} och alla hens bokningar?`)) return;

  try {
    const result = await api(`/users/${user._id}`, { method: "DELETE" });

    showMessage(result.message);

    // Uppdaterar användarlistan och bokningslistan.
    await Promise.all([loadUsers(), loadBookings()]);
  } catch (err) {
    showMessage(err.message, "error");
  }
}

/* ---------- Realtidsnotiser ---------- */

// Ansluter till Socket.IO för att ta emot notiser direkt.
function connectSocket() {
  state.socket = io({ auth: { token: state.token } });

  // Visar när anslutningen till Socket.IO fungerar.
  state.socket.on("connect", () => {
    $("#socket-status").textContent = "Ansluten – notiser visas här direkt";
  });

  // Visar fel om anslutningen misslyckas.
  state.socket.on("connect_error", (err) => {
    $("#socket-status").textContent = `Kunde inte ansluta: ${err.message}`;
  });

  // Visar när anslutningen bryts.
  state.socket.on("disconnect", () => {
    $("#socket-status").textContent = "Frånkopplad";
  });

  // Lyssnar efter när bokningar skapas, ändras eller tas bort.
  for (const event of [
    "booking:created",
    "booking:updated",
    "booking:deleted",
  ]) {
    state.socket.on(event, (data) => {
      const item = el("li");

      // Visar tidpunkten och meddelandet för notisen.
      item.append(
        el("time", formatTime(data.timestamp)),
        el("span", data.message),
      );

      // Lägger den senaste notisen högst upp i listan.
      $("#notification-list").prepend(item);

      // Hämtar bokningarna på nytt så att listan uppdateras.
      loadBookings();
    });
  }
}

/* ---------- Start ---------- */

// Startar testpanelen efter att användaren har loggat in.
async function startApp() {
  $("#auth-section").hidden = true;
  $("#app-section").hidden = false;
  $("#session").hidden = false;

  // Visar användarnamn och roll.
  $("#session-text").textContent =
    `${state.user.username} (${state.user.role})`;

  // Kontrollerar om den inloggade användaren är administratör.
  const isAdmin = state.user.role === "Admin";

  // Visar eller döljer funktioner som endast administratörer får använda.
  document.querySelectorAll(".admin-only").forEach((element) => {
    element.hidden = !isAdmin;
  });

  try {
    // Hämtar rum och bokningar.
    // Administratörer hämtar även användarlistan.
    await Promise.all([
      loadRooms(),
      loadBookings(),
      isAdmin ? loadUsers() : null,
    ]);

    // Startar anslutningen för realtidsnotiser.
    connectSocket();
  } catch (err) {
    showMessage(err.message, "error");

    // Om token är ogiltig eller inloggningen har gått ut rensas sessionen.
    if (err.message.includes("token") || err.message.includes("inloggad")) {
      sessionStorage.clear();
      setTimeout(() => location.reload(), 1500);
    }
  }
}

// Om en tidigare inloggning finns sparad försöker vi starta testpanelen direkt.
if (state.token && state.user) startApp();
