import type { Config } from "@react-router/dev/config";

export default {
  // Config options...
  // Server-side render by default, to enable SPA mode set this to `false`
  ssr: true,
  // TLS terminates at the trusted edge; the app still validates the full Origin.
  allowedActionOrigins: ["sempra.be"],
} satisfies Config;
