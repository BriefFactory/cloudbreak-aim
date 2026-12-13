import base from './playwright.config';

export default {
  ...base,
  timeout: 120_000,
  testIgnore: undefined,
  testMatch: /screenshots\.spec\.ts/,
};