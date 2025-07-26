import { defineConfig } from "tsup";
import chokidar from "chokidar";
import { readFile, writeFile } from "fs/promises";
import { spawn, spawnSync } from "child_process";

let running = false;

export default defineConfig({
  entry: ["src/index.ts"], // 服务端入口文件
  dts: true, // 生成类型声明
  clean: true,
  esbuildOptions(options) {
    // 关键：配置 JSX 编译
    options.jsx = "automatic"; // 或 'preserve'
    options.jsxImportSource = "react"; // 指定 React 运行时
  },
  onSuccess: async () => {
    if (process.env.NODE_ENV !== "development") {
      return;
    }
    if (running) {
      return;
    }
    const childProcess = spawn("npx", ["tsx", "watch", "./dist/index.js"], {
      stdio: [0, 0, 0],
    });
    running = true;
    chokidar
      .watch("../../../low-code/src/pages/waterfall/ssr.tsx")
      .on("change", async (path, stat) => {
        console.log(`外部文件变更: ${path}`);
        if (!childProcess.kill("SIGTERM") && !childProcess.killed) {
          console.log("force kill");
          childProcess.kill("SIGKILL");
        }
        running = false;
        const content = await readFile("./src/constant.ts");
        await writeFile("./src/constant.ts", content);
      });
  },
  // 排除浏览器环境依赖
  // noExternal: ["react", "react-dom", "low-code"],
  external: ["react", "react-dom", "@mui/material"],
  // 处理 CSS 等非 JS 资源
  loader: {
    ".css": "empty", // 忽略 CSS 导入
    ".scss": "empty", // 忽略 SCSS 导入
    ".svg": "text", // 将 SVG 作为文本导入
  },
});
