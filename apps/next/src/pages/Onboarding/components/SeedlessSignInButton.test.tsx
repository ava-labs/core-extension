import { ThemeProvider } from '@avalabs/k2-alpine';
import { SeedlessAuthProvider } from '@core/types';
import { useSeedlessActions } from '@core/ui';
import { fireEvent, render, screen, waitFor } from '@shared/tests/test-utils';
import { createInstance } from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';

import translationEn from '@/localization/locales/en/translation.json';
import { SeedlessSignInButton } from './SeedlessSignInButton';

jest.mock('@core/ui', () => ({
  toast: { error: jest.fn() },
  useAnalyticsContext: () => ({ capture: jest.fn() }),
  useFeatureFlagContext: () => ({ featureFlags: {} }),
  useOnboardingContext: () => ({ setAuthProvider: jest.fn() }),
  useSeedlessActions: jest.fn(),
}));

jest.mock('@core/common', () => ({
  authenticateWithApple: jest.fn(),
  authenticateWithGoogle: jest.fn(),
}));

const TITLE = 'Social login unavailable';

describe('SeedlessSignInButton', () => {
  let i18n: ReturnType<typeof createInstance>;
  const signIn = jest.fn();

  beforeAll(async () => {
    i18n = createInstance();
    await i18n.use(initReactI18next).init({
      lng: 'en',
      interpolation: { escapeValue: false },
      resources: { en: { translation: translationEn } },
    });
  });

  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(useSeedlessActions).mockReturnValue({ signIn } as any);
  });

  const renderButton = (provider: SeedlessAuthProvider) =>
    render(
      <ThemeProvider theme="light" toastVariant="extension">
        <I18nextProvider i18n={i18n}>
          <SeedlessSignInButton provider={provider}>
            Sign in
          </SeedlessSignInButton>
        </I18nextProvider>
      </ThemeProvider>,
    );

  it('opens the unavailable card when signIn reports signups closed, and Continue closes it', async () => {
    signIn.mockImplementation(({ onSignupsClosed }) => onSignupsClosed());
    renderButton(SeedlessAuthProvider.Google);

    fireEvent.click(screen.getByTestId('create-wallet-google-button'));

    expect(signIn).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: SeedlessAuthProvider.Google,
        onSignupsClosed: expect.any(Function),
      }),
    );
    expect(screen.getByText(TITLE)).toBeTruthy();

    fireEvent.click(screen.getByTestId('social-login-unavailable-continue'));

    await waitFor(() => expect(screen.queryByText(TITLE)).toBeNull());
  });

  it('does not show the card when signIn does not report signups closed', () => {
    signIn.mockImplementation(() => undefined);
    renderButton(SeedlessAuthProvider.Apple);

    fireEvent.click(screen.getByTestId('create-wallet-apple-button'));

    expect(signIn).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(TITLE)).toBeNull();
  });
});
