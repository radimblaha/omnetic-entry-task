module.exports = {
  testEnvironment: 'jsdom',
  // Only the frontend: Jest must not walk backend/, its vendor/ included (ADR-003).
  roots: ['<rootDir>/src'],
  setupFilesAfterEnv: ['<rootDir>/src/setupTests.ts'],
  // Vite imports an asset file as its URL; Jest gets a stub.
  moduleNameMapper: {'\\.svg$': '<rootDir>/src/test/fileStub.ts'},
};
