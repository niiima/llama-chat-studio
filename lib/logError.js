const EXPECTED = [
  "database_unavailable",
  "app_unavailable",
  "chat_not_found",
  "deletion_refused",
];

/*
 * For errors that the person is told about. A database that cannot be
 * reached is not a bug, nor is a chat that was deleted meanwhile, and
 * "next dev" covers the page for each console.error, so those are only
 * warnings.
 */
export function logError(where, error) {
  if (EXPECTED.includes(error?.code)) {
    console.warn(where, error.message);
  } else {
    console.error(where, error);
  }
}
