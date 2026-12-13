import React, { useRef, useState } from 'react';
import Constants from 'expo-constants';
import { Animated, Platform, Text } from 'react-native';
import { api, requestErrorKey } from './api';
import { useLanguage } from './i18n';
import type { ReportType } from './types';
import { Button, Field, Icon, Notice, Segmented, useStyles } from './ui';
import { usePulse } from './confirm';
import { focusRing, ScalePressable, ScrollReveal, useChoreography, useFadeSlideEntrance, useListEntrance, type PressState } from './motion';
import { useTheme } from './theme';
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
  const heading = useChoreography('help', 1);
  const entrance = useListEntrance('help-faq', questions.length);
  const answer = useFadeSlideEntrance(expanded, 6);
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
    <Animated.View style={heading(0)}>
      <Text accessibilityRole="header" style={styles.label}>{t('profile.faq')}</Text>
    </Animated.View>
    {questions.map((question, index) => <Animated.View key={question} style={[{ gap: 8 }, entrance(index)]}>
      <FaqRow title={t('profile.faq.' + question)} expanded={expanded === question}
        onPress={() => setExpanded(expanded === question ? null : question)} />
      {expanded === question && <Animated.View style={answer}><Text style={styles.body}>{t('profile.answer.' + question)}</Text></Animated.View>}
    </Animated.View>)}
    <ScrollReveal style={{ gap: 16 }}>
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
    </ScrollReveal>
    <ScrollReveal style={{ gap: 16 }}>
      <Text accessibilityRole="header" style={styles.label}>{t('profile.terms')}</Text>
      <Text style={styles.body}>{t('profile.termsText')}</Text>
      <Text style={styles.small}>{t('profile.version', { version: version ?? t('profile.unavailable') })}</Text>
      <Text style={styles.small}>{t('lines.attribution')}</Text>
    </ScrollReveal>
  </>;
}

// Accordion row: question left-aligned (long questions wrap cleanly), chevron shows the state.
function FaqRow({ title, expanded, onPress }: { title: string; expanded: boolean; onPress: () => void }) {
  const theme = useTheme();
  return <ScalePressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded }} onPress={onPress}
    style={({ focused, pressed, hovered }: PressState) => [{
      minHeight: 48, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, borderWidth: 1,
      borderColor: pressed || hovered || expanded ? theme.action : theme.border,
      backgroundColor: pressed || hovered ? theme.surface : theme.paper,
      flexDirection: 'row', alignItems: 'center', gap: 10,
    }, focusRing(focused, theme.action)]}>
    <Text style={{ flex: 1, minWidth: 0, fontFamily: theme.fonts.semibold, fontWeight: theme.fonts.semibold ? undefined : '600',
      fontSize: 16, color: theme.ink }}>{title}</Text>
    <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={20} />
  </ScalePressable>;
}
