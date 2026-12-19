import "@fontsource-variable/dm-sans";
import "./style.css";

export const metadata = {
  title: "Simbi · StudyFold Learning Workspace",
  description:
    "Playful AI-assisted study companion with Simbi the owl mascot, study kits, spaced revision, Book 1 OCR explorer, and progressive tutor hints.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600&family=Nunito:wght@700;800&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
