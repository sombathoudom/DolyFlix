# nuxt-ts-movie

This project was created with [Better-T-Stack](https://github.com/AmanVarshney01/create-better-t-stack), a modern TypeScript stack that combines Nuxt, Self, ORPC, and more.

## Features

- **TypeScript** - For type safety and improved developer experience
- **Nuxt** - The Intuitive Vue Framework
- **TailwindCSS** - Utility-first CSS for rapid UI development
- **shadcn/ui** - Reusable UI components
- **oRPC** - End-to-end type-safe APIs with OpenAPI integration
- **Biome** - Linting and formatting
- **Starlight** - Documentation site with Astro

## Getting Started

First, install the dependencies:

```bash
npm install
```

Then, run the development server:

```bash
npm run dev
```

Open [http://localhost:3001](http://localhost:3001) in your browser to see the fullstack application.

## Environment Variables

Create a `.env` file in the project root for server-only API settings:

```bash
DRAMABOX_BASE_URL=https://dramabox.sansekai.my.id
DRAMABOX_TIMEOUT_MS=10000
NUXT_PUBLIC_SITE_URL=http://localhost:3001
```

`DRAMABOX_BASE_URL` is used only on the server side so the upstream API is hidden from browser requests.
You can set it to:
- `https://dramabox.sansekai.my.id`
- or even `https://dramabox.sansekai.my.id/api/dramabox/vip` (it will be normalized automatically).

## Git Hooks and Formatting

- Format and lint fix: `npm run check`

## Project Structure

```
nuxt-ts-movie/
├── apps/
│   └── web/         # Fullstack application (Nuxt)
│   ├── docs/        # Documentation site (Astro Starlight)
├── packages/
│   ├── api/         # API layer / business logic
```

## Available Scripts

- `npm run dev`: Start all applications in development mode
- `npm run build`: Build all applications
- `npm run check-types`: Check TypeScript types across all apps
- `npm run check`: Run Biome formatting and linting
- `cd apps/docs && npm run dev`: Start documentation site
- `cd apps/docs && npm run build`: Build documentation site
