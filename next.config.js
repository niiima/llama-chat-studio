module.exports = {
  // The dev badge would cover the settings button. Errors still show.
  devIndicators: false,
  // These two stop "next dev" from writing an AGENTS.md file into the project.
  agentRules: false,
  experimental: { agentUpgrade: false },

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
