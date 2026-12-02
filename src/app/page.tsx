import React from "react";
import { JourneyProvider } from "@/lib/journey-store";
import { LazyTempleCanvas } from "@/components/three/LazyTempleCanvas";
import { NavigationChrome } from "@/components/ui/NavigationChrome";
import { WeddingJourneyDocument } from "@/components/sections/WeddingJourneyDocument";

export default function HomePage() {
  return (
    <JourneyProvider>
      <div className="relative min-h-screen w-full overflow-x-clip">
        <LazyTempleCanvas />
        <NavigationChrome />
        <WeddingJourneyDocument />
      </div>
    </JourneyProvider>
  );
}
