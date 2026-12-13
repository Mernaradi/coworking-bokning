# Coworking Bokning – Backend

## 1. Projektbeskrivning

Coworking Bokning är ett backendprojekt för en bokningsplattform där användare kan boka arbetsplatser och konferensrum.

Systemet har två användarroller: User och Admin. Vanliga användare kan registrera sig, logga in och hantera sina egna bokningar. Administratörer kan hantera rum, användare och samtliga bokningar.

Backend är byggd med Node.js och Express och använder MongoDB för att lagra information.

**Publicerad version:**  
https://coworking-bokning.onrender.com

## 2. Funktioner

- Registrering och inloggning med lösenordshashning.
- Autentisering med JWT.
- Behörighetskontroll för User och Admin.
- Skapa, visa, uppdatera och ta bort rum.
- Skapa, visa, uppdatera och ta bort bokningar.
- Kontroll av rumstillgänglighet för att förhindra dubbelbokningar.
- Administratörsfunktioner för att hantera användare.
- Realtidsnotiser när bokningar skapas, uppdateras eller tas bort.
- Redis-cache för rumslistan.
- Loggning och central felhantering.

## 3. Tekniker

- Node.js
- Express
- MongoDB och Mongoose
- JWT och bcrypt
- Socket.IO
- Redis
- Winston
- Render

## 4. Användarroller

| Funktion                      | User | Admin |
| ----------------------------- | ---- | ----- |
| Registrera konto och logga in | Ja   | Ja    |
| Visa tillgängliga rum         | Ja   | Ja    |
| Skapa bokning                 | Ja   | Ja    |
| Visa egna bokningar           | Ja   | Ja    |
| Uppdatera egna bokningar      | Ja   | Ja    |
| Ta bort egna bokningar        | Ja   | Ja    |
| Hantera rum                   | Nej  | Ja    |
| Visa alla användare           | Nej  | Ja    |
| Visa alla bokningar           | Nej  | Ja    |
| Ta bort användarkonton        | Nej  | Ja    |

## 5. Installation och uppstart

### Förutsättningar

- Node.js version 20 eller senare
- npm
- Git

### Installera projektet

Klona projektet från GitHub:

```bash
git clone https://github.com/Mernaradi/coworking-bokning.git
cd coworking-bokning
```

Installera beroenden:

```bash
npm install
```

Skapa en `.env`-fil utifrån `.env.example` och fyll i nödvändiga miljövariabler.

Starta utvecklingsservern:

```bash
npm run dev
```

Alternativt startas projektet med:

```bash
npm start
```

Öppna sedan:

`http://localhost:3000`

Om ingen MongoDB-anslutning anges startar projektet med en tillfällig lokal databas. Informationen försvinner när servern stängs av. Redis är valfritt för lokal körning.

## 6. Databasstruktur

Projektet använder MongoDB med tre huvudsakliga modeller.

**Users**

| Fält     | Beskrivning      |
| -------- | ---------------- |
| username | Användarnamn     |
| password | Hashat lösenord  |
| role     | User eller Admin |

**Rooms**

| Fält     | Beskrivning                |
| -------- | -------------------------- |
| name     | Rummets namn               |
| capacity | Antal personer             |
| type     | workspace eller conference |

**Bookings**

| Fält      | Beskrivning              |
| --------- | ------------------------ |
| roomId    | Referens till rummet     |
| userId    | Referens till användaren |
| startTime | Bokningens starttid      |
| endTime   | Bokningens sluttid       |

## 7. API-dokumentation

Alla skyddade endpoints kräver en JWT-token i Authorization-headern:

`Authorization: Bearer <token>`

### Autentisering

| Metod | Endpoint    | Beskrivning          |
| ----- | ----------- | -------------------- |
| POST  | `/register` | Registrera användare |
| POST  | `/login`    | Logga in             |

**POST /register – Request body**

```json
{
  "username": "testuser",
  "password": "password123"
}
```

**Response – 201 Created**

```json
{
  "id": "userId",
  "username": "testuser",
  "role": "User"
}
```

**POST /login – Request body**

```json
{
  "username": "testuser",
  "password": "password123"
}
```

**Response – 200 OK**

```json
{
  "token": "JWT_TOKEN",
  "user": {
    "username": "testuser",
    "role": "User"
  }
}
```

### Rum

| Metod  | Endpoint     | Behörighet | Beskrivning   |
| ------ | ------------ | ---------- | ------------- |
| GET    | `/rooms`     | Inloggad   | Visa alla rum |
| POST   | `/rooms`     | Admin      | Skapa rum     |
| PUT    | `/rooms/:id` | Admin      | Uppdatera rum |
| DELETE | `/rooms/:id` | Admin      | Ta bort rum   |

**POST /rooms – Request body**

```json
{
  "name": "Conference Room A",
  "capacity": 10,
  "type": "conference"
}
```

**Response – 201 Created:** Det skapade rummet returneras.

### Bokningar

| Metod  | Endpoint        | Behörighet        | Beskrivning       |
| ------ | --------------- | ----------------- | ----------------- |
| POST   | `/bookings`     | Inloggad          | Skapa bokning     |
| GET    | `/bookings`     | Inloggad          | Visa bokningar    |
| PUT    | `/bookings/:id` | Ägare eller Admin | Uppdatera bokning |
| DELETE | `/bookings/:id` | Ägare eller Admin | Ta bort bokning   |

**POST /bookings – Request body**

```json
{
  "roomId": "ROOM_ID",
  "startTime": "2026-12-15T09:00:00.000Z",
  "endTime": "2026-12-15T12:00:00.000Z"
}
```

**Response – 201 Created:** Den skapade bokningen returneras tillsammans med information om rum och användare.

Systemet kontrollerar att rummet finns, att datum och tider är giltiga och att det inte redan finns en bokning som överlappar den valda tiden.

### Användarhantering

| Metod  | Endpoint     | Behörighet | Beskrivning         |
| ------ | ------------ | ---------- | ------------------- |
| GET    | `/users`     | Admin      | Visa alla användare |
| DELETE | `/users/:id` | Admin      | Ta bort användare   |

När en användare tas bort tas även användarens bokningar bort.

### Övrig endpoint

| Metod | Endpoint  | Behörighet | Beskrivning                 |
| ----- | --------- | ---------- | --------------------------- |
| GET   | `/health` | Publik     | Kontrollera serverns status |

### Felhantering

API:et använder HTTP-statuskoder för att visa resultatet av en begäran.

- `200` – Begäran lyckades.
- `201` – En resurs har skapats.
- `400` – Ogiltig information.
- `401` – Inte autentiserad.
- `403` – Saknar behörighet.
- `404` – Resursen hittades inte.
- `409` – Konflikt, exempelvis en dubbelbokning.

Fel returneras i JSON-format:

```json
{
  "error": "Error message"
}
```

## 8. Realtidsnotiser

Projektet använder Socket.IO för att skicka notiser i realtid när en bokning skapas, uppdateras eller tas bort.

Följande händelser används:

- `booking:created`
- `booking:updated`
- `booking:deleted`

Notiser skickas till den användare som äger bokningen och till administratörer.

## 9. Cache och loggning

Redis används för att cachelagra listan över rum i 60 sekunder. Cachen uppdateras när rum skapas, ändras eller tas bort.

Winston används för att logga förfrågningar, händelser och fel. Projektet har även en central felhantering för API:ets routes och controllers.

## 10. Projektstruktur

```text
coworking-bokning/
├── public/
├── src/
│   ├── config/
│   ├── models/
│   ├── controllers/
│   ├── routes/
│   ├── middleware/
│   ├── utils/
│   ├── app.js
│   └── server.js
├── .env.example
├── render.yaml
└── package.json
```

Koden är uppdelad i separata delar för konfiguration, datamodeller, routes, controllers och middleware för att göra projektet mer strukturerat och lättare att underhålla.

## 11. Publicering

Backendprojektet är publicerat med Render och använder MongoDB Atlas för datalagring.

**Live-URL:**  
https://coworking-bokning.onrender.com

API:ets hälsokontroll finns på:

https://coworking-bokning.onrender.com/health

För att använda den publicerade versionen krävs en fungerande databasanslutning och konfigurerade miljövariabler.
