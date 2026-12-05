module.exports = {
  testEnvironment: 'jsdom',
  // Only the frontend: Jest must not walk backend/, its vendor/ included (ADR-003).
  roots: ['<rootDir>/src'],
  setupFilesAfterEnv: ['<rootDir>/src/setupTests.ts'],
};
