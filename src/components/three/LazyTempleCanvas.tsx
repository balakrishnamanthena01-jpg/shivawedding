"use client";

import dynamic from "next/dynamic";

export const LazyTempleCanvas = dynamic(
  () => import("./TempleWorldCanvas").then((mod) => mod.TempleWorldCanvas),
  { ssr: false }
);
