import type { MetadataRoute } from "next";

// Makes Chow Run installable to the home screen (PWA).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Chow Run",
    short_name: "Chow Run",
    description: "Get the crew's order right.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f5f0",
    theme_color: "#3d5a3a",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
