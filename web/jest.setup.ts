// Global test setup — runs before each test file.

// Polyfill TextEncoder/TextDecoder for jsdom (needed by Next.js internals).
import { TextEncoder, TextDecoder } from "util";

Object.assign(globalThis, { TextEncoder, TextDecoder });
