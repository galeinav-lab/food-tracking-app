/** @type {import("jest").Config} */
module.exports = {
    testEnvironment: "node",
    roots: ["<rootDir>/tests"],
    transform: { "^.+\\.ts$": ["ts-jest", { tsconfig: "<rootDir>/tests/tsconfig.json" }] },
    // Safety: fake env values before anything from the app is loaded, and no test can
    // reach the real Anthropic API.
    setupFiles: ["<rootDir>/tests/setup-env.ts"],
    moduleNameMapper: { "^@anthropic-ai/sdk$": "<rootDir>/tests/anthropic-mock.ts" },
    // The first run downloads the MongoDB binary.
    testTimeout: 120000,
    silent: true, // the app logs every request
};
