module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  setupFiles: ['<rootDir>/jest.setup.cjs'],
  setupFilesAfterEnv: ['@testing-library/jest-dom'],
  moduleNameMapper: { '\\.(jpg|jpeg|png|svg|webp)$': '<rootDir>/jest.fileMock.cjs' },
  testMatch: ['**/__tests__/**/*.test.ts?(x)']
};
