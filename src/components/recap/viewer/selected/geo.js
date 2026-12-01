const refreshPlaces = () => {
  FACTS.places = derivePlaces(GEO_ROWS, LOG.places);
  FACTS.travel = deriveTravel(GEO_ROWS, LOG.places, LOG.home);
  const option = placeOption();
  if (option) {
    STYLES.places = option;
    FACTS.records.places = FACTS.places.ids;
  } else {
    delete STYLES.places;
    delete FACTS.records.places;
  }
};
