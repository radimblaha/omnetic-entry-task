// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

// TanStack Router scrolls to the top after a navigation, and jsdom does not implement
// `window.scrollTo` (it logs "Not implemented: window.scrollTo").
window.scrollTo = () => {};
