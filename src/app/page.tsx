import React from "react";
import { JourneyProvider } from "@/lib/journey-store";
import { TempleWorldCanvas } from "@/components/three/TempleWorldCanvas";
import { NavigationChrome } from "@/components/ui/NavigationChrome";
import { WeddingJourneyDocument } from "@/components/sections/WeddingJourneyDocument";

export default function HomePage() {
  return (
    <JourneyProvider>
      <div className="relative min-h-screen w-full overflow-x-clip">
        <TempleWorldCanvas />
        <NavigationChrome />
        <WeddingJourneyDocument />
      </div>
    </JourneyProvider>
  );
}
