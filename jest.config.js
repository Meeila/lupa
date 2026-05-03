/** @type {import('jest').Config} */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  testMatch: ["**/__tests__/**/*.test.ts"],
  testPathIgnorePatterns: ["/node_modules/", "/.expo/"],
  moduleFileExtensions: ["ts", "tsx", "js"],
  collectCoverageFrom: ["lib/domain/**/*.ts"],
};
