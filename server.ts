import "dotenv/config";
// @ts-ignore
import express from "express";
// @ts-ignore
import path from "path";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Proxy for Geocoding API
  app.get("/api/geocode", async (req, res) => {
    try {
      const { latlng, address } = req.query;
      const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;
      
      let url = `https://maps.googleapis.com/maps/api/geocode/json?key=${apiKey}`;
      if (latlng) url += `&latlng=${latlng}`;
      if (address) url += `&address=${encodeURIComponent(address as string)}`;
      
      const response = await fetch(url);
      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Geocoding API error:", error);
      res.status(500).json({ error: "Failed to fetch geocoding data" });
    }
  });

  // Proxy for Routes API
  app.post("/api/routes", async (req, res) => {
    try {
      const { origin, destination } = req.body;
      const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;
      
      const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey || '',
          'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline'
        },
        body: JSON.stringify({
          origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
          destination: { location: { latLng: { latitude: destination.lat, longitude: destination.lng } } },
          travelMode: 'DRIVE',
          routingPreference: 'TRAFFIC_AWARE_OPTIMAL'
        })
      });
      
      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Routes API error:", error);
      res.status(500).json({ error: "Failed to compute routes" });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
