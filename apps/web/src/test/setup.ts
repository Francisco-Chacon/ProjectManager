import { vi } from "vitest";
import React from "react";
import "@testing-library/jest-dom";

global.React = React;

beforeEach(() => {
  vi.restoreAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});
