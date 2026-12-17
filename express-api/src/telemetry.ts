import { register } from "node:module";
import { startNodeSdk } from "@opentelemetry/sdk-node";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { PrismaInstrumentation } from "@prisma/instrumentation";

if (process.env.OTEL_EXPORTER_OTLP_ENDPOINT) {
  register("@opentelemetry/instrumentation/hook.mjs", import.meta.url);

  const sdk = startNodeSdk({
    logLevel: "warn",
    resourceAttributes: { "service.name": process.env.OTEL_SERVICE_NAME ?? "expense-api" },
    instrumentations: [
      getNodeAutoInstrumentations({
        "@opentelemetry/instrumentation-fs": { enabled: false },
        "@opentelemetry/instrumentation-dns": { enabled: false },
        "@opentelemetry/instrumentation-net": { enabled: false },
      }),
      new PrismaInstrumentation(),
    ],
  });

  process.once("beforeExit", () => sdk.shutdown());
}
