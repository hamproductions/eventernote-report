import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import vike from "vike/plugin";
import tsconfigPaths from "vite-tsconfig-paths";
import { join } from "path";
import { fileURLToPath } from "url";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  define: {
    "import.meta.env.VITE_VIEWER_REVISION": JSON.stringify(createHash("sha256").update(readFileSync(join(__dirname, "public/recap-viewer.html"))).digest("hex").slice(0, 12))
  },
  plugins: [
    tsconfigPaths(),
    react({
      babel: {
        plugins: [["babel-plugin-react-compiler", {}]]
      }
    }),
    vike()
  ],
  resolve: {
    alias: {
      "~": join(__dirname, "./src"),
      "styled-system": join(__dirname, "./styled-system")
    }
  },
  server: {
    port: 5173,
    strictPort: false
  },
  build: {
    outDir: "dist",
    emptyOutDir: true
  }
});
