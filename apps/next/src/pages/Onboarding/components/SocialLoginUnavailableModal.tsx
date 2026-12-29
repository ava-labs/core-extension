import { FC } from 'react';
import { Button, Stack, Typography } from '@avalabs/k2-alpine';
import { useTranslation } from 'react-i18next';
import { FiAlertCircle } from 'react-icons/fi';

import { FullscreenModal } from '@/components/FullscreenModal';

export type SocialLoginUnavailableModalProps = {
  open: boolean;
  onClose: () => void;
};

export const SocialLoginUnavailableModal: FC<
  SocialLoginUnavailableModalProps
> = ({ open, onClose }) => {
  const { t } = useTranslation();

  return (
    <FullscreenModal
      open={open}
      withCoreLogo
      withAppInfo
      withLanguageSelector
      onBack={onClose}
      onClose={onClose}
    >
      <Stack
        data-testid="social-login-unavailable"
        width="100%"
        maxWidth="340px"
        gap={3}
        flexGrow={1}
        alignSelf="center"
        justifyContent="center"
        textAlign="center"
      >
        <Stack gap={1.5} alignItems="center" color="error.main">
          <FiAlertCircle size={32} color="currentColor" />
          <Stack>
            <Typography variant="body2" fontWeight="fontWeightBold">
              {t('Social login unavailable')}
            </Typography>
            <Typography variant="body2">
              {t(
                'Creating a wallet using social logins is currently unavailable. You can still create a wallet using a recovery phrase.',
              )}
            </Typography>
          </Stack>
        </Stack>
        <Stack direction="row" justifyContent="center">
          <Button
            data-testid="social-login-unavailable-continue"
            variant="contained"
            color="secondary"
            size="medium"
            onClick={onClose}
          >
            {t('Continue')}
          </Button>
        </Stack>
      </Stack>
    </FullscreenModal>
  );
};
