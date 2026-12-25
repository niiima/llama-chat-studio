// Answers for every API route under a host name that is not allowed,
// see next.config.js.
export default function handler(req, res) {
  res.status(403).json({
    success: false,
    message:
      "The app does not answer under this address. Add its name to ALLOWED_HOSTS in the .env file.",
  });
}
