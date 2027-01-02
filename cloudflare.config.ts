import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "metronome",
    compatibilityDate: "2026-10-31",
  },
});
