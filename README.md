# Coworking Bokning – backend för en bokningsplattform

Ett REST-API byggt med **Node.js** och **Express** för ett coworking space. Användare kan registrera sig,
logga in och boka arbetsplatser eller konferensrum. Administratörer kan hantera rum, användare och alla
bokningar. När en bokning skapas, ändras eller tas bort skickas en notis i realtid via **socket.io**.

**Live:** `https://coworking-bokning.onrender.com` (testpanel på startsidan, hälsokontroll på `/health`)

---

## Innehåll

1. [Funktioner](#funktioner)
2. [Teknik](#teknik)
3. [Kom igång lokalt](#kom-igång-lokalt)
4. [Miljövariabler](#miljövariabler)
5. [Projektstruktur](#projektstruktur)
6. [Roller och behörigheter](#roller-och-behörigheter)
7. [API-dokumentation](#api-dokumentation)
8. [Realtidsnotiser](#realtidsnotiser)
9. [Caching med Redis](#caching-med-redis)
10. [Loggning och felhantering](#loggning-och-felhantering)
11. [Säkerhet](#säkerhet)
12. [Deployment](#deployment)

---

## Funktioner

- **Registrering och inloggning** med lösenord som hashas med bcrypt och en JWT-token som skyddar rutterna.
- **Två roller:** `User` och `Admin` (rollbaserad behörighet, RBAC).
- **Rumshantering:** admin kan skapa, uppdatera och ta bort rum (namn, kapacitet och typ).
- **Bokningar:** användare kan skapa, se, ändra och ta bort sina egna bokningar. Admin ser och hanterar alla.
- **Krockkontroll:** systemet kontrollerar att rummet är ledigt innan en bokning sparas.
- **Användarhantering:** admin kan se alla användare med deras bokningar och ta bort konton.
- **Realtidsnotiser** med socket.io när en bokning skapas, ändras eller tas bort.
- **Caching** av rumslistan i Redis.
- **Loggning** med winston och tydlig **felhantering** med rätt HTTP-statuskoder.
- **Testpanel** i webbläsaren (`public/`) för att prova API:t och se notiserna.

---

## Teknik

| Teknik                 | Användning                                   |
| ---------------------- | -------------------------------------------- |
| Node.js + Express 5    | Server och REST-API                          |
| MongoDB + Mongoose     | Databas och scheman (Users, Rooms, Bookings) |
| bcrypt                 | Hashning av lösenord                         |
| jsonwebtoken (JWT)     | Autentisering och skyddade rutter            |
| socket.io              | Realtidsnotiser via WebSocket                |
| Redis                  | Cache för rumslistan                         |
| winston                | Loggning till terminal och filer             |
| helmet + cors          | Säkerhetsheaders och CORS                    |
| dotenv                 | Miljövariabler från `.env`                   |
| Render + MongoDB Atlas | Deployment och databas i molnet              |

---

## Kom igång lokalt

**Krav:** [Node.js](https://nodejs.org) version 20 eller senare.

```bash
git clone https://github.com/Mernaradi/coworking-bokning.git
cd coworking-bokning
npm install
npm run dev
```

Öppna <http://localhost:3000> för testpanelen.

Projektet fungerar direkt utan konfiguration:

- Utan `MONGODB_URI` startas en **tillfällig MongoDB-databas i minnet** (första starten laddar ner MongoDB,
  vilket kan ta en minut). Data försvinner när servern stängs.
- Utan `REDIS_URL` körs API:t **utan cache**.
- Ett **admin-konto** skapas automatiskt: användarnamn `admin`, lösenord `admin123`.
- Fem exempelrum skapas automatiskt om databasen är tom.

Vill du använda din egen databas kopierar du `.env.example` till `.env` och fyller i värdena.

| Kommando      | Vad det gör                                                  |
| ------------- | ------------------------------------------------------------ |
| `npm install` | Installerar beroenden                                        |
| `npm run dev` | Startar servern och startar om den automatiskt vid ändringar |
| `npm start`   | Startar servern (används i produktion)                       |

---

## Miljövariabler

| Variabel                            | Beskrivning                               | Krävs i produktion      |
| ----------------------------------- | ----------------------------------------- | ----------------------- |
| `PORT`                              | Port för servern (standard 3000)          | Nej, sätts av Render    |
| `NODE_ENV`                          | `production` i molnet                     | Ja                      |
| `MONGODB_URI`                       | Anslutningssträng till MongoDB Atlas      | Ja                      |
| `JWT_SECRET`                        | Hemlig nyckel för att signera tokens      | Ja                      |
| `JWT_EXPIRES_IN`                    | Hur länge en token gäller (standard `2h`) | Nej                     |
| `REDIS_URL`                         | Anslutning till Redis                     | Nej, men rekommenderas  |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | Admin-konto som skapas vid start          | Ja, för att få en admin |

`.env` finns i `.gitignore` och laddas aldrig upp till GitHub.

---

## Projektstruktur

```
coworking-bokning/
├── public/                     Testpanel (HTML, CSS och JavaScript)
├── src/
│   ├── server.js               Startar databas, Redis, HTTP-server och socket.io
│   ├── app.js                  Express-appen: middleware, rutter och felhantering
│   ├── config/
│   │   ├── env.js              Läser miljövariabler
│   │   ├── database.js         Anslutning till MongoDB
│   │   ├── redis.js            Anslutning till Redis och cache-funktioner
│   │   ├── socket.js           socket.io: inloggning och notiser
│   │   └── logger.js           winston-loggning
│   ├── models/                 Mongoose-scheman: User, Room, Booking
│   ├── controllers/            Logiken för varje resurs
│   ├── routes/                 Vilka adresser som går till vilken controller
│   ├── middleware/
│   │   ├── auth.js             authenticate (JWT) och requireAdmin (roll)
│   │   ├── errorHandler.js     404 och central felhantering
│   │   └── requestLogger.js    Loggar alla anrop
│   └── utils/
│       ├── AppError.js         Fel med HTTP-statuskod
│       └── seed.js             Skapar admin och exempelrum
├── render.yaml                 Inställningar för deployment på Render
├── .env.example                Mall för miljövariabler
└── package.json
```

Koden följer en modulär struktur där varje del har ett ansvar: **routes** tar emot anropet, **middleware**
kontrollerar inloggning och roll, **controllers** innehåller logiken och **models** pratar med databasen.

---

## Roller och behörigheter

| Funktion                        |   User    | Admin |
| ------------------------------- | :-------: | :---: |
| Registrera sig och logga in     |    ✅     |  ✅   |
| Se rum                          |    ✅     |  ✅   |
| Skapa, ändra och ta bort rum    |    ❌     |  ✅   |
| Skapa bokningar                 |    ✅     |  ✅   |
| Se bokningar                    | Sina egna | Alla  |
| Ändra och ta bort bokningar     | Sina egna | Alla  |
| Se alla användare med bokningar |    ❌     |  ✅   |
| Ta bort användare               |    ❌     |  ✅   |

Alla som registrerar sig blir `User`. Admin-kontot skapas av servern vid start från `ADMIN_USERNAME` och
`ADMIN_PASSWORD`, så ingen kan göra sig själv till admin via API:t.

`GET /rooms` är öppen för alla inloggade, eftersom användare måste kunna se rummen för att boka dem.

---

## API-dokumentation

Alla förfrågningar och svar är i JSON. Skyddade rutter kräver headern:

```
Authorization: Bearer <token>
```

Fel returneras alltid i formatet:

```json
{ "error": "Beskrivning av felet" }
```

### Översikt

| Metod  | Rutt            | Behörighet           | Beskrivning                              |
| ------ | --------------- | -------------------- | ---------------------------------------- |
| POST   | `/register`     | Alla                 | Registrera en ny användare               |
| POST   | `/login`        | Alla                 | Logga in och få en JWT-token             |
| GET    | `/rooms`        | Inloggad             | Hämta alla rum                           |
| POST   | `/rooms`        | Admin                | Skapa ett rum                            |
| PUT    | `/rooms/:id`    | Admin                | Uppdatera ett rum                        |
| DELETE | `/rooms/:id`    | Admin                | Ta bort ett rum och dess bokningar       |
| POST   | `/bookings`     | Inloggad             | Skapa en bokning                         |
| GET    | `/bookings`     | Inloggad             | Egna bokningar (User) eller alla (Admin) |
| PUT    | `/bookings/:id` | Skaparen eller Admin | Uppdatera en bokning                     |
| DELETE | `/bookings/:id` | Skaparen eller Admin | Ta bort en bokning                       |
| GET    | `/users`        | Admin                | Alla användare med deras bokningar       |
| DELETE | `/users/:id`    | Admin                | Ta bort en användare och dess bokningar  |
| GET    | `/health`       | Alla                 | Status för server, databas och cache     |

---

### Autentisering

#### `POST /register`

Registrerar en ny användare med rollen `User`.

**Förfrågan**

```json
{
  "username": "merna",
  "password": "hemligt123"
}
```

- `username`: 3–30 tecken, bokstäver a–z, siffror, `_`, `.` och `-`
- `password`: minst 6 tecken

**Svar `201 Created`**

```json
{
  "message": "Kontot har skapats.",
  "user": {
    "_id": "6751a2f4c1e2b3a4d5e6f701",
    "username": "merna",
    "role": "User",
    "createdAt": "2026-12-08T21:30:00.000Z",
    "updatedAt": "2026-12-08T21:30:00.000Z"
  }
}
```

**Fel:** `400` ogiltiga uppgifter · `409` användarnamnet är redan taget

#### `POST /login`

**Förfrågan**

```json
{
  "username": "merna",
  "password": "hemligt123"
}
```

**Svar `200 OK`**

```json
{
  "message": "Inloggningen lyckades.",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "_id": "6751a2f4c1e2b3a4d5e6f701",
    "username": "merna",
    "role": "User"
  }
}
```

Token innehåller användarens id, användarnamn och roll och gäller i 2 timmar.

**Fel:** `400` uppgifter saknas · `401` fel användarnamn eller lösenord

---

### Rum

#### `GET /rooms`

Hämtar alla rum, sorterade på namn. Svaret cachas i Redis i 60 sekunder. Headern `X-Cache` visar om svaret
kom från cachen (`HIT`) eller databasen (`MISS`).

**Svar `200 OK`**

```json
[
  {
    "_id": "6751a2f4c1e2b3a4d5e6f710",
    "name": "Konferensrum Ekeby",
    "capacity": 12,
    "type": "conference",
    "createdAt": "2026-12-08T21:00:00.000Z",
    "updatedAt": "2026-12-08T21:00:00.000Z"
  }
]
```

#### `POST /rooms` (Admin)

**Förfrågan**

```json
{
  "name": "Konferensrum 1",
  "capacity": 8,
  "type": "conference"
}
```

- `name`: text, högst 100 tecken
- `capacity`: heltal 1–1000
- `type`: `"workspace"` eller `"conference"`

**Svar `201 Created`**

```json
{
  "message": "Rummet har skapats.",
  "room": {
    "_id": "...",
    "name": "Konferensrum 1",
    "capacity": 8,
    "type": "conference"
  }
}
```

**Fel:** `400` ogiltiga fält · `401` inte inloggad · `403` inte admin

#### `PUT /rooms/:id` (Admin)

Uppdaterar ett eller flera fält. Fält som inte skickas med behålls.

**Förfrågan**

```json
{ "capacity": 10 }
```

**Svar `200 OK`**

```json
{
  "message": "Rummet har uppdaterats.",
  "room": {
    "_id": "...",
    "name": "Konferensrum 1",
    "capacity": 10,
    "type": "conference"
  }
}
```

**Fel:** `400` ogiltigt id eller fält · `403` inte admin · `404` rummet finns inte

#### `DELETE /rooms/:id` (Admin)

Tar bort rummet och alla dess bokningar.

**Svar `200 OK`**

```json
{ "message": "Rummet har tagits bort.", "deletedBookings": 2 }
```

**Fel:** `400` ogiltigt id · `403` inte admin · `404` rummet finns inte

---

### Bokningar

#### `POST /bookings`

**Förfrågan**

```json
{
  "roomId": "6751a2f4c1e2b3a4d5e6f710",
  "startTime": "2026-12-10T09:00:00.000Z",
  "endTime": "2026-12-10T11:00:00.000Z"
}
```

Tider anges i ISO 8601-format. `Z` betyder UTC (svensk vintertid är UTC+1).

**Kontroller innan bokningen sparas:**

1. Rummet måste finnas.
2. Datumen måste vara giltiga, och sluttiden måste vara efter starttiden.
3. Starttiden får inte ha passerat.
4. Rummet får inte vara bokat under samma tid. Två bokningar krockar om den ena börjar innan den andra
   slutar och slutar efter att den andra har börjat. En bokning som slutar 11:00 krockar alltså inte med en
   som börjar 11:00.

**Svar `201 Created`**

```json
{
  "message": "Bokningen har skapats.",
  "booking": {
    "_id": "6751a2f4c1e2b3a4d5e6f720",
    "roomId": {
      "_id": "6751a2f4c1e2b3a4d5e6f710",
      "name": "Konferensrum Ekeby",
      "capacity": 12,
      "type": "conference"
    },
    "userId": { "_id": "6751a2f4c1e2b3a4d5e6f701", "username": "merna" },
    "startTime": "2026-12-10T09:00:00.000Z",
    "endTime": "2026-12-10T11:00:00.000Z"
  }
}
```

**Fel:** `400` fält saknas, ogiltigt datum eller tid som passerat · `404` rummet finns inte ·
`409` rummet är redan bokat

#### `GET /bookings`

En `User` får sina egna bokningar. En `Admin` får alla. Bokningarna är sorterade på starttid och innehåller
rummets och användarens namn.

**Svar `200 OK`**

```json
[
  {
    "_id": "6751a2f4c1e2b3a4d5e6f720",
    "roomId": {
      "_id": "...",
      "name": "Konferensrum Ekeby",
      "capacity": 12,
      "type": "conference"
    },
    "userId": { "_id": "...", "username": "merna" },
    "startTime": "2026-12-10T09:00:00.000Z",
    "endTime": "2026-12-10T11:00:00.000Z"
  }
]
```

#### `PUT /bookings/:id` (skaparen eller Admin)

Ändrar rum, starttid och/eller sluttid. Fält som inte skickas med behålls. Samma kontroller som vid
skapande görs, och bokningen krockar inte med sig själv.

**Förfrågan**

```json
{
  "startTime": "2026-12-10T13:00:00.000Z",
  "endTime": "2026-12-10T15:00:00.000Z"
}
```

**Svar `200 OK`**

```json
{ "message": "Bokningen har uppdaterats.", "booking": { "...": "..." } }
```

**Fel:** `400` ogiltiga fält · `403` inte din bokning · `404` bokningen eller rummet finns inte ·
`409` krock med en annan bokning

#### `DELETE /bookings/:id` (skaparen eller Admin)

**Svar `200 OK`**

```json
{ "message": "Bokningen har tagits bort." }
```

**Fel:** `400` ogiltigt id · `403` inte din bokning · `404` bokningen finns inte

---

### Användare (Admin)

#### `GET /users`

**Svar `200 OK`**

```json
[
  {
    "_id": "6751a2f4c1e2b3a4d5e6f701",
    "username": "merna",
    "role": "User",
    "bookings": [
      {
        "_id": "...",
        "roomId": { "_id": "...", "name": "Konferensrum Ekeby" },
        "startTime": "2026-12-10T09:00:00.000Z",
        "endTime": "2026-12-10T11:00:00.000Z"
      }
    ]
  }
]
```

#### `DELETE /users/:id`

Tar bort användaren och alla hens bokningar. En admin kan inte ta bort sitt eget konto.

**Svar `200 OK`**

```json
{ "message": "Användaren har tagits bort.", "deletedBookings": 3 }
```

**Fel:** `400` ogiltigt id eller eget konto · `403` inte admin · `404` användaren finns inte

---

### Hälsokontroll

#### `GET /health`

Används av Render för att kontrollera att servern lever.

```json
{ "status": "ok", "database": "ansluten", "cache": "ansluten" }
```

---

## Realtidsnotiser

Notiser skickas med **socket.io** på samma adress som API:t. Klienten måste skicka med sin JWT när den
ansluter:

```js
import { io } from "socket.io-client";

const socket = io("https://coworking-bokning.onrender.com", {
  auth: { token },
});

socket.on("booking:created", (data) => console.log(data.message));
socket.on("booking:updated", (data) => console.log(data.message));
socket.on("booking:deleted", (data) => console.log(data.message));
```

| Händelse          | Skickas när         |
| ----------------- | ------------------- |
| `booking:created` | En bokning skapas   |
| `booking:updated` | En bokning ändras   |
| `booking:deleted` | En bokning tas bort |

**Innehåll i varje notis:**

```json
{
  "message": "Ny bokning: Konferensrum Ekeby, 2026-12-10 10:00–2026-12-10 12:00",
  "booking": { "...": "bokningen med rum och användare" },
  "timestamp": "2026-12-08T21:30:00.000Z"
}
```

**Vem får notisen?** Varje användare placeras i ett eget socket.io-rum (`user:<id>`) och admins i rummet
`admins`. En notis skickas till **bokningens ägare och alla admins**, men aldrig till andra användare. Om en
admin ändrar en användares bokning får användaren alltså en notis direkt.

Anslutningar utan giltig token nekas. Testpanelen på startsidan visar notiserna live.

---

## Caching med Redis

Rumslistan (`GET /rooms`) efterfrågas ofta men ändras sällan, så den sparas i Redis i 60 sekunder:

1. Första anropet hämtar rummen från MongoDB och sparar dem i Redis (`X-Cache: MISS`).
2. Följande anrop inom 60 sekunder hämtas direkt från Redis (`X-Cache: HIT`), vilket går snabbare och avlastar
   databasen.
3. När ett rum skapas, ändras eller tas bort rensas cachen, så att listan aldrig blir inaktuell.

Om Redis inte är konfigurerat eller inte svarar fungerar API:t ändå, bara utan cache.

---

## Loggning och felhantering

**Loggning med winston** (`src/config/logger.js`):

- Varje anrop loggas med metod, adress, statuskod och svarstid.
- Viktiga händelser loggas, till exempel inloggningar, nya bokningar och borttagna rum.
- Loggar skrivs till terminalen och till `logs/combined.log` (allt) och `logs/error.log` (bara fel).
- På Render syns loggarna under fliken **Logs**.

**Felhantering** (`src/middleware/errorHandler.js`): alla fel samlas i en central funktion som svarar med rätt
statuskod och ett begripligt meddelande på svenska.

| Statuskod | När                | Exempel                                                           |
| --------- | ------------------ | ----------------------------------------------------------------- |
| `400`     | Felaktig förfrågan | Ogiltigt datum, sluttid före starttid, ogiltig JSON, ogiltigt id  |
| `401`     | Inte inloggad      | Token saknas, är ogiltig eller har gått ut                        |
| `403`     | Saknar behörighet  | En `User` försöker skapa ett rum eller ändra någon annans bokning |
| `404`     | Finns inte         | Rummet, bokningen eller rutten finns inte                         |
| `409`     | Konflikt           | Rummet är redan bokat, användarnamnet är taget                    |
| `500`     | Serverfel          | Oväntat fel. Detaljerna loggas men visas inte för användaren      |

Express 5 skickar automatiskt fel från `async`-funktioner vidare till felhanteraren, så controllers kan kasta
`AppError` direkt utan `try...catch` i varje funktion.

---

## Säkerhet

- **Lösenord** hashas med bcrypt och skickas aldrig ut i något API-svar.
- **JWT** krävs för alla skyddade rutter, och användaren och rollen kontrolleras mot databasen vid varje anrop.
  En borttagen användare kan därför inte fortsätta med en gammal token.
- **Rollen kan inte väljas** vid registrering. Alla nya konton blir `User`.
- **Samma felmeddelande** vid fel användarnamn och fel lösenord, så att ingen kan ta reda på vilka konton som
  finns.
- **Validering** av all indata: användarnamn, lösenord, rumsfält, id och datum.
- **helmet** sätter säkerhetsheaders, och JSON-förfrågningar begränsas till 10 kB.
- **Hemligheter** (databaslösenord och JWT-nyckel) ligger i miljövariabler och aldrig i koden.
- **Testpanelen** skapar alla element med `textContent` i stället för `innerHTML`, vilket skyddar mot XSS.

---

## Deployment

Applikationen körs på **Render** (gratisnivån) med databasen i **MongoDB Atlas** (gratiskluster).
Redis körs som en **Render Key Value**-instans.

Filen `render.yaml` beskriver hela uppsättningen, så Render kan skapa både API:t och Redis automatiskt:

1. Skapa ett gratiskluster i MongoDB Atlas, en databasanvändare och tillåt anslutningar från alla IP-adresser
   (`0.0.0.0/0`), eftersom Render inte har fasta IP-adresser. Kopiera anslutningssträngen.
2. I Render: **New → Blueprint**, och välj det här repot.
3. Fyll i `MONGODB_URI`, `ADMIN_USERNAME` och `ADMIN_PASSWORD`. `JWT_SECRET` skapas automatiskt och `REDIS_URL`
   kopplas automatiskt till Key Value-instansen.
4. Render kör `npm install` och `npm start`, och kontrollerar att `/health` svarar.

Gratisnivån på Render stänger av tjänsten efter en stunds inaktivitet. Första anropet efter det kan därför ta
upp till en minut.
