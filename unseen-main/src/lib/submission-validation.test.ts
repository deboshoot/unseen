import { describe, expect, it } from 'vitest';
import { SUBMISSION_TERMS_VERSION, submissionAcceptance } from './submission-terms';
import { InputError, validateSubmission } from '../../supabase/functions/r2-media/validation';

const makeSubmission = (metadata: Record<string, unknown>) => ({
  kind: 'photo',
  metadata: {
    titolo: 'Opera',
    autore: 'Autore',
    storia: '',
    social_link: '',
    ...submissionAcceptance('it'),
    ...metadata,
  },
  files: [{ kind: 'image', mime: 'image/png', bytes: 8 }],
});

describe('submission consent validation', () => {
  it('requires both confirmations and the current terms version', () => {
    expect(() => validateSubmission(makeSubmission({ terms_accepted: false }), crypto.randomUUID()))
      .toThrow(InputError);
    expect(() => validateSubmission(makeSubmission({ age_rights_accepted: false }), crypto.randomUUID()))
      .toThrow(InputError);
    expect(() => validateSubmission(makeSubmission({ terms_version: 'old-version' }), crypto.randomUUID()))
      .toThrow(InputError);
    for (const metadata of [{ rules_accepted: false }, { privacy_acknowledged: false }, { rules_version: 'old' }, { privacy_version: 'old' }, { consent_version: 'old' }, { consent_locale: 'unknown' }]) {
      expect(() => validateSubmission(makeSubmission(metadata), crypto.randomUUID())).toThrow(InputError);
    }
  });

  it('normalizes accepted consent into server-side upload metadata', () => {
    const submission = validateSubmission(makeSubmission({}), crypto.randomUUID());
    expect(submission.metadata).toMatchObject({
      age_rights_accepted: 'true',
      terms_accepted: 'true',
      terms_version: SUBMISSION_TERMS_VERSION,
      privacy_acknowledged: 'true', rules_accepted: 'true', consent_locale: 'it',
    });
  });
});
