import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" makes the built site work under any address, including https://NAME.github.io/REPOSITORY/
export default defineConfig({
  base: "./",
  plugins: [react()],
});
