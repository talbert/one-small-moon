// Everything that a file in src/native/pages needs, from one place:
//   import { page, column, heading, ours, navigation, ... } from '../kit.mjs';
// core.mjs   ids, values, targets, nodes, page()      look.mjs   text, buttons, boxes, tabs, colors
// data.mjs   our brokers, lookups, preferences         links.mjs  open another page, windows
// Each export has a comment in its file.
export * from './parts/core.mjs';
export * from './parts/look.mjs';
export * from './parts/data.mjs';
export * from './parts/links.mjs';
