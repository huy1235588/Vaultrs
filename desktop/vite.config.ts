import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import fs from "node:fs";
import path from "node:path";

const projectRoot = fs.realpathSync.native(__dirname);

// https://vite.dev/config/
export default defineConfig({
    root: projectRoot,
    plugins: [react(), tailwindcss()],

    // Path aliases
    resolve: {
        alias: {
            "@": path.resolve(projectRoot, "./src"),
        },
    },

    // Tauri expects a fixed port, fail if that port is not available
    server: {
        port: 1420,
        strictPort: true,
        watch: {
            ignored: [
                "**/src-tauri/target/**",
                "**/target/**",
            ],
        },
    },

    // Prevent Vite from obscuring Rust errors
    clearScreen: false,

    // Env variables starting with TAURI_ are passed to the Tauri backend
    envPrefix: ["VITE_", "TAURI_"],

    build: {
        // Tauri uses Chromium on Windows and WebKit on macOS/Linux
        target:
            process.env.TAURI_PLATFORM === "windows"
                ? "chrome105"
                : "safari13",
        // Produce sourcemaps for debug builds only
        sourcemap: !!process.env.TAURI_DEBUG,
        // Don't minify for debug builds
        minify: !process.env.TAURI_DEBUG ? "oxc" : false,
        rolldownOptions: {
            output: {
                codeSplitting: {
                    groups: [
                        {
                            name: "react-vendor",
                            test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                        },
                        {
                            name: "radix-ui",
                            test: /[\\/]node_modules[\\/]@radix-ui[\\/]/,
                        },
                        {
                            name: "lucide",
                            test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
                        },
                        {
                            name: "tanstack",
                            test: /[\\/]node_modules[\\/]@tanstack[\\/]/,
                        },
                        {
                            name: "tauri",
                            test: /[\\/]node_modules[\\/]@tauri-apps[\\/]/,
                        },
                    ],
                },
            },
        },
    },
});
