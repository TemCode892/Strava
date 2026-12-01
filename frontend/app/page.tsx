"use client";

import { AppStateProvider } from "../src/context/AppStateContext";
import { FitnessApp } from "../src/FitnessApp";

export default function Home() {
  return (
    <AppStateProvider>
      <FitnessApp />
    </AppStateProvider>
  );
}
