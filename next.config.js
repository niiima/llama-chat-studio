const { allowedHosts } = require("./lib/allowedHosts.js");

module.exports = {
  // The dev badge would cover the settings button. Errors still show.
  devIndicators: false,
  // These two stop "next dev" from writing an AGENTS.md file into the project.
  agentRules: false,
  experimental: { agentUpgrade: false },

  // Another website cannot reach the API through a name of its own.
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/api/:path*",
          missing: [
            { type: "host", value: `(?:${allowedHosts(process.env.ALLOWED_HOSTS)})` },
          ],
          destination: "/api/blocked-host",
        },
      ],
    };
  },

  compiler: {
    // Enables the styled-components SWC transform
    styledComponents: true,
  },
  // experimental: { appDir: true },
  // webpack(config) {
  //   config.experiments = { ...config.experiments, topLevelAwait: true };
  //   return config;
  // },
};
