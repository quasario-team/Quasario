import { Outlet } from "react-router-dom";
import { BottomNav } from "./BottomNav";
import { CityBackdrop } from "./CityBackdrop";

// Phase 26: the planet and the bottom bar belong to this frame, not to a page.
// Going from Home to Events and back only changes the page inside <Outlet />,
// so the planet keeps turning and is not loaded again.
export function PlanetLayout() {
  return (
    <>
      <CityBackdrop />
      <BottomNav />
      <Outlet />
    </>
  );
}
