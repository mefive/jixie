import { App, ConfigProvider } from 'antd';
import { createRoot } from 'react-dom/client';
import { observer } from 'mobx-react';
import { AppRoutes } from './app-routes';
import { MaintenanceGate } from '@src/components/maintenance-gate';
import { authStore, maintenanceStore } from '@src/store';
import { deploymentVersionStore } from '@src/store/deployment-version-store';
import './i18n'; // side-effect: initialize i18next before the first render
import { localeStore } from '@src/i18n/locale-store';
import { antdLocale } from '@src/i18n/antd-locale';
import { componentStyles, theme } from './styles/theme';
import { installDesignTokens } from './styles/tokens';
import { useMediaQuery } from './styles/use-media-query';
import './styles/index.css';

installDesignTokens();

const el = document.getElementById('root');
if (!el) {
  throw new Error('#root not found');
}

// On startup await /me to get auth state before rendering routes — RequireAuth has the right verdict on the first frame, no login-page flash
await Promise.all([authStore.load(), maintenanceStore.load()]);
// 发布结束后维护状态会重载当前页面，届时再初始化业务路由。
// Maintenance reloads the current page after publication, so business routes initialize then.
const publishingAtStartup = maintenanceStore.publishing;
void deploymentVersionStore.load();

const reducedMotionTheme = { ...theme, token: { ...theme.token, motion: false } };

const Root = observer(() => {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

  return (
    <ConfigProvider
      {...componentStyles}
      theme={reducedMotion ? reducedMotionTheme : theme}
      locale={antdLocale(localeStore.locale)}
    >
      <App className="jx-appRoot">
        {!publishingAtStartup && <AppRoutes />}
        <MaintenanceGate />
      </App>
    </ConfigProvider>
  );
});

createRoot(el).render(<Root />);
