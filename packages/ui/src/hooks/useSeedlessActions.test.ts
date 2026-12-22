import { renderHook, waitFor } from '@testing-library/react';
import { useHistory } from 'react-router-dom';
import {
  approveSeedlessRegistration,
  getOidcClient,
  requestOidcAuth,
  SeedlessRegistartionResult,
} from '@core/common';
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
  approveSeedlessRegistration: jest.fn(),
  SeedlessRegistartionResult: {
    ALREADY_REGISTERED: 'ALREADY_REGISTERED',
    APPROVED: 'APPROVED',
    ERROR: 'ERROR',
    SIGNUPS_CLOSED: 'SIGNUPS_CLOSED',
  },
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

  beforeEach(() => {
    jest.resetAllMocks();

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
    } as any);
    jest.mocked(useHistory).mockReturnValue({ push } as any);
    jest.mocked(getOidcClient).mockReturnValue({ identityProve } as any);
    jest.mocked(requestOidcAuth).mockResolvedValue({ mfaSessionInfo } as any);
    getOidcToken.mockResolvedValue('oidc-token');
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

  it('shows the card when the backend reports signups are closed', async () => {
    identityProve.mockResolvedValue(PROOF_WITHOUT_WALLET);
    jest
      .mocked(approveSeedlessRegistration)
      .mockResolvedValue(SeedlessRegistartionResult.SIGNUPS_CLOSED);
    const { result } = renderActions();

    await signIn(result.current.signIn);

    expect(approveSeedlessRegistration).toHaveBeenCalledTimes(1);
    expect(approveSeedlessRegistration).toHaveBeenCalledWith(
      PROOF_WITHOUT_WALLET,
      true,
    );
    expect(onSignupsClosed).toHaveBeenCalledTimes(1);
    expect(capture).toHaveBeenCalledWith('SeedlessSignInFailed', {
      provider: SeedlessAuthProvider.Google,
      reason: 'SIGNUPS_CLOSED',
    });
    expect(capture).toHaveBeenCalledTimes(1);
    expect(setOidcToken).toHaveBeenLastCalledWith('');
    expect(requestOidcAuth).not.toHaveBeenCalled();
    expect(setUserId).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it('still registers a new account while the backend approves signups', async () => {
    identityProve.mockResolvedValue(PROOF_WITHOUT_WALLET);
    jest
      .mocked(approveSeedlessRegistration)
      .mockResolvedValue(SeedlessRegistartionResult.APPROVED);
    const { result } = renderActions();

    await signIn(result.current.signIn);

    expect(setOidcToken).toHaveBeenLastCalledWith('oidc-token');
    expect(setUserId).toHaveBeenCalledWith('sub');
    expect(capture).toHaveBeenCalledWith(
      'OnboardingSeedlessRegistrationRequired',
    );
    expect(push).toHaveBeenCalledWith('/setup');
    expect(onSignupsClosed).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it.each([
    SeedlessRegistartionResult.ERROR,
    SeedlessRegistartionResult.ALREADY_REGISTERED,
  ])(
    'shows the generic error, not the card, when registration returns %s',
    async (registrationResult) => {
      identityProve.mockResolvedValue(PROOF_WITHOUT_WALLET);
      jest
        .mocked(approveSeedlessRegistration)
        .mockResolvedValue(registrationResult);
      const { result } = renderActions();

      await signIn(result.current.signIn);

      expect(onError).toHaveBeenCalledWith('Seedless login error');
      expect(onSignupsClosed).not.toHaveBeenCalled();
      expect(push).not.toHaveBeenCalled();
    },
  );

  it('sends an existing account without MFA to MFA setup without registering', async () => {
    identityProve.mockResolvedValue(PROOF_WITHOUT_MFA);
    mfaSessionInfo.mockReturnValue(undefined);
    const { result } = renderActions();

    await signIn(result.current.signIn);

    expect(setOidcToken).toHaveBeenLastCalledWith('oidc-token');
    expect(setIsSeedlessMfaRequired).toHaveBeenCalledWith(false);
    expect(setUserId).toHaveBeenCalledWith('sub');
    expect(capture).toHaveBeenCalledWith(
      'OnboardingSeedlessRegistrationRequired',
    );
    expect(push).toHaveBeenCalledWith('/setup');
    expect(onSignupsClosed).not.toHaveBeenCalled();
    expect(approveSeedlessRegistration).not.toHaveBeenCalled();
  });

  it('sends an existing account with MFA to MFA login without registering', async () => {
    identityProve.mockResolvedValue(PROOF_WITH_MFA);
    mfaSessionInfo.mockReturnValue({});
    const { result } = renderActions();

    await signIn(result.current.signIn);

    expect(setIsSeedlessMfaRequired).toHaveBeenCalledWith(true);
    expect(capture).toHaveBeenCalledWith('OnboardingSeedlessLoginRequired');
    expect(push).toHaveBeenCalledWith('/login');
    expect(onSignupsClosed).not.toHaveBeenCalled();
    expect(approveSeedlessRegistration).not.toHaveBeenCalled();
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
    expect(approveSeedlessRegistration).not.toHaveBeenCalled();
  });

  it('shows the generic error when the identity proof request fails', async () => {
    identityProve.mockRejectedValue(new Error('network'));
    const { result } = renderActions();

    await signIn(result.current.signIn);

    expect(onError).toHaveBeenCalledWith('Seedless login error');
    expect(onSignupsClosed).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it('shows the card for an Apple login when the backend reports signups are closed', async () => {
    identityProve.mockResolvedValue(PROOF_WITHOUT_WALLET);
    jest
      .mocked(approveSeedlessRegistration)
      .mockResolvedValue(SeedlessRegistartionResult.SIGNUPS_CLOSED);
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
    jest
      .mocked(approveSeedlessRegistration)
      .mockResolvedValue(SeedlessRegistartionResult.SIGNUPS_CLOSED);
    const { result } = renderActions();

    await signIn(result.current.signIn);

    expect(setOidcToken).toHaveBeenLastCalledWith('');

    identityProve.mockResolvedValueOnce(PROOF_WITH_MFA);
    mfaSessionInfo.mockReturnValue({});
    getOidcToken.mockResolvedValue('second-token');

    await signIn(result.current.signIn);

    expect(onSignupsClosed).toHaveBeenCalledTimes(1);
    expect(approveSeedlessRegistration).toHaveBeenCalledTimes(1);
    expect(setOidcToken).toHaveBeenLastCalledWith('second-token');
    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/login');
  });
});
