const EXPECTED = ["database_unavailable", "app_unavailable"];

/*
 * For errors that the person is told about. A database that cannot be
 * reached is not a bug, and "next dev" covers the page for each
 * console.error, so that is only a warning.
 */
export function logError(where, error) {
  if (EXPECTED.includes(error?.code)) {
    console.warn(where, error.message);
  } else {
    console.error(where, error);
  }
}
