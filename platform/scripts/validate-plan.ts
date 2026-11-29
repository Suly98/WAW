/* Phase 1 validation: measurements, furniture clearances, reachability, tours.
   Run: npm run validate   (exits 1 on any error) */
import { tower, towerHooks } from '../src/projects/residential-tower';
import { buildArchitecture, buildFurnitureLight } from '../src/engine/builder';
import { checkMeasurements, checkFurniture, checkReachability, checkTour, areaReport, type Issue } from '../src/engine/validate';

const M = (label: string, x: [number, number], z: [number, number], w: number, d: number) => ({ label, x, z, w, d });
const spec = [
  M('Flat 01 living (incl. hall strip)', [11.29, 14.69], [15.85, 21.85], 3.4, 6.0), M('Flat 01 kitchen', [14.87, 17.07], [17.3, 20.7], 2.2, 3.4), M('Flat 01 bedroom', [17.27, 20.77], [15.85, 20.15], 3.5, 4.3),
  M('Flat 01 bathroom', [17.27, 19.77], [20.25, 21.85], 2.5, 1.6), M('Flat 01 guest WC', [10.77, 12.77], [14.05, 15.65], 2.0, 1.6),
  M('Flat 02 living', [12.97, 17.87], [12.55, 15.65], 4.9, 3.1), M('Flat 02 kitchen', [17.87, 20.87], [12.55, 15.65], 3.0, 3.1), M('Flat 02 bedroom', [15.02, 19.82], [9.35, 12.35], 4.8, 3.0),
  M('Flat 02 bathroom', [12.57, 14.87], [9.35, 11.15], 2.3, 1.8), M('Flat 02 guest WC', [11.12, 12.42], [8.45, 10.95], 1.3, 2.5),
  M('Flat 03 living', [11.29, 14.69], [0.25, 5.95], 3.4, 5.7), M('Flat 03 kitchen', [14.87, 17.07], [1.3, 4.7], 2.2, 3.4), M('Flat 03 bedroom 1', [17.27, 20.77], [1.95, 5.95], 3.5, 4.0),
  M('Flat 03 bathroom 1', [17.27, 19.77], [0.25, 1.85], 2.5, 1.6), M('Flat 03 bedroom 2', [15.77, 20.77], [6.15, 9.15], 5.0, 3.0), M('Flat 03 bathroom 2', [14.07, 15.67], [6.15, 9.15], 1.6, 3.0),
  M('Flat 03 maid room', [10.77, 12.77], [6.15, 8.25], 2.0, 2.1), M('Flat 03 toilet', [12.87, 13.97], [6.15, 8.25], 1.1, 2.1),
  M('Flat 04 living', [5.17, 8.37], [0.25, 5.45], 3.2, 5.2), M('Flat 04 bedroom', [0.25, 5.05], [0.25, 4.25], 4.8, 4.0), M('Flat 04 bathroom', [0.25, 1.85], [3.35, 5.65], 1.6, 2.3),
  M('Flat 04 kitchen (as drawn)', [2.05, 5.05], [4.45, 6.75], 3.0, 2.3), M('Flat 04 guest WC', [5.17, 7.17], [5.55, 6.75], 2.0, 1.2),
  M('Flat 05 living', [2.45, 6.35], [10.75, 15.15], 3.9, 4.4), M('Flat 05 kitchen', [0.25, 2.45], [10.75, 13.75], 2.2, 3.0), M('Flat 05 bedroom', [1.3, 5.3], [6.95, 10.55], 4.0, 3.6),
  M('Flat 05 bathroom', [5.37, 8.37], [6.95, 8.45], 3.0, 1.5), M('Flat 05 guest WC', [6.47, 8.37], [14.05, 15.15], 1.9, 1.1)
];
const issues: Issue[] = [];
issues.push(...checkMeasurements(spec));
issues.push(...checkFurniture('typical floor', tower.typical), ...checkFurniture('ground floor', [tower.ground]));
const { ctx } = buildArchitecture(tower, towerHooks);
buildFurnitureLight(ctx, 'scandi', true);
const starts: Record<number, [number, number][]> = { 0: [[7.0, 15.5], [22.6, 11], [2.5, 23.5], [3, -1.6], [15, -1.6]], [ctx.ROOF]: [[9.85, 6.0]] };
for (let lv = 1; lv < ctx.ROOF; lv++) starts[lv] = [[9.6, 11.1]];
issues.push(...checkReachability(ctx, starts));
issues.push(...checkTour(ctx, 'building tour', tower.tours.building));
for (const u of tower.units) issues.push(...checkTour(ctx, 'tour ' + u.id, tower.tours.apartment(u)));

const errors = issues.filter(i => i.level === 'error'), warns = issues.filter(i => i.level === 'warn');
console.log('Areas (net rooms vs stated):'); console.table(areaReport(tower));
console.log(`Instances: architecture ${ctx.arch.buckets.size} batches, ${tower.units.length} units, ${ctx.rooms.length} rooms`);
for (const i of errors) console.log('ERROR', i.area, '—', i.msg);
const grouped: Record<string, number> = {}; for (const w of warns) grouped[w.area.startsWith('tour ') ? 'apartment tours' : w.area] = (grouped[w.area.startsWith('tour ') ? 'apartment tours' : w.area] || 0) + 1;
for (const w of warns) console.log('warn ', w.area, '—', w.msg);
console.log('warnings by area:', grouped);
console.log(errors.length ? `FAILED: ${errors.length} errors` : 'PASSED: no errors');
process.exit(errors.length ? 1 : 0);
