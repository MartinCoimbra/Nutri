import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NutriTrack",
    short_name: "NutriTrack",
    description: "Seguimiento diario de tu plan nutricional",
    start_url: "/",
    display: "standalone",
    background_color: "#f3efe6",
    theme_color: "#1e4d3a",
    lang: "es",
  };
}
