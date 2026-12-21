// Types t() keys against the English files, so a typo in a key is a type error.
import 'i18next';
import type common from '../../../locales/en/common.json';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: {
      common: typeof common;
    };
  }
}
