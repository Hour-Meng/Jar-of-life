import { buildAutumnMonthsDiorama } from './dioramas/autumnMonths';
import { buildAutumnSpiritsDiorama } from './dioramas/autumnSpirits';
import { DioramaBuilder, type SeasonalDiorama } from './dioramas/dioramaKit';
import { buildEastAsianFestivalsDiorama } from './dioramas/eastAsianFestivals';
import { buildHanukkahDiorama } from './dioramas/hanukkahLight';
import { buildHearthAndSunDiorama } from './dioramas/hearthAndSun';
import { buildMoonFestivalsDiorama } from './dioramas/moonFestivals';
import { buildNewYearTransitionsDiorama } from './dioramas/newYearTransitions';
import { buildSouthAsianFestivalsDiorama } from './dioramas/southAsianFestivals';
import { buildSpringMonthsDiorama } from './dioramas/springMonths';
import { buildSpringNatureDiorama } from './dioramas/springNature';
import { buildSummerMonthsDiorama } from './dioramas/summerMonths';
import { buildWinterHolidaysDiorama } from './dioramas/winterHolidays';
import { buildWinterMonthsDiorama } from './dioramas/winterMonths';

export type { SeasonalDiorama };

type DioramaHandler = (builder: DioramaBuilder, atmosphereId: string, floorY: number) => boolean;

const DIORAMA_HANDLERS: DioramaHandler[] = [
  buildMoonFestivalsDiorama,
  buildEastAsianFestivalsDiorama,
  buildSpringNatureDiorama,
  buildHearthAndSunDiorama,
  buildSouthAsianFestivalsDiorama,
  buildAutumnSpiritsDiorama,
  buildWinterHolidaysDiorama,
  buildNewYearTransitionsDiorama,
  buildHanukkahDiorama,
  buildWinterMonthsDiorama,
  buildSpringMonthsDiorama,
  buildSummerMonthsDiorama,
  buildAutumnMonthsDiorama,
];

function buildFallbackBaselineDiorama(builder: DioramaBuilder, atmosphereId: string, floorY: number): void {
  if (atmosphereId === 'month-12' || atmosphereId === 'month-01' || atmosphereId === 'month-02') {
    builder.addGroundStage(floorY, 'snow', '#dce4ec', '#eef4fa', '#c2d3e2', 11.5);
    builder.addHorizonRidge(floorY, '#cbd6e0', 18, 0.5, 1.6, 10);
    builder.addPineTree(-3.4, floorY, -2.5, 1.15, { snowy: true, decorated: false });
    builder.addPineTree(3.5, floorY, -2.9, 1.25, { snowy: true, decorated: false });
  } else if (atmosphereId === 'month-09' || atmosphereId === 'month-10' || atmosphereId === 'month-11') {
    builder.addGroundStage(floorY, 'meadow', '#dfd2bf', '#cc9f74', '#b86c3b', 11.5);
    builder.addHorizonRidge(floorY, '#ccb7a1', 18, 0.5, 1.5, 10);
    builder.addCarvedPumpkin(-2.45, floorY, 0.8, 0.34, 0.35, false);
    builder.addCarvedPumpkin(-2.95, floorY, 0.35, 0.24, -0.45, false);
    builder.addGnarledTree(3.6, floorY, -2.8, 0.95, '#c96f34');
  } else if (atmosphereId === 'month-03' || atmosphereId === 'month-04' || atmosphereId === 'month-05') {
    builder.addGroundStage(floorY, 'meadow', '#d9e3d3', '#b8cfaf', '#f0b8c5', 11.5);
    builder.addHorizonRidge(floorY, '#c2d1bc', 18, 0.5, 1.5, 10);
    builder.addSakuraTree(-3.6, floorY, -2.4, 1.1);
  } else {
    builder.addGroundStage(floorY, 'meadow', '#e5dec6', '#d8c594', '#b8a06a', 11.5);
    builder.addHorizonRidge(floorY, '#d1c4a3', 18, 0.5, 1.5, 10);
  }
}

export function buildSeasonalDiorama(atmosphereId: string, floorY: number): SeasonalDiorama {
  const builder = new DioramaBuilder();
  const handled = DIORAMA_HANDLERS.some((handler) => handler(builder, atmosphereId, floorY));
  if (!handled) {
    buildFallbackBaselineDiorama(builder, atmosphereId, floorY);
  }
  return builder.finalize();
}
