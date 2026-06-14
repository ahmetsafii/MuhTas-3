import { useState } from 'react';  
import { ComposableMap, Geographies, Geography, Marker } from '@vnedyalk0v/react19-simple-maps';

// Use land-110m for a seamless global silhouette without country borders
const geoUrl = "https://unpkg.com/world-atlas@2.0.2/countries-110m.json";

const regionCoordinates: Record<string, [number, number]> = {
  "North America": [-100, 45],
  "Europe": [15, 52],
  "Middle East": [45, 25],
  "Asia": [105, 35],
};

export const SalesMap = ({ data }: { data: any[] }) => {
  const [hoveredRegion, setHoveredRegion] = useState<string | null>(null);

  return (
    // Removed all background/border logic here to let it "float"
    <div className="w-full h-full bg-transparent">
      <ComposableMap
        projection="geoMercator"
        projectionConfig={{ scale: 140, center: [0, 40] as any }}
        className="w-full h-full outline-none"
      >
        <Geographies geography={geoUrl}>
          {({ geographies }) =>
            geographies
              .filter(geo => geo.properties.name !== "Antarctica")
              .map((geo) => (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  fill="#1e293b" // Slate-800
                  stroke="none"  // <--- REMOVED COUNTRY LINES
                  style={{
                    default: { outline: "none" },
                    hover: { fill: "#2d3a4f", outline: "none" },
                    pressed: { outline: "none" },
                  }}
                />
              ))
          }
        </Geographies>

        {data.map((region) => {
          const coords = regionCoordinates[region.region_name];
          if (!coords) return null;
          const isHovered = hoveredRegion === region.region_name;

          return (
            <Marker 
              key={region.region_name} 
              coordinates={coords as any}
              onMouseEnter={() => setHoveredRegion(region.region_name)}
              onMouseLeave={() => setHoveredRegion(null)}
            >
              {/* Glow Effect */}
              <circle r={isHovered ? 20 : 12} fill="#6366f1" opacity={isHovered ? 0.3 : 0.15} className="transition-all duration-500" />
              <circle r={6} fill="#6366f1" />
              
              <text
                textAnchor="middle"
                y={-15}
                className={`fill-slate-200 text-[11px] font-medium transition-opacity duration-300 pointer-events-none ${isHovered ? 'opacity-100' : 'opacity-60'}`}
              >
                {region.region_name} ({region.sales_count})
              </text>
            </Marker>
          );
        })}
      </ComposableMap>
    </div>
  );
};