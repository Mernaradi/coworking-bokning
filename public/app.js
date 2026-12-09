// Enkel testklient för API:t. Visar hur en frontend använder JWT och socket.io.
const state = {
  token: sessionStorage.getItem('token'),
  user: JSON.parse(sessionStorage.getItem('user') || 'null'),
  rooms: [],
  socket: null,
}

const $ = (selector) => document.querySelector(selector)

function showMessage(text, type = 'success') {
  const message = $('#message')
  message.textContent = text
  message.className = `message is-${type}`
}

// Alla API-anrop går via den här funktionen, som skickar med token och hanterar fel
async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  })

  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Något gick fel')
  return data
}

// Skapar ett element utan innerHTML, så att text från servern aldrig tolkas som HTML
function el(tag, text, className) {
  const element = document.createElement(tag)
  if (text) element.textContent = text
  if (className) element.className = className
  return element
}

function button(text, onClick, extraClass = '') {
  const btn = el('button', text, `button button--small ${extraClass}`)
  btn.type = 'button'
  btn.addEventListener('click', onClick)
  return btn
}

function formatTime(iso) {
  return new Date(iso).toLocaleString('sv-SE', { dateStyle: 'short', timeStyle: 'short' })
}

// Gör om en ISO-tid till formatet som <input type="datetime-local"> vill ha
function toInputValue(iso) {
  const date = new Date(iso)
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

/* ---------- Inloggning ---------- */

$('#auth-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  const action = event.submitter.dataset.action
  const credentials = { username: $('#username').value, password: $('#password').value }

  try {
    if (action === 'register') {
      await api('/register', { method: 'POST', body: credentials })
      showMessage('Kontot skapades – loggar in …')
    }
    const { token, user } = await api('/login', { method: 'POST', body: credentials })
    state.token = token
    state.user = user
    sessionStorage.setItem('token', token)
    sessionStorage.setItem('user', JSON.stringify(user))
    showMessage(`Välkommen ${user.username}!`)
    startApp()
  } catch (err) {
    showMessage(err.message, 'error')
  }
})

$('#logout-button').addEventListener('click', () => {
  sessionStorage.clear()
  state.socket?.disconnect()
  location.reload()
})

/* ---------- Rum ---------- */

async function loadRooms() {
  state.rooms = await api('/rooms')
  const list = $('#room-list')
  const select = $('#booking-room')
  list.replaceChildren()
  select.replaceChildren()

  for (const room of state.rooms) {
    const typeText = room.type === 'conference' ? 'Konferensrum' : 'Arbetsplats'
    const item = el('li')
    item.append(el('span', `${room.name} · ${typeText} · ${room.capacity} pers.`))

    if (state.user.role === 'Admin') {
      const actions = el('div', '', 'actions')
      actions.append(
        button('Ändra', () => editRoom(room)),
        button('Ta bort', () => deleteRoom(room), 'button--danger'),
      )
      item.append(actions)
    }
    list.append(item)

    const option = el('option', room.name)
    option.value = room._id
    select.append(option)
  }
}

function editRoom(room) {
  $('#room-id').value = room._id
  $('#room-name').value = room.name
  $('#room-capacity').value = room.capacity
  $('#room-type').value = room.type
  $('#room-form-title').textContent = `Ändra ${room.name}`
  $('#room-cancel').hidden = false
}

function resetRoomForm() {
  $('#room-form').reset()
  $('#room-id').value = ''
  $('#room-form-title').textContent = 'Nytt rum'
  $('#room-cancel').hidden = true
}

$('#room-cancel').addEventListener('click', resetRoomForm)

$('#room-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  const id = $('#room-id').value
  const body = {
    name: $('#room-name').value,
    capacity: Number($('#room-capacity').value),
    type: $('#room-type').value,
  }

  try {
    const result = id
      ? await api(`/rooms/${id}`, { method: 'PUT', body })
      : await api('/rooms', { method: 'POST', body })
    showMessage(result.message)
    resetRoomForm()
    await loadRooms()
  } catch (err) {
    showMessage(err.message, 'error')
  }
})

async function deleteRoom(room) {
  if (!confirm(`Ta bort ${room.name} och alla dess bokningar?`)) return
  try {
    const result = await api(`/rooms/${room._id}`, { method: 'DELETE' })
    showMessage(result.message)
    await Promise.all([loadRooms(), loadBookings()])
  } catch (err) {
    showMessage(err.message, 'error')
  }
}

/* ---------- Bokningar ---------- */

async function loadBookings() {
  const bookings = await api('/bookings')
  const list = $('#booking-list')
  list.replaceChildren()

  if (bookings.length === 0) list.append(el('li', 'Inga bokningar än.'))

  for (const booking of bookings) {
    const roomName = booking.roomId?.name ?? 'Borttaget rum'
    let text = `${roomName}: ${formatTime(booking.startTime)} – ${formatTime(booking.endTime)}`
    if (state.user.role === 'Admin') text += ` (${booking.userId?.username ?? 'okänd'})`

    const item = el('li')
    const actions = el('div', '', 'actions')
    actions.append(
      button('Ändra', () => editBooking(booking)),
      button('Ta bort', () => deleteBooking(booking), 'button--danger'),
    )
    item.append(el('span', text), actions)
    list.append(item)
  }
}

function editBooking(booking) {
  $('#booking-id').value = booking._id
  $('#booking-room').value = booking.roomId?._id ?? ''
  $('#booking-start').value = toInputValue(booking.startTime)
  $('#booking-end').value = toInputValue(booking.endTime)
  $('#booking-form-title').textContent = 'Ändra bokning'
  $('#booking-cancel').hidden = false
}

function resetBookingForm() {
  $('#booking-form').reset()
  $('#booking-id').value = ''
  $('#booking-form-title').textContent = 'Ny bokning'
  $('#booking-cancel').hidden = true
}

$('#booking-cancel').addEventListener('click', resetBookingForm)

$('#booking-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  const id = $('#booking-id').value
  const body = {
    roomId: $('#booking-room').value,
    startTime: new Date($('#booking-start').value).toISOString(),
    endTime: new Date($('#booking-end').value).toISOString(),
  }

  try {
    const result = id
      ? await api(`/bookings/${id}`, { method: 'PUT', body })
      : await api('/bookings', { method: 'POST', body })
    showMessage(result.message)
    resetBookingForm()
    await loadBookings()
  } catch (err) {
    showMessage(err.message, 'error')
  }
})

async function deleteBooking(booking) {
  if (!confirm('Ta bort bokningen?')) return
  try {
    const result = await api(`/bookings/${booking._id}`, { method: 'DELETE' })
    showMessage(result.message)
    await loadBookings()
  } catch (err) {
    showMessage(err.message, 'error')
  }
}

/* ---------- Användare (admin) ---------- */

async function loadUsers() {
  const users = await api('/users')
  const list = $('#user-list')
  list.replaceChildren()

  for (const user of users) {
    const item = el('li')
    item.append(el('span', `${user.username} · ${user.role} · ${user.bookings.length} bokningar`))
    if (user._id !== state.user._id) {
      item.append(button('Ta bort', () => deleteUser(user), 'button--danger'))
    }
    list.append(item)
  }
}

async function deleteUser(user) {
  if (!confirm(`Ta bort ${user.username} och alla hens bokningar?`)) return
  try {
    const result = await api(`/users/${user._id}`, { method: 'DELETE' })
    showMessage(result.message)
    await Promise.all([loadUsers(), loadBookings()])
  } catch (err) {
    showMessage(err.message, 'error')
  }
}

/* ---------- Realtidsnotiser ---------- */

function connectSocket() {
  state.socket = io({ auth: { token: state.token } })

  state.socket.on('connect', () => {
    $('#socket-status').textContent = 'Ansluten – notiser visas här direkt'
  })
  state.socket.on('connect_error', (err) => {
    $('#socket-status').textContent = `Kunde inte ansluta: ${err.message}`
  })
  state.socket.on('disconnect', () => {
    $('#socket-status').textContent = 'Frånkopplad'
  })

  for (const event of ['booking:created', 'booking:updated', 'booking:deleted']) {
    state.socket.on(event, (data) => {
      const item = el('li')
      item.append(el('time', formatTime(data.timestamp)), el('span', data.message))
      $('#notification-list').prepend(item)
      loadBookings()
    })
  }
}

/* ---------- Start ---------- */

async function startApp() {
  $('#auth-section').hidden = true
  $('#app-section').hidden = false
  $('#session').hidden = false
  $('#session-text').textContent = `${state.user.username} (${state.user.role})`

  const isAdmin = state.user.role === 'Admin'
  document.querySelectorAll('.admin-only').forEach((element) => {
    element.hidden = !isAdmin
  })

  try {
    await Promise.all([loadRooms(), loadBookings(), isAdmin ? loadUsers() : null])
    connectSocket()
  } catch (err) {
    showMessage(err.message, 'error')
    if (err.message.includes('token') || err.message.includes('inloggad')) {
      sessionStorage.clear()
      setTimeout(() => location.reload(), 1500)
    }
  }
}

if (state.token && state.user) startApp()
