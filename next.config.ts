import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Aplikacja jest w całości dynamiczna (kalendarz i rezerwacje z bazy),
  // więc na razie nie włączamy Cache Components.
  serverExternalPackages: ["pdfkit"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
