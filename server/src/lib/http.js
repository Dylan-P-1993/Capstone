/** An error with a status code, like 404, that routes can throw. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Sends errors from async routes to the error handler. */
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Turns an id from the URL into a number, or throws 404 if it isn't a valid id. */
export function idParam(value) {
  const n = Number(value);
  // 2147483647 is the biggest id the database can store.
  if (!Number.isInteger(n) || n <= 0 || n > 2147483647) throw new HttpError(404, 'Not found');
  return n;
}

/** Checks that required text is filled in and not too long, then returns it trimmed. */
export function requireText(value, field, max) {
  if (typeof value !== 'string' || !value.trim()) throw new HttpError(400, `${field} is required`);
  const text = value.trim();
  if (text.length > max) throw new HttpError(400, `${field} must be ${max} characters or fewer`);
  return text;
}
