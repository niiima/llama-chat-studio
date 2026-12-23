/*
 * The error for a response of our API that is not ok. code and system
 * are set by lib/db/sendError.js when the database cannot be reached.
 */
export async function responseError(response, fallback) {
  const { message, code, system } = await response
    .json()
    .catch(() => ({}));

  return Object.assign(new Error(message || fallback), {
    code,
    system,
  });
}
