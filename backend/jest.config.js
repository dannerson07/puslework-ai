module.exports = {
  testEnvironment: "<rootDir>/tests/customNodeEnv.js",
  setupFiles: ["<rootDir>/tests/setupEnv.js"],
  roots: ["<rootDir>/tests"],
  testMatch: ["**/*.test.js"],
  testTimeout: 60000,
  verbose: true,
};
