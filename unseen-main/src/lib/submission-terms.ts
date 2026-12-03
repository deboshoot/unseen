export const SUBMISSION_TERMS_VERSION = '2026-11-23';
export const SUBMISSION_PRIVACY_VERSION = '2026-11-23';
export const SUBMISSION_RULES_VERSION = '2026-12-03';
export const SUBMISSION_CONSENT_VERSION = '2026-12-03';

export function submissionAcceptance(locale: string) {
  return {
    age_rights_accepted: true, terms_accepted: true,
    privacy_acknowledged: true, rules_accepted: true,
    terms_version: SUBMISSION_TERMS_VERSION,
    privacy_version: SUBMISSION_PRIVACY_VERSION,
    rules_version: SUBMISSION_RULES_VERSION,
    consent_version: SUBMISSION_CONSENT_VERSION,
    consent_locale: locale,
  };
}
