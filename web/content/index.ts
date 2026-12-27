import { Level1 } from './level1';
import { Level2 } from './level2';
import { Level3 } from './level3';
import { Level4 } from './level4';
import { Level5 } from './level5';
import { Level6 } from './level6';
import { Level7 } from './level7';

export { Level4, Level5 };

export const AllLevels = [Level1, Level2, Level3, Level4, Level5, Level6, Level7];

export const getLevelById = (id: number) => AllLevels.find(l => l.id === id);
