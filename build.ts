import { getContextUseBuildOptions } from "@context-use/context-use/build";
import { mkdir } from "node:fs/promises";

const host = process.argv.includes("--host");
await mkdir("dist", { recursive: true });

// The helper stages the SQLite migrations under the name the runtime expects.
const context = await getContextUseBuildOptions();
try {
  const result = await Bun.build({
    entrypoints: ["server.ts"],
    target: "bun",
    minify: true,
    plugins: context.plugins,
    external: context.external,
    compile: {
      ...(host ? {} : { target: "bun-linux-x64" as const }),
      outfile: host ? "dist/nexus-local" : "dist/nexus",
      assets: context.assets,
      autoloadDotenv: false,
      autoloadBunfig: false,
    },
  });
  if (!result.success) throw new AggregateError(result.logs, "Build failed");
} finally {
  await context.dispose();
}
