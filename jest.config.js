/** @type {import('jest').Config} */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  testMatch: ["**/__tests__/**/*.test.ts"],
  // Worktrees under .claude/ are full copies of this project, tests included —
  // without ignoring them, jest runs every suite several times over. Anchored to
  // <rootDir> so that a checkout which itself lives inside a worktree still
  // finds its own tests instead of ignoring the whole project.
  testPathIgnorePatterns: ["/node_modules/", "/.expo/", "<rootDir>/.claude/"],
  modulePathIgnorePatterns: ["<rootDir>/.claude/"],
  moduleFileExtensions: ["ts", "tsx", "js"],
  collectCoverageFrom: ["lib/domain/**/*.ts"],
};
