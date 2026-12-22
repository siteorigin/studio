import { dialog, net } from 'electron';
import { createSiteOriginHelp } from '../help/online';
import { nativeText as t } from '../i18n';
import { automated } from './launch';
import { editorLocale } from './language';
import { help } from './services';
import { win } from './state';

/** Only the separate development server has the provider key. An unset service leaves the reader available. */
export const siteOriginHelp = createSiteOriginHelp({
  // The headless desktop answers consent only for an explicit loopback fixture.
  automated,
  url: automated ? process.env.SITEORIGIN_TEST_HELP_URL : process.env.SITEORIGIN_HELP_URL,
  manual: help,
  locale: () => editorLocale(),
  offline: () => !net.isOnline(),
  confirm: async ({ question }, local, signal) => {
    if (!win || win.isDestroyed()) return false;
    const { response } = await dialog.showMessageBox(win, {
      type: 'question',
      message: local ? t('dialogs.help.local') : t('dialogs.help.online'),
      detail: [question, t('dialogs.help.detail')].join('\n\n'),
      buttons: [t('dialogs.help.keep'), t('dialogs.help.send')],
      cancelId: 0,
      defaultId: 0,
      noLink: true,
      signal
    });
    return response === 1;
  }
});
