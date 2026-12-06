// Search places using OpenStreetMap Nominatim
export async function searchPlaces(query) {
  if (!query || query.trim().length < 3) return [];

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
    const data = await res.json();

    return data.map((item) => ({
      name: item.display_name,
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
    }));
  } catch (err) {
    console.error('Place search failed:', err);
    return [];
  }
}

// Fetch shortest road route, distance (km), and duration (min) via OSRM
export async function getRoadRoute(startLat, startLng, endLat, endLng) {
  try {
    // OSRM expects longitude,latitude order
    const url = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    const data = await res.json();

    if (data.code === 'Ok' && data.routes.length > 0) {
      const route = data.routes[0];
      // Convert GeoJSON [lng, lat] pairs to Leaflet [lat, lng] pairs
      const coordinates = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);

      return {
        coordinates,
        distanceKm: (route.distance / 1000).toFixed(2),
        durationMin: Math.max(1, Math.round(route.duration / 60)),
      };
    }
    return null;
  } catch (err) {
    console.error('OSRM route fetch failed:', err);
    return null;
  }
}