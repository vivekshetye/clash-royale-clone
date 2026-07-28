import type { Metadata } from "next";
import { CrownfallGame } from "./game/CrownfallGame";

export const metadata: Metadata = {
  title: "Crownfall Arena",
  description: "Command an original fantasy army in a fast tactical arena battle.",
};

export default function Home() {
  return <CrownfallGame />;
}
