import { ThemeProvider } from '@avalabs/k2-alpine';
import { fireEvent, render, screen } from '@shared/tests/test-utils';
import { createInstance } from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';

import translationEn from '@/localization/locales/en/translation.json';
import { SocialLoginUnavailableModal } from './SocialLoginUnavailableModal';

jest.mock('@core/ui', () => ({
  useFeatureFlagContext: () => ({ featureFlags: {} }),
}));

const TITLE = 'Social login unavailable';
const BODY =
  'Creating a wallet using social logins is currently unavailable. You can still create a wallet using a recovery phrase.';

describe('SocialLoginUnavailableModal', () => {
  let i18n: ReturnType<typeof createInstance>;
  const onClose = jest.fn();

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
  });

  const renderModal = (open: boolean) =>
    render(
      <ThemeProvider theme="light" toastVariant="extension">
        <I18nextProvider i18n={i18n}>
          <SocialLoginUnavailableModal open={open} onClose={onClose} />
        </I18nextProvider>
      </ThemeProvider>,
    );

  it('shows the title, body and Continue button when open', () => {
    renderModal(true);

    expect(screen.getByText(TITLE)).toBeTruthy();
    expect(screen.getByText(BODY)).toBeTruthy();
    expect(
      screen.getByTestId('social-login-unavailable-continue').textContent,
    ).toBe('Continue');
  });

  it('renders nothing when closed', () => {
    renderModal(false);

    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it('calls onClose once when Continue is clicked', () => {
    renderModal(true);

    fireEvent.click(screen.getByTestId('social-login-unavailable-continue'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when the back arrow is clicked', () => {
    renderModal(true);

    const [backButton] = screen.getAllByRole('button');
    fireEvent.click(backButton!);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when Escape is pressed', () => {
    renderModal(true);

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
