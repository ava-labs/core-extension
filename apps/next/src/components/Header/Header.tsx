import { useAccountsContext, useOnline } from '@core/ui';
import { HeaderActions } from './components/HeaderActions';
import {
  AccountInfo,
  AccountSelectContainer,
} from './components/styledComponents';
import { HeaderAccount } from './components/HeaderAccount';
import { HeaderContainer, HeaderNavigationContainer } from './styled';
import { OfflineMessage } from './OfflineMessage';

export const Header = () => {
  const { accounts } = useAccountsContext();
  const activeAccount = accounts.active;

  const { isOnline } = useOnline();
  return (
    <HeaderContainer>
      <HeaderNavigationContainer>
        <AccountSelectContainer>
          <AccountInfo>
            <HeaderAccount />
          </AccountInfo>
        </AccountSelectContainer>
        <div style={{ flexShrink: 0 }}>
          <HeaderActions account={activeAccount} />
        </div>
      </HeaderNavigationContainer>
      {!isOnline && <OfflineMessage />}
    </HeaderContainer>
  );
};
