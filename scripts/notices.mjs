import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
const license = readFileSync(new URL("public/apache-2.0.txt", root), "utf8");

// Only the browser runtime is distributed. Include the separately fetched
// weights explicitly because package metadata doesn't cover them.
export function notices() {
  const packages = Object.keys(manifest.dependencies).map((name) => {
    const metadata = JSON.parse(readFileSync(new URL(`node_modules/${name}/package.json`, root), "utf8"));
    if (name === "@supabase/auth-js" && metadata.license === "MIT") {
      const dir = new URL(`node_modules/${name}/`, root);
      const require = createRequire(new URL("package.json", dir));
      return [`${name} ${metadata.version} · MIT`, readFileSync(new URL("LICENSE", dir), "utf8"),
        "tslib", readFileSync(require.resolve("tslib/LICENSE.txt"), "utf8")].join("\n");
    }
    if (name !== "@mediapipe/tasks-vision" || metadata.license !== "Apache-2.0") {
      throw new Error(`Review the third-party notices for ${name}`);
    }
    return `${metadata.name} ${metadata.version} · ${metadata.license}
Google MediaPipe contributors
https://github.com/google-ai-edge/mediapipe`;
  });
  return [
    "Laser Head · Third-party notices",
    ...packages,
    `MediaPipe Selfie Multiclass 256×256, float32 v1 · Apache-2.0
https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Multiclass`,
    license,
  ].join("\n\n");
}

export function noticesPlugin() {
  const fileName = "third-party-notices.txt";
  return {
    name: "laser-head-notices",
    generateBundle() {
      this.emitFile({ type: "asset", fileName, source: notices() });
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split("?")[0] !== server.config.base + fileName) return next();
        response.setHeader("Content-Type", "text/plain; charset=utf-8");
        response.end(notices());
      });
    },
  };
}
