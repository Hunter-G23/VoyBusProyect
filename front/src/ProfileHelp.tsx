import React, { useRef, useState } from 'react';
import Constants from 'expo-constants';
import { Animated, Platform, Text, View } from 'react-native';
import { api, requestErrorKey } from './api';
import { useLanguage } from './i18n';
import type { ReportType } from './types';
import { Button, Field, Notice, Segmented, useStyles } from './ui';
import { usePulse } from './confirm';
import './i18n/lines';

const questions = ['live', 'routes', 'location', 'favorites', 'linkTrip', 'stopRequest', 'history'] as const;
const reportTypes: ReportType[] = ['error', 'sugerencia', 'otro'];

export function ProfileHelp() {
  const { t } = useLanguage();
  const styles = useStyles();
  const [expanded, setExpanded] = useState<(typeof questions)[number] | null>(null);
  const [type, setType] = useState<ReportType>('error');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const pulse = usePulse(sent);
  const lock = useRef(false);
  const version = Constants.expoConfig?.version;
  const length = message.trim().length;

  async function submit() {
    if (lock.current || length < 10 || length > 1000) return;
    lock.current = true; setBusy(true); setError(''); setSent(false);
    try {
      await api('/reportes', { tipo: type, mensaje: message.trim(), plataforma: Platform.OS, version_app: version });
      setMessage(''); setSent(true);
    } catch (reason) {
      setError(requestErrorKey(reason));
    } finally {
      lock.current = false; setBusy(false);
    }
  }

  return <>
    <Text accessibilityRole="header" style={styles.label}>{t('profile.faq')}</Text>
    {questions.map(question => <View key={question} style={{ gap: 8 }}>
      <Button secondary title={t('profile.faq.' + question)} expanded={expanded === question}
        onPress={() => setExpanded(expanded === question ? null : question)} />
      {expanded === question && <Text style={styles.body}>{t('profile.answer.' + question)}</Text>}
    </View>)}
    <Text accessibilityRole="header" style={styles.label}>{t('profile.report')}</Text>
    <Segmented label={t('profile.reportType')} value={type} disabled={busy}
      options={reportTypes.map(value => ({ value, label: t('profile.reportType.' + value) }))}
      onChange={value => { setType(value); setSent(false); }} />
    <Field label={t('profile.reportMessage')} value={message} onChangeText={value => { setMessage(value); setSent(false); }}
      editable={!busy} multiline maxLength={1000} style={{ minHeight: 100, textAlignVertical: 'top' }} />
    <Text style={styles.small}>{t('profile.reportLength', { count: length })}</Text>
    <Button title={t('profile.sendReport')} busy={busy} disabled={length < 10 || length > 1000} onPress={() => void submit()} />
    {!!error && <Notice message={t(error)} />}
    {sent && <Animated.View style={pulse}><Notice kind="success" message={t('profile.reportSent')} /></Animated.View>}
    <Text accessibilityRole="header" style={styles.label}>{t('profile.terms')}</Text>
    <Text style={styles.body}>{t('profile.termsText')}</Text>
    <Text style={styles.small}>{t('profile.version', { version: version ?? t('profile.unavailable') })}</Text>
    <Text style={styles.small}>{t('lines.attribution')}</Text>
  </>;
}
