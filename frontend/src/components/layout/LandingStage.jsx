// The room the city dives through on the home page: an empty block two screens tall.
// The city itself is the fixed backdrop of the shared frame (CityBackdrop in PlanetLayout),
// so Home and Events show the same city without loading it again.
export function LandingStage() {
  return <div className="landing-track" aria-hidden="true" data-landing-stage />;
}
