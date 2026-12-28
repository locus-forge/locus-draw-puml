import { spawnSync } from "node:child_process";
import { javaBinary } from "../src/standalone/node/tools.js";

// The reference renderer reads the original source with native include handling.
const java = await javaBinary(process.env);
export function nativePlantuml(path: string, args: string[]) {
  if (!path.endsWith(".jar")) return spawnSync(path, args, { encoding: "utf8" });
  if (!java) throw new Error("The native reference renderer requires Java.");
  return spawnSync(java, ["-Djava.awt.headless=true", "-jar", path, ...args], { encoding: "utf8" });
}
