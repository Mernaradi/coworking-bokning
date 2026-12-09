// Ett fel med en HTTP-statuskod, t.ex. new AppError(404, 'Rummet finns inte')
export class AppError extends Error {
  constructor(statusCode, message) {
    super(message)
    this.statusCode = statusCode
  }
}
