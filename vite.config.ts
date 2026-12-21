import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import dts from "vite-plugin-dts";

// Library build for a pi extension: one ES module at dist/index.js, with
// the peer packages and Node built-ins left external for pi to provide.
// Declaration files keep the source tree's shape under dist/src/, which is
// where the package manifest's types entry points, so the declaration
// plugin's entry root is the project root rather than src/.
export default defineConfig(({ command }) => ({
  plugins:
    command === "build"
      ? [dts({ tsconfigPath: "./tsconfig.build.json", entryRoot: "." })]
      : [],
  build: {
    lib: {
      entry: fileURLToPath(new URL("./src/index.ts", import.meta.url)),
      formats: ["es"],
      fileName: () => "index.js",
    },
    rollupOptions: {
      external: [/^@earendil-works\//, "@napi-rs/image", /^node:/],
    },
  },
}));
