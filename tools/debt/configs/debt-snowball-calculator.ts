import { strategyConfig } from './_strategy';

/** Smallest balance first, minimums roll over. Compared against avalanche in the stats. */
const config = strategyConfig('snowball');
export default config;
