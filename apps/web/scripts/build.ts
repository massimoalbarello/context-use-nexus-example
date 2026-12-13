import { join } from 'node:path';
import { getContextUseBuildOptions } from '@context-use/context-use/build';

const target = process.env.BUILD_TARGET;
if (target && target !== 'bun-linux-x64') {
  throw new Error('BUILD_TARGET must be bun-linux-x64 or unset for a host build.');
}
const context = await getContextUseBuildOptions();
try {
  const result = await Bun.build({
    entrypoints: [join(import.meta.dir, '../backend/src/main.ts')],
    plugins: context.plugins,
    external: context.external,
    compile: {
      outfile: join(import.meta.dir, '../dist/app'),
      execArgv: ['--smol'],
      ...(target ? { target: 'bun-linux-x64' as const } : {}),
      assets: [join(import.meta.dir, '../dist/public'), ...context.assets],
      autoloadDotenv: false,
      autoloadBunfig: false,
    },
    bytecode: true,
    format: 'esm',
    naming: { asset: '[dir]/[name].[ext]' },
    minify: { whitespace: true, syntax: true },
    target: 'bun',
  });
  if (!result.success) {
    throw new AggregateError(result.logs, 'Nexus compilation failed');
  }
} finally {
  await context.dispose();
}
