import type { Metadata } from "next";
import nexonFootballGothic from "@/app/_fonts/nexon-football-gothic";
import outfit from "@/app/_fonts/outfit";

import { NotFoundView } from "@/components/common/not-found-view";

import "./globals.css";

export const metadata: Metadata = {
  title: "404 - Record not found - Joe's Blue Archive Tools",
  description: "The path you requested is not in my database.",
};

export default function GlobalNotFound() {
  return (
    <html lang="en" className={`h-full ${outfit.variable}`}>
      <body
        className={`${nexonFootballGothic.variable} antialiased h-full bg-background text-foreground`}
      >
        <main className="flex min-h-full flex-col p-4">
          <NotFoundView
            code="404"
            description="The path you requested is not in my database."
            homeLabel="Go back home"
            planaLabels={{
              headpat: "Pat Plana's head",
              leftCheek: "Pinch Plana's cheek on the left",
              rightCheek: "Pinch Plana's cheek on the right",
            }}
            quote="Sensei, I searched every directory I have access to. This page does not exist."
            title="Record not found"
          />
        </main>
      </body>
    </html>
  );
}
