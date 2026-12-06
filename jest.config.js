module.exports = {
  // jsdom, with the Fetch API classes TanStack Router's redirects need.
  testEnvironment: '<rootDir>/src/test/jsdomEnvironment.ts',
  // Only the frontend: Jest must not walk backend/, its vendor/ included (ADR-003).
  roots: ['<rootDir>/src'],
  setupFilesAfterEnv: ['<rootDir>/src/setupTests.ts'],
  // Vite imports an asset file as its URL; Jest gets a stub.
  moduleNameMapper: {'\\.svg$': '<rootDir>/src/test/fileStub.ts'},
};
