import React from 'react';
import { createPortal } from 'react-dom';

/**
 * Renders children straight under <body> in a node that is hidden on screen
 * and is the only thing shown when printing (see .print-root in index.css).
 * Printing from inside a scrolling modal otherwise prints the app behind it,
 * cuts the sheet off at the viewport, or prints a blank page.
 */
export const PrintPortal: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  createPortal(<div className="print-root">{children}</div>, document.body);
