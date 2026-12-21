import { renderHook, waitFor } from '@testing-library/react';
import { useHistory } from 'react-router-dom';
import { getOidcClient, requestOidcAuth } from '@core/common';
import { SeedlessAuthProvider } from '@core/types';

import {
  useAnalyticsContext,
  useFeatureFlagContext,
  useOnboardingContext,
} from '../contexts';
import { useSeedlessActions } from './useSeedlessActions';

jest.mock('../contexts', () => ({
  useAnalyticsContext: jest.fn(),
  useFeatureFlagContext: jest.fn(),
  useOnboardingContext: jest.fn(),
}));

jest.mock('@core/common', () => ({
  getOidcClient: jest.fn(),
  getOrgId: jest.fn(),
  getSignerSession: jest.fn(),
  getSignerToken: jest.fn(),
  launchFidoFlow: jest.fn(),
  requestOidcAuth: jest.fn(),
}));

jest.mock('react-router-dom', () => ({
  useHistory: jest.fn(),
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const URLS = { mfaSetup: '/setup', mfaLogin: '/login' };

const PROOF_WITHOUT_WALLET = { email: 'a@b.c', identity: { sub: 'sub' } };
const PROOF_WITHOUT_MFA = {
  ...PROOF_WITHOUT_WALLET,
  user_info: { configured_mfa: [] },
};
const PROOF_WITH_MFA = {
  ...PROOF_WITHOUT_WALLET,
  user_info: { configured_mfa: [{ type: 'totp' }] },
};

describe('hooks/useSeedlessActions', () => {
  const capture = jest.fn();
  const push = jest.fn();
  const onError = jest.fn();
  const onSignupsClosed = jest.fn();
  const setIsLoading = jest.fn();
  const getOidcToken = jest.fn();
  const identityProve = jest.fn();
  const mfaSessionInfo = jest.fn();
  const setOidcToken = jest.fn();
  const setUserId = jest.fn();
  const setIsSeedlessMfaRequired = jest.fn();
  const setNewsletterEmail = jest.fn();
  const fetchSpy = jest.fn();
  const realFetch = global.fetch;

  beforeEach(() => {
    jest.resetAllMocks();

    global.fetch = fetchSpy;
    jest.mocked(useAnalyticsContext).mockReturnValue({ capture } as any);
    jest
      .mocked(useFeatureFlagContext)
      .mockReturnValue({ featureFlags: {} } as any);
    jest.mocked(useOnboardingContext).mockReturnValue({
      setOidcToken,
      setSeedlessSignerToken: jest.fn(),
      oidcToken: '',
      setUserId,
      setIsSeedlessMfaRequired,
      setNewsletterEmail,
    } as any);
    jest.mocked(useHistory).mockReturnValue({ push } as any);
    jest.mocked(getOidcClient).mockReturnValue({ identityProve } as any);
    jest.mocked(requestOidcAuth).mockResolvedValue({ mfaSessionInfo } as any);
    getOidcToken.mockResolvedValue('oidc-token');
  });

  afterAll(() => {
    global.fetch = realFetch;
  });

  const signIn = async (
    signInFn: ReturnType<typeof useSeedlessActions>['signIn'],
    provider = SeedlessAuthProvider.Google,
  ) => {
    setIsLoading.mockClear();
    signInFn({ setIsLoading, getOidcToken, provider, onSignupsClosed });
    await waitFor(() => expect(setIsLoading).toHaveBeenLastCalledWith(false));
  };

  const renderActions = () =>
    renderHook(() => useSeedlessActions({ onError, urls: URLS }));

  it('reports closed signups and does nothing else when the account has no wallet', async () => {
    identityProve.mockResolvedValue(PROOF_WITHOUT_WALLET);
    const { result } = renderActions();

    await signIn(result.current.signIn);

    expect(onSignupsClosed).toHaveBeenCalledTimes(1);
    expect(capture).toHaveBeenCalledWith('SeedlessSignInFailed', {
      provider: SeedlessAuthProvider.Google,
      reason: 'SIGNUPS_CLOSED',
    });
    expect(capture).toHaveBeenCalledTimes(1);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(requestOidcAuth).not.toHaveBeenCalled();
    expect(setOidcToken).not.toHaveBeenCalled();
    expect(setUserId).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it('sends an existing account without MFA to MFA setup', async () => {
    identityProve.mockResolvedValue(PROOF_WITHOUT_MFA);
    mfaSessionInfo.mockReturnValue(undefined);
    const { result } = renderActions();

    await signIn(result.current.signIn);

    expect(setOidcToken).toHaveBeenCalledWith('oidc-token');
    expect(setIsSeedlessMfaRequired).toHaveBeenCalledWith(false);
    expect(setUserId).toHaveBeenCalledWith('sub');
    expect(capture).toHaveBeenCalledWith(
      'OnboardingSeedlessRegistrationRequired',
    );
    expect(push).toHaveBeenCalledWith('/setup');
    expect(onSignupsClosed).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('sends an existing account with MFA to MFA login', async () => {
    identityProve.mockResolvedValue(PROOF_WITH_MFA);
    mfaSessionInfo.mockReturnValue({});
    const { result } = renderActions();

    await signIn(result.current.signIn);

    expect(setIsSeedlessMfaRequired).toHaveBeenCalledWith(true);
    expect(capture).toHaveBeenCalledWith('OnboardingSeedlessLoginRequired');
    expect(push).toHaveBeenCalledWith('/login');
    expect(onSignupsClosed).not.toHaveBeenCalled();
  });

  it('shows the generic error when the provider popup is cancelled', async () => {
    getOidcToken.mockRejectedValue(new Error('cancelled'));
    const { result } = renderActions();

    await signIn(result.current.signIn);

    expect(onError).toHaveBeenCalledWith('Seedless login error');
    expect(capture).toHaveBeenCalledWith('SeedlessSignInFailed', {
      provider: SeedlessAuthProvider.Google,
    });
    expect(onSignupsClosed).not.toHaveBeenCalled();
  });

  it('shows the generic error when the identity proof request fails', async () => {
    identityProve.mockRejectedValue(new Error('network'));
    const { result } = renderActions();

    await signIn(result.current.signIn);

    expect(onError).toHaveBeenCalledWith('Seedless login error');
    expect(onSignupsClosed).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it('reports closed signups for an Apple login without a wallet', async () => {
    identityProve.mockResolvedValue(PROOF_WITHOUT_WALLET);
    const { result } = renderActions();

    await signIn(result.current.signIn, SeedlessAuthProvider.Apple);

    expect(capture).toHaveBeenCalledWith('SeedlessSignInFailed', {
      provider: SeedlessAuthProvider.Apple,
      reason: 'SIGNUPS_CLOSED',
    });
    expect(onSignupsClosed).toHaveBeenCalledTimes(1);
  });

  it('signs an existing account in after a closed-signups attempt', async () => {
    identityProve.mockResolvedValueOnce(PROOF_WITHOUT_WALLET);
    const { result } = renderActions();

    await signIn(result.current.signIn);

    identityProve.mockResolvedValueOnce(PROOF_WITH_MFA);
    mfaSessionInfo.mockReturnValue({});
    getOidcToken.mockResolvedValue('second-token');

    await signIn(result.current.signIn);

    expect(onSignupsClosed).toHaveBeenCalledTimes(1);
    expect(setOidcToken).toHaveBeenCalledTimes(1);
    expect(setOidcToken).toHaveBeenCalledWith('second-token');
    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/login');
  });
});
