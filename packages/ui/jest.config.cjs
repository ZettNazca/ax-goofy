/** @type {import('jest').Config} */
const path = require("path");

const reactDir = path.dirname(
  require.resolve("react/package.json", { paths: [__dirname] })
);
const reactDomDir = path.dirname(
  require.resolve("react-dom/package.json", { paths: [__dirname] })
);

module.exports = {
  preset: "ts-jest",
  testEnvironment: "jsdom",
  testMatch: ["<rootDir>/src/**/__tests__/**/*.test.(ts|tsx)"],
  moduleFileExtensions: ["ts", "tsx", "js"],
  transform: {
    "^.+\\.(ts|tsx)$": ["ts-jest", { tsconfig: "tsconfig.json" }],
  },
  moduleNameMapper: {
    "\\.(css|less|scss|sass)$": "identity-obj-proxy",
    "^react$": path.join(reactDir, "index.js"),
    "^react-dom$": path.join(reactDomDir, "index.js"),
  },
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
};
