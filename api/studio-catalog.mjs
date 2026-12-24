import { publicCatalog } from '../server/studio-catalog.mjs';

export default publicCatalog(process.env.LATINVM_GESTION_URL);
