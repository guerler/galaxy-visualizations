import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { viteConfigCharts } from "./vite.config.charts.js";

export default defineConfig({
    ...viteConfigCharts,
    resolve: {
        ...viteConfigCharts.resolve,
        alias: {
            ...viteConfigCharts.resolve.alias,
            // The AI assistant's voice input is an ES module only, reached through CommonJS kepler.gl builds
            "react-audio-voice-recorder": fileURLToPath(
                new URL(
                    "./node_modules/react-audio-voice-recorder/dist/react-audio-voice-recorder.es.js",
                    import.meta.url,
                ),
            ),
        },
    },
});
