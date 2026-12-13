// Skapar ett eget fel som innehåller en HTTP-statuskod.
export class AppError extends Error {
  constructor(statusCode, message) {
    // Skickar felmeddelandet till den inbyggda Error-klassen.
    super(message);

    // Sparar HTTP-statuskoden på felet.
    this.statusCode = statusCode;
  }
}
