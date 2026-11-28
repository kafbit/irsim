# Remote host: bind address and link host

## Goal
Run irsim on a remote box (a VPS on a tailnet) and open boards from a laptop or a phone.

## Approach
- `IRSIM_HOST` sets the address the canvas server binds (`HOSTNAME` for Next). Default `127.0.0.1`.
- `IRSIM_PUBLIC_HOST` sets the host in every link shown to a person or an agent: `http://<IRSIM_PUBLIC_HOST>:<port>`. Default `localhost`.
- Internal probes and API calls keep `http://localhost:<port>`.

## Decisions
- Two variables: a bind address (`0.0.0.0`) is not a usable link, and a link host (`kafbit-staging-1`) is not a bind address.
- Internal calls stay on loopback. `0.0.0.0` includes loopback. A bind address that excludes loopback is not supported and the README says so.
- `app/src/lib/local-request.ts` is unchanged: update and restart stay loopback-only, so tailnet viewers cannot update or restart the server.
- `app/src/canvas/settings-dialog.tsx` is unchanged: it is a canvas screen (board-first workflow) and a remote viewer already has the right host in the address bar.

## Risks
- A remote box keeps the released version until the next release.
