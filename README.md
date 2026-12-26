# React foundation

This project uses React, Vite, strict TypeScript, and Tailwind CSS. The application entry point provides a TanStack Query client. Feature code can create Zustand stores and Zod schemas as needed.

Run `npm ci` to install dependencies and `npm run dev` to start the development server.

## Verification

- `npm run lint` checks the JavaScript configuration and TypeScript source.
- `npm run typecheck` runs the TypeScript compiler without emitting files.
- `npm test` runs Vitest with jsdom, React Testing Library, and jest-dom matchers.
- `npm run build` creates the production bundle in `dist/`.
