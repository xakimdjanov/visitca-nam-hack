import { useQuery } from '@tanstack/react-query';
import { api, applicantToken } from '../../lib/api';

export const APPLICANT_TYPES = ['business', 'guide', 'agency', 'organizer'];
export const MAX_DOCS = 3;
export const MAX_FILE = 10 * 1024 * 1024;
export const DOC_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
export const DESCRIPTION_MAX = 300;

/** Fields of R-03 and the step that owns them (APPLICATION_INCOMPLETE -> go back there). */
export const FIELD_STEP = {
  applicantType: 1, firstName: 3, lastName: 3, phone: 3, orgName: 3, category: 3, regionId: 3, address: 3, tin: 3, contactLink: 3, description: 3, documents: 3, email: 2, password: 2,
};

/** GET /applications/me with the applicant token (aud "applicant"). */
export function useMyApplication(enabled = true) {
  return useQuery({
    queryKey: ['myApplication'],
    queryFn: () => api.get('/applications/me', null, { token: 'applicant' }).then((r) => r.application),
    enabled: enabled && Boolean(applicantToken.get()),
    retry: false,
  });
}
