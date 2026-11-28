import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Platform, Text, View } from 'react-native';
import { apiJson, requestErrorKey } from './api';
import { useLanguage } from './i18n';
import './i18n/admin';
import './i18n/profile';
import type { Report, ReportStatus } from './types';
import { Back, Button, Empty, Notice, Segmented, SkeletonRows, useStyles } from './ui';
import { useResource } from './useResource';

const statuses: ReportStatus[] = ['nuevo', 'revisado'];

export function AdminReports({ onBack }: { onBack: () => void }) {
  const { t, language } = useLanguage();
  const styles = useStyles();
  const [filter, setFilter] = useState<ReportStatus>('nuevo');
  const [working, setWorking] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const lock = useRef(false);
  const heading = useRef<React.ComponentRef<typeof Text>>(null);
  const reports = useResource<{ reportes: Report[] }>('/admin/reportes?estado=' + filter);
  useLayoutEffect(() => {
    if (!heading.current) return;
    if (Platform.OS === 'web') heading.current.focus();
    else AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus');
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { onBack(); return true; });
    return () => listener.remove();
  }, [onBack]);

  async function review(id: number) {
    if (lock.current) return;
    lock.current = true; setWorking(id); setError(''); setSaved(false);
    try {
      await apiJson('/admin/reportes/' + id, 'PATCH', { estado: 'revisado' });
      setSaved(true);
      await reports.reload();
    } catch (reason) {
      setError(requestErrorKey(reason));
    } finally {
      lock.current = false; setWorking(null);
    }
  }

  return <View style={styles.page}>
    <Back onPress={onBack} />
    <Text ref={heading} accessible accessibilityRole="header" {...(Platform.OS === 'web' ? { tabIndex: -1 } : {})} style={styles.title}>{t('admin.reports')}</Text>
    <Segmented label={t('admin.reportFilter')} value={filter} disabled={working !== null}
      options={statuses.map(value => ({ value, label: t('admin.reportStatus.' + value) }))}
      onChange={value => { setFilter(value); setError(''); setSaved(false); }} />
    {!reports.data && !reports.error && <SkeletonRows count={3} />}
    {!!reports.error && <Notice message={t('common.error')} stale={!!reports.data} retry={reports.reload} />}
    {!!error && <Notice message={t(error)} />}
    {saved && <Notice kind="success" message={t('admin.reportReviewed')} />}
    {reports.data?.reportes.length === 0 && <Empty title={t('admin.noReports')} text={t('admin.noReportsHelp')} />}
    {reports.data?.reportes.map(report => {
      const date = new Date(report.creado_en);
      const when = Number.isFinite(date.getTime()) ? date.toLocaleString(language === 'es' ? 'es-CL' : 'en-GB') : t('admin.invalidDate');
      return <View key={report.id} style={[styles.listRow, { alignItems: 'stretch', flexDirection: 'column', gap: 8 }]}>
        <Text style={styles.label}>{t('admin.reportHeading', { id: report.id, type: t('profile.reportType.' + report.tipo) })}</Text>
        <Text style={styles.body}>{report.mensaje}</Text>
        <Text style={styles.small}>{when}</Text>
        <Text style={styles.small}>{report.usuario_id === null ? t('admin.guestReport') : t('admin.reportUser', { id: report.usuario_id })}</Text>
        {(report.plataforma || report.version_app) && <Text style={styles.small}>{[report.plataforma, report.version_app].filter(Boolean).join(' · ')}</Text>}
        {report.estado === 'nuevo' && <Button secondary title={t('admin.markReviewed')}
          accessibilityLabel={t('admin.markReportReviewed', { id: report.id })}
          busy={working === report.id} disabled={working !== null && working !== report.id} onPress={() => void review(report.id)} />}
      </View>;
    })}
  </View>;
}
