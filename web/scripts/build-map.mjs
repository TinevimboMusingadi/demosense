// Projects a county GeoJSON (e.g. Plotly's geojson-counties-fips.json filtered to one state)
// into SVG paths so the app needs no map library at runtime.
//   node scripts/build-map.mjs <input.geojson> <statefips> <output.json>
import { readFileSync, writeFileSync } from "node:fs";
import { geoConicConformal, geoPath } from "d3-geo";

const [input, stateFips = "06", output = "src/data/ca-counties.json"] = process.argv.slice(2);
const geo = JSON.parse(readFileSync(input, "utf8"));
const features = geo.features.filter((f) => String(f.id).startsWith(stateFips));
const fc = { type: "FeatureCollection", features };
const W = 600, H = 680;
const projection = geoConicConformal().parallels([34, 40.5]).rotate([120, 0]).fitSize([W, H], fc);
const path = geoPath(projection).digits(1);
const counties = features.map((f) => {
  const [cx, cy] = path.centroid(f);
  return { fips: String(f.id), name: f.properties.NAME, d: path(f), cx: Math.round(cx), cy: Math.round(cy) };
}).sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(output, JSON.stringify({ viewBox: `0 0 ${W} ${H}`, counties }));
console.log(`${counties.length} counties -> ${output}`);
