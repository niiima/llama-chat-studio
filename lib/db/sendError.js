import { isLocalDatabase } from "../../config/db.js";

const CONNECTION_ERRORS = new Set([
  "MongooseServerSelectionError",
  "MongoServerSelectionError",
  "MongoNetworkError",
  "MongoNetworkTimeoutError",
  "MongoNotConnectedError",
  "MongoTopologyClosedError",
  "MongoPoolClearedError",
  "MongoPoolClosedError",
]);

const isConnectionError = (error) =>
  CONNECTION_ERRORS.has(error?.name) ||
  // Mongoose, when the connection was lost before the query.
  /bufferCommands = false/.test(error?.message);

/*
 * The answer to a request that failed. When MongoDB cannot be
 * reached, the page gets a code for it, and "system", which tells it
 * how MongoDB is started there.
 */
export function sendError(res, where, error, message) {
  if (isConnectionError(error)) {
    console.warn(`${where}: MongoDB cannot be reached.`, error.message);

    return res.status(503).json({
      success: false,
      code: "database_unavailable",
      message: isLocalDatabase
        ? "MongoDB isn't running."
        : "The database can't be reached.",
      system: isLocalDatabase ? process.platform : "remote",
    });
  }

  console.error(`${where}:`, error);

  return res.status(500).json({
    success: false,
    message,
    error: error.message,
  });
}
