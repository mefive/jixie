import { NavLink, useLocation } from 'react-router-dom';
import { observer } from 'mobx-react';
import { useTranslation } from 'react-i18next';
import { Button, Dropdown, Menu, Segmented, type MenuProps } from 'antd';
import { faBars, faCircleUser, faRightFromBracket } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { Locale } from '@jixie/shared';
import { authStore } from '@src/store';
import { DataHealthStatus } from './data-health-status';
import { deploymentVersionStore } from '@src/store/deployment-version-store';
import { localeStore } from '@src/i18n/locale-store';
import banner from '@src/assets/banner.png';
import './top-nav.css';

/**
 * 展示主导航、语言、账户与维护状态，协调当前路由入口。
 *
 * Present navigation, locale, account and maintenance state for the current route.
 */
export const TopNav = observer(() => {
  const { t } = useTranslation();
  const location = useLocation();
  const versionLoader = deploymentVersionStore.loader;
  const revision = versionLoader.result?.revision;
  const versionLabel = revision
    ? t('deploymentVersion.label', { revision: revision.slice(0, 8) })
    : t(
        versionLoader.error
          ? 'deploymentVersion.unavailable'
          : versionLoader.loaded
            ? 'deploymentVersion.missing'
            : 'deploymentVersion.loading',
      );
  const activeNavigationKey = navigationKey(location.pathname);
  const detailLabel = location.pathname.startsWith('/objects/')
    ? t('nav.quotes')
    : location.pathname === '/trades'
      ? t('nav.trades')
      : null;
  const selectedNavigationKeys = activeNavigationKey ? [activeNavigationKey] : [];
  const navigationItems: MenuProps['items'] = [
    { key: 'research', label: <NavLink to="/research">{t('nav.research')}</NavLink> },
    { key: 'factor', label: <NavLink to="/factors">{t('nav.factor')}</NavLink> },
    { key: 'strategy', label: <NavLink to="/strategy">{t('nav.strategy')}</NavLink> },
    { key: 'valuation', label: <NavLink to="/valuation">{t('nav.valuation')}</NavLink> },
    {
      key: 'help',
      label: (
        <a href="/docs/help" target="_blank" rel="noopener noreferrer">
          {t('nav.help')}
        </a>
      ),
    },
  ];

  return (
    <header className="jx-topnav">
      <div className="jx-topnav-left">
        <img className="jx-topnav-banner" src={banner} alt={t('appName')} />
        <Dropdown
          menu={{ items: navigationItems, selectedKeys: selectedNavigationKeys }}
          placement="bottomLeft"
          trigger={['click']}
        >
          <Button
            className="jx-topnav-mobileMenu"
            type="text"
            icon={<FontAwesomeIcon icon={faBars} />}
            aria-label={t('nav.menu')}
          >
            <span className="jx-topnav-mobileMenuText">
              {detailLabel ??
                (activeNavigationKey
                  ? t(`nav.${NAVIGATION_LABEL_KEYS[activeNavigationKey]}`)
                  : t('nav.menu'))}
            </span>
          </Button>
        </Dropdown>
        <Menu
          className="jx-topnav-nav"
          mode="horizontal"
          items={navigationItems}
          selectedKeys={selectedNavigationKeys}
        />
      </div>
      <div className="jx-topnav-user">
        <DataHealthStatus />
        <Segmented
          size="small"
          value={localeStore.locale}
          onChange={(value) => localeStore.setLocale(value as Locale)}
          options={[
            { label: t('language.zh'), value: 'zh' },
            { label: t('language.en'), value: 'en' },
          ]}
        />
        <Dropdown
          trigger={['click']}
          placement="bottomRight"
          menu={{
            items: [
              {
                key: 'email',
                disabled: true,
                label: <span className="jx-topnav-email">{authStore.user?.email}</span>,
              },
              {
                key: 'version',
                disabled: true,
                label: revision ? t('deploymentVersion.details', { revision }) : versionLabel,
              },
              { type: 'divider' },
              {
                key: 'logout',
                label: t('logout'),
                icon: <FontAwesomeIcon icon={faRightFromBracket} />,
              },
            ],
            onClick: ({ key }) => {
              if (key === 'logout') {
                void authStore.logout();
              }
            },
          }}
        >
          <Button
            type="text"
            icon={<FontAwesomeIcon icon={faCircleUser} />}
            title={t('account')}
            aria-label={t('account')}
          />
        </Dropdown>
      </div>
    </header>
  );
});

// —— helpers ——

const NAVIGATION_LABEL_KEYS = {
  strategy: 'strategy',
  research: 'research',
  factor: 'factor',
  valuation: 'valuation',
  help: 'help',
} as const;

type NavigationKey = keyof typeof NAVIGATION_LABEL_KEYS;

/**
 * 将当前路径映射到主导航选中项。
 *
 * Map the current route to the selected primary navigation item.
 */
function navigationKey(pathname: string): NavigationKey | undefined {
  if (pathname.startsWith('/research') || pathname.startsWith('/objects')) {
    return 'research';
  }
  if (pathname.startsWith('/factors')) {
    return 'factor';
  }
  if (pathname.startsWith('/valuation')) {
    return 'valuation';
  }
  if (pathname.startsWith('/strategy') || pathname === '/trades') {
    return 'strategy';
  }

  return undefined;
}
