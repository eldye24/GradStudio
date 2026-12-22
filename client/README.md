# GradStudio frontend

## Run GradStudio (Windows)

From `client/`, run `npm.cmd run dev` and open http://localhost:4173.
For a production preview, stop dev, run `npm.cmd run build`, then `npm.cmd run preview` and open the same URL.

Dev and preview both use port 4173 with `strictPort: true`, so they cannot run simultaneously. An occupied port causes a startup error; Vite will not switch ports. Do not stop an unrelated process to free the port.

Both modes proxy relative `/api` requests to `http://localhost:3001`. Follow [BACKEND.md](../BACKEND.md) to start Express and [FRONTEND.md](../FRONTEND.md) for the demo accounts and routes. Sign in again if you previously used the app on `localhost:5173`.

## VNPay payments

Configure merchant credentials only in `server/.env`. The gateway return URL is `http://localhost:4173/payment/vnpay-return`.

The booking page starts the deposit checkout. The gallery starts the remaining payment when the server allows it. The return page submits the unchanged signed query with the customer's token to the backend for verification. See [Payment flow](../FRONTEND.md#luồng-thanh-toán) for eligibility, results and recovery behavior.

## Checks

From the repository root:

```powershell
node --test client/test/vnpay.test.mjs
npm.cmd --prefix client run lint
npm.cmd --prefix client run build
```

Client transport tests use controlled responses. Verify payments separately through VNPay Sandbox.
