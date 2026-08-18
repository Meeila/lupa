/** @type {import('jest').Config} */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  testMatch: ["**/__tests__/**/*.test.ts"],
  // Worktrees under .claude/ are full copies of this project, tests included —
  // without ignoring them, jest runs every suite several times over.
  testPathIgnorePatterns: ["/node_modules/", "/.expo/", "/\\.claude/"],
  modulePathIgnorePatterns: ["/\\.claude/"],
  moduleFileExtensions: ["ts", "tsx", "js"],
  collectCoverageFrom: ["lib/domain/**/*.ts"],
};
