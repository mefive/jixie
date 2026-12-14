import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { faArrowLeft, faSpinner } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { authStore } from '@src/store';
import banner from '@src/assets/banner.png';
import { complex } from './complex';
import './login.css';

/**
 * 按邮箱、邀请和验证码步骤选择登录表单。
 *
 * Select email, invitation and verification forms by login step.
 */
export const Login = complex.component(() => {
  const store = complex.useStore();
  const navigate = useNavigate();
  const { t } = useTranslation('login');

  // Already authed (including after setUser on successful login) → go to home page.
  // authed is read during render → tracked by observer, authStore changes trigger re-render, effect re-runs accordingly.
  const authed = authStore.authenticated;
  useEffect(() => {
    if (authed) {
      navigate('/', { replace: true });
    }
  }, [navigate, authed]);

  return (
    <div className="jx-login">
      <div className="jx-login-card">
        <img className="jx-login-banner" src={banner} alt={t('common:appName')} />
        <div className="jx-login-subtitle">{t('subtitle')}</div>

        {store.step === 'email' && <EmailStep />}
        {store.step === 'invite' && <InviteStep />}
        {store.step === 'verify' && <VerifyStep />}

        {store.errorMessage && (
          <div className="jx-login-error" role="alert" id="login-error">
            {store.errorMessage}
          </div>
        )}
      </div>
    </div>
  );
}, 'Login');

// —— Subcomponents / helpers ——

/**
 * 收集并验证邮箱，发起登录凭证请求。
 *
 * Collect and validate an email address before requesting a login credential.
 */
const EmailStep = complex.component(() => {
  const store = complex.useStore();
  const { t } = useTranslation('login');
  const loading = store.requestLoader.loading;
  return (
    <form
      className="jx-login-form"
      onSubmit={(e) => {
        e.preventDefault();
        void store.submitEmail();
      }}
    >
      <label htmlFor="login-email" className="jx-login-label">
        {t('email')}
      </label>
      <input
        id="login-email"
        required
        autoComplete="email"
        aria-invalid={!!store.errorMessage}
        aria-describedby={store.errorMessage ? 'login-error' : undefined}
        className="jx-login-input"
        type="email"
        autoFocus
        placeholder="you@example.com"
        value={store.email}
        onChange={(e) => store.setEmail(e.target.value)}
      />
      <button className="jx-login-button" type="submit" disabled={loading || !store.email.trim()}>
        {loading && <FontAwesomeIcon icon={faSpinner} spin />} {t('continue')}
      </button>
      {import.meta.env.DEV && (
        <button
          className="jx-login-back"
          type="button"
          disabled={!store.email.trim()}
          onClick={() => void store.submitDevelopmentLogin()}
        >
          {t('developmentLogin')}
        </button>
      )}
    </form>
  );
}, 'EmailStep');

/**
 * 收集邀请信息，连接受邀注册流程。
 *
 * Collect invitation details for invited registration.
 */
const InviteStep = complex.component(() => {
  const store = complex.useStore();
  const { t } = useTranslation('login');
  const loading = store.requestLoader.loading;
  // 接受带分隔符的粘贴内容，邀请码是否可用仍由服务端校验。
  // Accept pasted separators. Only the server determines whether an invite is usable.
  const valid = /^[a-z0-9]{12}$/i.test(store.inviteCode.replace(/[\s_-]/g, ''));

  return (
    <form
      className="jx-login-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !loading) {
          void store.submitInvite();
        }
      }}
    >
      <div className="jx-login-hint">{t('inviteHint')}</div>
      <label htmlFor="login-invite" className="jx-login-label">
        {t('inviteCode')}
      </label>
      <input
        id="login-invite"
        required
        autoComplete="off"
        aria-invalid={!!store.errorMessage}
        aria-describedby={store.errorMessage ? 'login-error' : undefined}
        className="jx-login-input"
        autoFocus
        placeholder={t('invitePlaceholder')}
        value={store.inviteCode}
        onChange={(e) => store.setInviteCode(e.target.value)}
      />
      {store.inviteCode && !valid && (
        <span role="status" className="jx-login-hint">
          {t('inviteFormat')}
        </span>
      )}
      <button className="jx-login-button" type="submit" disabled={loading || !valid}>
        {loading && <FontAwesomeIcon icon={faSpinner} spin />} {t('sendCode')}
      </button>
      <button className="jx-login-back" type="button" onClick={() => store.back()}>
        <FontAwesomeIcon icon={faArrowLeft} /> {t('changeEmail')}
      </button>
    </form>
  );
}, 'InviteStep');

/**
 * 收集验证码并提交登录验证，呈现重试和错误状态。
 *
 * Submit a verification code with retry and error states.
 */
const VerifyStep = complex.component(() => {
  const store = complex.useStore();
  const { t } = useTranslation('login');
  const loading = store.verifyLoader.loading;
  return (
    <form
      className="jx-login-form"
      onSubmit={(e) => {
        e.preventDefault();
        void store.submitCode();
      }}
    >
      <div className="jx-login-hint">{t('codeSentTo', { email: store.email })}</div>
      <label htmlFor="login-code" className="jx-login-label">
        {t('codeLabel')}
      </label>
      <input
        id="login-code"
        required
        autoComplete="one-time-code"
        aria-invalid={!!store.errorMessage}
        aria-describedby={store.errorMessage ? 'login-error' : undefined}
        className="jx-login-input jx-login-input--code"
        autoFocus
        inputMode="numeric"
        maxLength={6}
        placeholder="······"
        value={store.code}
        onChange={(e) => store.setCode(e.target.value.replace(/\D/g, ''))}
      />
      <button
        className="jx-login-button"
        type="submit"
        disabled={loading || store.code.length !== 6}
      >
        {loading && <FontAwesomeIcon icon={faSpinner} spin />} {t('login')}
      </button>
      <button className="jx-login-back" type="button" onClick={() => store.back()}>
        <FontAwesomeIcon icon={faArrowLeft} /> {t('restart')}
      </button>
    </form>
  );
}, 'VerifyStep');
