import type { PageContext } from 'vike/types';
import { matomeShareMeta } from '~/components/recap/matomeShareMeta';

export default (pageContext: PageContext) => matomeShareMeta(pageContext.urlParsed.search).description;
