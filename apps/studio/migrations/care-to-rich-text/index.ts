import { at, defineMigration, set, unset } from 'sanity/migrate';
import { careStringToBlocks } from './transform';

export default defineMigration({
  title: 'Move piece.care plain text into careText Portable Text',
  documentTypes: ['piece'],
  migrate: {
    document(doc) {
      const care = typeof doc.care === 'string' ? doc.care : '';
      const hasCareText = Array.isArray(doc.careText) && doc.careText.length > 0;
      if (!care.trim() || hasCareText) return;
      return [at('careText', set(careStringToBlocks(care))), at('care', unset())];
    },
  },
});
