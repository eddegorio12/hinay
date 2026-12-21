// Types t() keys against the English files, so a typo in a key is a type error.
import 'i18next';
import type common from '../../../locales/en/common.json';
import type plan from '../../../locales/en/plan.json';
import type reasons from '../../../locales/en/reasons.json';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: {
      common: typeof common;
      plan: typeof plan;
      reasons: typeof reasons;
    };
  }
}
