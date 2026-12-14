# React + Vite

## Run GradStudio (Windows)

From `client/`, run `npm.cmd run dev` and open http://localhost:4173.
For a production preview, stop dev, run `npm.cmd run build`, then `npm.cmd run preview` and open the same URL.

Dev and preview both use port 4173 with `strictPort: true`, so they cannot run simultaneously. An occupied port causes a startup error; Vite will not switch ports. Do not stop an unrelated process to free the port.

Both modes retain the relative `/api` proxy to localhost:3001. Follow [BACKEND.md](../BACKEND.md) to run Express for PA#4 and [FRONTEND.md](../FRONTEND.md) for frontend instructions. Sessions from localhost:5173 are not shared with localhost:4173; sign in again. The port change does not implement or verify frontend VNPay payments.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
