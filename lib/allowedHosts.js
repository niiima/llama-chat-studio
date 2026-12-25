/*
 * A regular expression for the host names that may use the API: this
 * computer, any IP address, and the names in ALLOWED_HOSTS, separated
 * by commas.
 *
 * A website can point its own name at this computer, and would then
 * read the chats as if it were the app. It cannot do that with an IP
 * address. Next.js compares the name without its port, and an IPv6
 * address only up to its first colon.
 *
 * CommonJS, because next.config.js loads it.
 */
function allowedHosts(extra = "") {
  const names = extra
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean)
    .map((name) => name.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&"));

  return [
    "localhost",
    ".+\\.localhost",
    "\\d+\\.\\d+\\.\\d+\\.\\d+",
    "\\[.*",
    ...names,
  ].join("|");
}

module.exports = { allowedHosts };
